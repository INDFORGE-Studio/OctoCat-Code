/* OctoCat-Code — Moteur de jeu : une seule page, un canvas KAPLAY plein écran, des scènes.
 *
 * API publique : window.gameEngine
 *   registerScene(name, def)  scène autonome (le menu) : def.scene(k, h, ctx) -> { reset() }
 *   registerLevel(def)        niveau jouable (voir level1.js)
 *   on(event, cb)             'compile' | 'success' | 'fail' | 'hint'
 *   interpreter.run(code)     mini-interpréteur sécurisé (aucun eval)
 *   validators.*              regex / qcm / keywords / assignment
 *
 * Contrat d'un niveau :
 *   { id, title, starter, hints[], briefing{ title, lore, lesson, examples, tips[], goal },
 *     validate(code, engine) -> {ok, messages[], data},
 *     scene(k, h, ctx) -> { success(result): Promise, fail(result): Promise, reset() } }
 * ctx = { go(sceneName), reserve (part basse de l'écran laissée à l'éditeur) }.
 */
(function () {
  "use strict";

  /* ======================================================================
   * 1. Mini-interpréteur sécurisé
   * Sous-ensemble commun à Python / JavaScript / pseudo-code : affectations de variables, nombres,
   * chaînes, booléens, + - * / %, comparaisons, et/ou/non, parenthèses, conditions if / sinon
   * et boucles while / for (plafonnées à 2000 tours).
   * Jamais d'eval ni de Function : parseur à liste blanche.
   * ==================================================================== */

  function stripComment(line) {
    var q = null;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (q) { if (ch === q && line[i - 1] !== "\\") q = null; continue; }
      if (ch === '"' || ch === "'") { q = ch; continue; }
      if (ch === "#") return line.slice(0, i);
      if (ch === "/" && line[i + 1] === "/") return line.slice(0, i);
    }
    return line;
  }

  function splitStatements(line) {
    var out = [], cur = "", q = null;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (q) { cur += ch; if (ch === q && line[i - 1] !== "\\") q = null; continue; }
      if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
      if (ch === ";") { out.push(cur); cur = ""; continue; }
      cur += ch;
    }
    out.push(cur);
    return out.map(function (s) { return s.trim(); }).filter(Boolean);
  }

  var RESERVED = {
    and: 1, or: 1, not: 1, true: 1, false: 1, True: 1, False: 1, if: 1, else: 1, elif: 1,
    et: 1, ou: 1, non: 1, vrai: 1, faux: 1, si: 1, sinon: 1, alors: 1
  };
  var TRUE_WORDS = { true: 1, True: 1, vrai: 1 }, FALSE_WORDS = { false: 1, False: 1, faux: 1 };

  var TIMES = "pour multiplier, le signe est l'étoile « * » (pas « × » ni « x »)";
  /** « v_caisse » au lieu de « v_caisses », « V_Cle » au lieu de « v_cle »… : la boîte à laquelle le joueur pensait sans doute. */
  function closeName(name, vars) {
    function fold(n) { return n.toLowerCase().replace(/_/g, "").replace(/s$/, "").replace(/^v/, ""); }
    return Object.keys(vars).filter(function (n) { return fold(n) === fold(name); })[0];
  }

  function tokenize(src) {
    var tokens = [], i = 0, m;
    while (i < src.length) {
      var rest = src.slice(i);
      if ((m = /^\s+/.exec(rest))) { i += m[0].length; continue; }
      if ((m = /^\d+(\.\d+)?/.exec(rest))) { tokens.push({ t: "num", v: parseFloat(m[0]) }); i += m[0].length; continue; }
      if ((m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest))) { tokens.push({ t: "id", v: m[0] }); i += m[0].length; continue; }
      if ((m = /^("([^"\\]|\\.)*"|'([^'\\]|\\.)*')/.exec(rest))) {
        tokens.push({ t: "str", v: m[0].slice(1, -1) }); i += m[0].length; continue;
      }
      if ((m = /^(===|!==)/.exec(rest))) { tokens.push({ t: "op", v: m[0].slice(0, 2) }); i += 3; continue; } // comme en JavaScript
      if ((m = /^(==|!=|<=|>=|&&|\|\|)/.exec(rest))) { tokens.push({ t: "op", v: m[0] }); i += 2; continue; }
      if ("+-*/%()<>!".indexOf(rest[0]) >= 0) { tokens.push({ t: "op", v: rest[0] }); i++; continue; }
      if ((m = /^[“”„]([^“”„]*)[“”„]/.exec(rest))) { tokens.push({ t: "str", v: m[1] }); i += m[0].length; continue; } // guillemets courbes : certains téléphones les mettent tout seuls
      if (/^[×∗✕✖⋅]/.test(rest)) throw new Error(TIMES);
      if (/^[÷∕]/.test(rest)) throw new Error("pour diviser, le signe est la barre « / »");
      if (rest[0] === "=") throw new Error("« = » donne une valeur à une variable ; pour comparer deux valeurs, utilise « == ».");
      throw new Error("caractère inattendu « " + rest[0] + " »");
    }
    return tokens;
  }

  /**
   * Évalue une expression : nombres, textes, booléens (true/false/True/False/vrai/faux), variables,
   * + - * / %, comparaisons (== != < > <= >=), et/ou/non (and or not && || !), parenthèses.
   * Jamais d'eval : parseur récursif descendant sur liste blanche.
   */
  function evalExpr(src, vars) {
    var toks = tokenize(src), p = 0;
    if (!toks.length) throw new Error("expression vide");
    function peek() { return toks[p]; }
    function isOp(v) { return peek() && peek().t === "op" && peek().v === v; }
    function isWord(list) { return peek() && peek().t === "id" && Object.prototype.hasOwnProperty.call(list, peek().v); }
    var AND = { and: 1, et: 1 }, OR = { or: 1, ou: 1 }, NOT = { not: 1, non: 1 };

    function atom() {
      var t = toks[p++];
      if (!t) throw new Error("expression incomplète");
      if (t.t === "num" || t.t === "str") return t.v;
      if (t.t === "id") {
        if (Object.prototype.hasOwnProperty.call(TRUE_WORDS, t.v)) return true;
        if (Object.prototype.hasOwnProperty.call(FALSE_WORDS, t.v)) return false;
        if (Object.prototype.hasOwnProperty.call(RESERVED, t.v)) throw new Error("« " + t.v + " » est un mot réservé, il ne peut pas être utilisé ici");
        if (!Object.prototype.hasOwnProperty.call(vars, t.v)) {
          var near = closeName(t.v, vars);
          throw new Error(near ? "je ne connais pas « " + t.v + " ». Tu voulais écrire « " + near + " » ?" : "« " + t.v + " » n'est pas défini");
        }
        return vars[t.v];
      }
      if (t.v === "(") {
        var v = orExpr();
        if (!isOp(")")) throw new Error("parenthèse fermante « ) » manquante");
        p++;
        return v;
      }
      if (t.v === "-") return -num(atom());
      throw new Error("« " + t.v + " » est inattendu ici");
    }
    function num(v) {
      if (typeof v === "string") throw new Error("opération impossible sur du texte");
      if (typeof v !== "number") throw new Error("opération impossible sur un booléen");
      return v;
    }
    function prod() {
      var v = atom();
      while (isOp("*") || isOp("/") || isOp("%")) {
        var o = toks[p++].v, r = atom();
        if (o === "*") v = num(v) * num(r);
        else if (num(r) === 0) throw new Error("division par zéro");
        else v = o === "/" ? num(v) / r : num(v) % r;
      }
      return v;
    }
    function sum() {
      var v = prod();
      while (isOp("+") || isOp("-")) {
        var o = toks[p++].v, r = prod();
        if (o === "+") v = (typeof v === "string" || typeof r === "string") ? String(v) + String(r) : num(v) + num(r);
        else v = num(v) - num(r);
      }
      return v;
    }
    function compare(a, op, b) {
      if (op === "==") return a === b;
      if (op === "!=") return a !== b;
      if (typeof a !== typeof b || typeof a === "boolean") throw new Error("comparaison impossible entre " + kind(a) + " et " + kind(b));
      return op === "<" ? a < b : op === ">" ? a > b : op === "<=" ? a <= b : a >= b;
    }
    function kind(v) { return typeof v === "number" ? "un nombre" : typeof v === "string" ? "du texte" : "un booléen"; }
    function comparison() {
      var left = sum(), result = null;
      while (peek() && peek().t === "op" && /^(==|!=|<=|>=|<|>)$/.test(peek().v)) {
        var op = toks[p++].v, right = sum(), ok = compare(left, op, right);
        result = result === null ? ok : result && ok; // a < b < c : comme en Python
        left = right;
      }
      return result === null ? left : result;
    }
    function notExpr() {
      if (isOp("!") || isWord(NOT)) { p++; return !truthy(notExpr()); }
      return comparison();
    }
    function andExpr() {
      var v = notExpr();
      while (isOp("&&") || isWord(AND)) { p++; var r = notExpr(); v = truthy(v) && truthy(r); }
      return v;
    }
    function orExpr() {
      var v = andExpr();
      while (isOp("||") || isWord(OR)) { p++; var r = andExpr(); v = truthy(v) || truthy(r); }
      return v;
    }
    var result = orExpr();
    if (p < toks.length && toks[p].t === "id" && /^(x|fois)$/i.test(toks[p].v)) throw new Error(TIMES);
    if (p < toks.length) throw new Error("« " + toks[p].v + " » est inattendu ici");
    return result;
  }

  function truthy(v) { return !!v; }

  var ASSIGN = /^(?:(?:let|const|var)\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*(\+=|-=|\*=|\/=|=(?!=))\s*(.*)$/;

  /* --- structure du programme : affectations et conditions (if / sinon) en trois écritures --------------
   *   Python      if cond:  /  elif cond:  /  else:        (blocs par indentation, ou une seule ligne)
   *   JavaScript  if (cond) {  /  } else if (cond) {  /  } else {  /  }
   *   Pseudo-code si cond alors  /  sinon si cond alors  /  sinon  /  fin si
   * ----------------------------------------------------------------------------------------------------- */

  /** Lignes utiles : { n: numéro, indent, text }. */
  function logicalLines(code) {
    var out = [];
    String(code).split(/\r?\n/).forEach(function (raw, idx) {
      var body = stripComment(raw), text = body.trim();
      if (!text) return;
      out.push({ n: idx + 1, indent: /^[ \t]*/.exec(body)[0].replace(/\t/g, "    ").length, text: text });
    });
    return out;
  }

  /** Reconnaît un en-tête de condition ; renvoie { style, kind: if|elif|else|end, cond, rest } ou null. */
  /** Découpe « a, b » au niveau supérieur (hors parenthèses). */
  function splitArgs(src) {
    var out = [], depth = 0, cur = "";
    for (var i = 0; i < src.length; i++) {
      var ch = src[i];
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
      cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  function classify(text) {
    var m;
    // boucles
    if ((m = /^while\s*(\(.*\))\s*\{\s*$/.exec(text))) return { style: "js", kind: "while", cond: m[1] };
    if ((m = /^for\s*\(\s*(?:let|var|const)?\s*([A-Za-z_]\w*)\s*=\s*(.+?)\s*;\s*([A-Za-z_]\w*)\s*(<=|<)\s*(.+?)\s*;\s*([A-Za-z_]\w*)\s*(?:\+\+|\+=\s*1)\s*\)\s*\{\s*$/.exec(text)) && m[3] === m[1] && m[6] === m[1]) {
      return { style: "js", kind: "for", name: m[1], from: m[2], to: m[5], inclusive: m[4] === "<=" };
    }
    if ((m = /^tant\s+que\s+(.+?)\s+faire\s*$/i.exec(text))) return { style: "fr", kind: "while", cond: m[1] };
    if ((m = /^pour\s+([A-Za-z_]\w*)\s+de\s+(.+?)\s+[aà]\s+(.+?)\s+faire\s*$/i.exec(text))) {
      return { style: "fr", kind: "for", name: m[1], from: m[2], to: m[3], inclusive: true };
    }
    if ((m = /^while\s+(.+?)\s*:\s*(.*)$/.exec(text))) return { style: "py", kind: "while", cond: m[1], rest: m[2] };
    if ((m = /^for\s+([A-Za-z_]\w*)\s+in\s+range\s*\((.*)\)\s*:\s*(.*)$/.exec(text))) {
      var args = splitArgs(m[2]);
      if (args.length === 1 && args[0]) return { style: "py", kind: "for", name: m[1], from: "0", to: args[0], inclusive: false, rest: m[3] };
      if (args.length === 2) return { style: "py", kind: "for", name: m[1], from: args[0], to: args[1], inclusive: false, rest: m[3] };
      return { style: "py", kind: "for", name: m[1], bad: "range() attend un ou deux nombres : range(5) ou range(1, 6).", rest: m[3] };
    }
    if ((m = /^if\s*(\(.*\))\s*\{\s*$/.exec(text))) return { style: "js", kind: "if", cond: m[1] };
    if ((m = /^\}\s*else\s+if\s*(\(.*\))\s*\{\s*$/.exec(text))) return { style: "js", kind: "elif", cond: m[1] };
    if (/^\}\s*else\s*\{\s*$/.test(text)) return { style: "js", kind: "else" };
    if (/^\}\s*;?\s*$/.test(text)) return { style: "js", kind: "end" };
    if ((m = /^si\s+(.+?)\s+alors\s*$/i.exec(text))) return { style: "fr", kind: "if", cond: m[1] };
    if ((m = /^sinon\s+si\s+(.+?)\s+alors\s*$/i.exec(text))) return { style: "fr", kind: "elif", cond: m[1] };
    if (/^sinon\s*:?\s*$/i.test(text)) return { style: "fr", kind: "else" };
    if (/^fin\s*(si|tant\s*que|pour)\s*$/i.test(text)) return { style: "fr", kind: "end" };
    if ((m = /^if\s+(.+?)\s*:\s*(.*)$/.exec(text))) return { style: "py", kind: "if", cond: m[1], rest: m[2] };
    if ((m = /^elif\s+(.+?)\s*:\s*(.*)$/.exec(text))) return { style: "py", kind: "elif", cond: m[1], rest: m[2] };
    if ((m = /^else\s*:\s*(.*)$/.exec(text))) return { style: "py", kind: "else", rest: m[1] };
    return null;
  }

  /** Transforme les lignes en arbre ; les erreurs de structure sont ajoutées à `errors`. */
  function parseProgram(lines, errors) {
    var i = 0;

    function simple(stmtText, n) {
      var nodes = [];
      splitStatements(stmtText).forEach(function (stmt) {
        var m = ASSIGN.exec(stmt);
        if (m) {
          if (Object.prototype.hasOwnProperty.call(RESERVED, m[1])) errors.push({ line: n, msg: "« " + m[1] + " » est un mot réservé : choisis un autre nom de variable." });
          else nodes.push({ type: "assign", line: n, name: m[1], op: m[2], expr: m[3] });
          return;
        }
        var cmp = /^[A-Za-z_]\w*\s*==/.exec(stmt);
        var cond = /^(if|si|elif|else|sinon|while|for|tant|pour)\b/i.test(stmt);
        errors.push({
          line: n,
          msg: cmp ? "« == » compare deux valeurs ; pour donner une valeur à une variable, utilise un seul « = »."
            : cond ? "ligne de bloc mal écrite : en Python termine par « : », en JavaScript écris if (…) { ou while (…) {, en pseudo-code si … alors / tant que … faire."
              : "instruction non reconnue : « " + stmt + " »"
        });
      });
      return nodes;
    }

    function seq(isStop) {
      var nodes = [];
      while (i < lines.length && !isStop(lines[i])) {
        var L = lines[i], h = classify(L.text);
        if (h && h.kind === "if") nodes.push(parseIf());
        else if (h && (h.kind === "while" || h.kind === "for")) nodes.push(parseLoop());
        else if (h) {
          errors.push({ line: L.n, msg: h.kind === "end" ? "« " + L.text + " » ferme un bloc qui n'a jamais été ouvert." : "« " + L.text.split(/\s|:|\{/)[0] + " » sans « if / si » avant." });
          i++;
        } else { nodes.push.apply(nodes, simple(L.text, L.n)); i++; }
      }
      return nodes;
    }

    function isFrStop(x) {
      var c = classify(x.text);
      return !!c && c.style === "fr" && (c.kind === "else" || c.kind === "elif" || c.kind === "end");
    }

    function parseLoop() {
      var hl = lines[i], h = classify(hl.text), style = h.style, indent0 = hl.indent, body, c;
      i++;
      if (style === "py") {
        if (h.rest) body = simple(h.rest, hl.n);
        else {
          body = seq(function (x) { return x.indent <= indent0; });
          if (!body.length) errors.push({ line: hl.n, msg: "le bloc est vide : écris au moins une instruction, indentée, sous cette ligne." });
        }
      } else if (style === "js") {
        body = seq(function (x) { return x.text.charAt(0) === "}"; });
        c = lines[i] ? classify(lines[i].text) : null;
        if (c && c.style === "js" && c.kind === "end") i++;
        else errors.push({ line: hl.n, msg: "accolade fermante « } » manquante pour cette boucle." });
      } else {
        body = seq(isFrStop);
        c = lines[i] ? classify(lines[i].text) : null;
        if (c && c.style === "fr" && c.kind === "end") i++;
        else errors.push({ line: hl.n, msg: "« fin tant que » / « fin pour » manquant pour cette boucle." });
      }
      if (h.bad) { errors.push({ line: hl.n, msg: h.bad }); return { type: "noop" }; }
      return { type: h.kind, line: hl.n, cond: h.cond, name: h.name, from: h.from, to: h.to, inclusive: h.inclusive, body: body };
    }

    function parseIf() {
      var hl = lines[i], h = classify(hl.text), style = h.style, indent0 = hl.indent;
      var node = { type: "if", line: hl.n, branches: [], other: null };
      i++;
      var cur = { cond: h.cond, line: hl.n, body: [] }, rest = h.rest, inElse = false;
      for (;;) {
        var body;
        if (style === "py") {
          if (rest) body = simple(rest, hl.n);
          else {
            body = seq(function (x) { return x.indent <= indent0; });
            if (!body.length) errors.push({ line: hl.n, msg: "le bloc est vide : écris au moins une instruction, indentée, sous cette ligne." });
          }
        } else if (style === "js") {
          body = seq(function (x) { return x.text.charAt(0) === "}"; });
        } else {
          body = seq(isFrStop);
        }
        if (inElse) node.other = body; else { cur.body = body; node.branches.push(cur); }

        var nx = lines[i], c = nx ? classify(nx.text) : null;
        if (style === "py") {
          if (nx && nx.indent === indent0 && c && c.style === "py" && !inElse && (c.kind === "elif" || c.kind === "else")) {
            hl = nx; rest = c.rest; i++;
            if (c.kind === "elif") cur = { cond: c.cond, line: nx.n, body: [] }; else inElse = true;
            continue;
          }
          return node;
        }
        if (!c || c.style !== style) {
          errors.push({ line: hl.n, msg: style === "js" ? "accolade fermante « } » manquante pour ce if." : "« fin si » manquant pour ce « si »." });
          return node;
        }
        if (c.kind === "end") { i++; return node; }
        if (inElse) { errors.push({ line: nx.n, msg: "rien ne peut suivre « sinon » avant la fin du bloc." }); i++; return node; }
        hl = nx; i++;
        if (c.kind === "elif") cur = { cond: c.cond, line: nx.n, body: [] }; else inElse = true;
      }
    }

    return seq(function () { return false; });
  }

  var MAX_LOOPS = 2000; // garde-fou : une boucle qui ne s'arrête jamais ne fige pas la page

  function tick(tally, line) {
    tally.loops++;
    if (tally.loops > MAX_LOOPS) throw { limit: true, line: line };
  }

  function exec(nodes, vars, errors, tally) {
    nodes.forEach(function (nd) {
      if (nd.type === "noop") return;
      if (nd.type === "while") {
        for (;;) {
          var go;
          try { go = truthy(evalExpr(nd.cond, vars)); }
          catch (e) { errors.push({ line: nd.line, msg: e.message }); return; }
          if (!go) return;
          tick(tally, nd.line);
          exec(nd.body, vars, errors, tally);
        }
      }
      if (nd.type === "for") {
        var from, to;
        try { from = evalExpr(nd.from, vars); to = evalExpr(nd.to, vars); }
        catch (e) { errors.push({ line: nd.line, msg: e.message }); return; }
        if (typeof from !== "number" || typeof to !== "number") { errors.push({ line: nd.line, msg: "les bornes d'une boucle for doivent être des nombres." }); return; }
        var last = nd.inclusive ? to : to - 1;
        for (var n = from; n <= last; n++) {
          vars[nd.name] = n;
          tick(tally, nd.line);
          exec(nd.body, vars, errors, tally);
        }
        return;
      }
      if (nd.type === "assign") {
        try {
          var val = evalExpr(nd.expr, vars);
          if (nd.op !== "=") {
            if (!Object.prototype.hasOwnProperty.call(vars, nd.name)) throw new Error("« " + nd.name + " » n'est pas défini");
            val = evalExpr(nd.name + nd.op[0] + "(" + nd.expr + ")", vars);
          }
          vars[nd.name] = val;
          tally.count++;
        } catch (e) { errors.push({ line: nd.line, msg: e.message }); }
        return;
      }
      for (var b = 0; b < nd.branches.length; b++) {
        var branch = nd.branches[b], yes;
        try { yes = truthy(evalExpr(branch.cond, vars)); }
        catch (e) { errors.push({ line: branch.line, msg: e.message }); return; }
        if (yes) { exec(branch.body, vars, errors, tally); return; }
      }
      if (nd.other) exec(nd.other, vars, errors, tally);
    });
  }

  /** Exécute `code` et renvoie { vars, errors:[{line, msg}], statements }. */
  function run(code, env) {
    var vars = Object.assign({}, env || {}), errors = [], tally = { count: 0, loops: 0 };
    try { exec(parseProgram(logicalLines(code), errors), vars, errors, tally); }
    catch (e) {
      if (!e || !e.limit) throw e;
      errors.push({ line: e.line, msg: "plus de " + MAX_LOOPS + " tours de boucle : elle ne s'arrête jamais ? Vérifie que sa condition finit par devenir fausse." });
    }
    errors.sort(function (a, b) { return a.line - b.line; });
    return { vars: vars, errors: errors, statements: tally.count, loops: tally.loops };
  }

  /* ======================================================================
   * 2. Validateurs (zones 1, 2 et 3)
   * ==================================================================== */

  var validators = {
    /** Zone 1 : correspondance par expression régulière. */
    regex: function (code, re) {
      return { ok: re.test(code.trim()) };
    },
    /** Zone 1 : QCM — `answer` est l'index attendu. */
    qcm: function (choice, answer) {
      return { ok: choice === answer };
    },
    /** Zones 2/3 : mots-clés requis / interdits (while, if, for…). */
    keywords: function (code, opts) {
      var src = code.split(/\r?\n/).map(stripComment).join("\n");
      var missing = (opts.required || []).filter(function (w) { return !new RegExp("\\b" + w + "\\b").test(src); });
      var forbidden = (opts.forbidden || []).filter(function (w) { return new RegExp("\\b" + w + "\\b").test(src); });
      return { ok: !missing.length && !forbidden.length, missing: missing, forbidden: forbidden };
    },
    /** Vérifie qu'une variable vaut la valeur attendue après exécution. */
    assignment: function (code, name, expected) {
      var res = run(code);
      var has = Object.prototype.hasOwnProperty.call(res.vars, name);
      return {
        ok: !res.errors.length && has && res.vars[name] === expected,
        run: res, defined: has, value: res.vars[name]
      };
    }
  };

  /* ======================================================================
   * 3. Moteur : une seule page, un seul canvas plein écran, plusieurs scènes
   *    (hub + niveaux) et une interface de jeu en surimpression (briefing, éditeur, console).
   * ==================================================================== */

  var levels = {};
  var scenes = {};
  var listeners = {};
  var mounted = [];

  function emit(ev, payload) { (listeners[ev] || []).forEach(function (cb) { try { cb(payload); } catch (e) { console.error(e); } }); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function wait(k, s) { return new Promise(function (res) { k.wait(s, res); }); }

  /** Interpolation sur `dur` secondes ; fn(eased, raw) est appelée à chaque frame. */
  function tween(k, dur, fn, ease) {
    ease = ease || function (p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; };
    return new Promise(function (res) {
      var t = 0, c;
      c = k.onUpdate(function () {
        t += k.dt();
        var p = Math.min(t / dur, 1);
        fn(ease(p), p);
        if (p >= 1) { c.cancel(); res(); }
      });
    });
  }

  /** Musique : no-op si music.js n'est pas chargé (tests Node). */
  function music() {
    return window.OctoMusic || { unlock: function () {}, setMood: function () {}, setBattle: function () {}, isRunning: function () { return false; }, setVolume: function () {}, getVolume: function () { return 0.8; }, hit: function () {}, victory: function () {}, toggle: function () { return false; }, isMuted: function () { return false; } };
  }

  /* ---------- Interface de jeu (HTML en surimpression du canvas) ---------- */

  function createUI(host, hooks) {
    var root = el("div", "octo-ui");
    // --- fenêtre de briefing / dialogue ---
    var dialog = el("div", "octo-dialog"), card = el("div", "octo-dialog__card");
    dialog.appendChild(card);
    // --- panneau de code ---
    var panel = el("div", "octo-panel");
    var bar = el("div", "octo-panel__bar"), title = el("span", "octo-panel__title"), goal = el("span", "octo-panel__goal");
    bar.appendChild(title); bar.appendChild(goal);
    var editor = el("textarea", "octo-editor");
    editor.spellcheck = false;
    editor.setAttribute("autocapitalize", "off");
    editor.setAttribute("aria-label", "Éditeur de code");
    var actions = el("div", "octo-actions");
    var bCompile = el("button", "octo-btn octo-btn--primary", "⚡ Compiler");
    var bReset = el("button", "octo-btn", "↺ Réinitialiser");
    var bHint = el("button", "octo-btn", "💡 Indice");
    var bBrief = el("button", "octo-btn", "📜 Briefing");
    var bMenu = el("button", "octo-btn octo-btn--right", "⌂ Menu");
    [bCompile, bReset, bHint, bBrief, bMenu].forEach(function (b) { b.type = "button"; actions.appendChild(b); });
    bHint.setAttribute("data-octo-btn", "hint"); bBrief.setAttribute("data-octo-btn", "brief"); // LUCIOLE (aide « ? ») sait les montrer
    var wallet = el("span", "octo-wallet", "🪙 0");
    wallet.setAttribute("title", "Tes pièces : elles servent à acheter des indices 💡");
    bBrief.after(wallet);
    var hintsBox = el("div", "octo-hints"); // les indices déjà payés restent affichés ici
    hintsBox.setAttribute("aria-live", "polite");
    var confirmBox = el("div", "octo-confirm"); // « tu veux vraiment la réponse ? » (vide = caché)
    confirmBox.setAttribute("role", "alertdialog");
    var head = el("div", "octo-panel__head");
    head.appendChild(bar); head.appendChild(hintsBox); head.appendChild(confirmBox);
    var konsole = el("pre", "octo-console");
    konsole.setAttribute("aria-live", "polite");
    panel.appendChild(head); panel.appendChild(editor); panel.appendChild(actions); panel.appendChild(konsole);
    root.appendChild(dialog); root.appendChild(panel);
    // bouton son : la musique démarre au premier geste, ce bouton la coupe / la relance
    var audio = el("div", "octo-audio");
    var mute = el("button", "octo-mute", music().isMuted() ? "♪ OFF" : "♪ ON");
    mute.type = "button";
    mute.setAttribute("aria-label", "Activer ou couper la musique");
    function syncMute() { mute.textContent = music().isMuted() ? "♪ OFF" : "♪ ON"; }
    mute.addEventListener("click", function () {
      var m = music();
      if (!m.isMuted() && !m.isRunning()) m.unlock(); // son « activé » mais pas encore démarré : ce clic le lance
      else m.toggle();
      syncMute(); mute.blur();
    });
    var vol = el("input", "octo-vol");
    vol.type = "range"; vol.min = "0"; vol.max = "100"; vol.step = "5";
    vol.value = String(Math.round(music().getVolume() * 100));
    vol.setAttribute("aria-label", "Volume de la musique");
    vol.addEventListener("input", function () {
      var m = music();
      m.setVolume(vol.value / 100);
      if (m.isMuted() && vol.value > 0) m.toggle(); // toucher au volume rallume le son
      else if (!m.isRunning() && !m.isMuted()) m.unlock();
      syncMute();
    });
    vol.addEventListener("change", function () { vol.blur(); });
    audio.appendChild(mute); audio.appendChild(vol);
    root.appendChild(audio);
    if (window.OctoSettings) window.OctoSettings.mountButton(audio); // ⚙ réglages (touches, son, affichage, remise à zéro)
    if (window.OctoLuciole) window.OctoLuciole.mountButton(audio); // ? LUCIOLE, l'aide guidée (luciole.js)
    document.addEventListener("octo:audio", syncMute);
    host.appendChild(root);

    var def = null;
    // Les indices doux coûtent 5 pièces ; le DERNIER donne la réponse toute faite : 15 pièces (un trajet moyen en rapporte ~10), avec une demande de confirmation.
    var HINT_PRICE = 5, ANSWER_PRICE = 15;
    function hintPrice(i, total) { return total && i >= total - 1 ? ANSWER_PRICE : HINT_PRICE; }
    function isAnswerHint(i) { var t = (def && def.hints || []).length; return t > 0 && i === t - 1; }

    /** Affiche ce qui est payé (indices + mission), le prix du prochain indice et les pièces en poche. */
    function refreshHints() {
      if (!def) return;
      var P = window.OctoProgress, hints = def.hints || [], n = Math.min(P.paidHints(def.id), hints.length), coins = P.coins(), i;
      hintsBox.textContent = "";
      for (i = 0; i < n; i++) {
        var line = el("div", "octo-hint");
        line.appendChild(document.createTextNode("💡 Indice " + (i + 1) + "/" + hints.length + " : "));
        hintsBox.appendChild(rich(line, hints[i]));
      }
      var goalText = (def.briefing && def.briefing.goal) || "", locked = hints.length > 0 && n === 0;
      goal.textContent = "";
      goal.classList.toggle("is-locked", locked);
      if (locked) goal.textContent = "🔒 La mission s'affiche ici quand tu achètes un indice 💡";
      else rich(goal, goalText); // **gras** et `code` en vrais éléments (pas de signes visibles)
      wallet.textContent = "🪙 " + coins;
      if (n >= hints.length) { bHint.textContent = "💡 Plus d'indice"; bHint.disabled = !!hints.length; bHint.classList.remove("is-poor"); }
      else {
        var pr = hintPrice(n, hints.length);
        bHint.disabled = false; bHint.textContent = (isAnswerHint(n) ? "💡 La réponse · " : "💡 Indice · ") + pr + " 🪙"; bHint.classList.toggle("is-poor", coins < pr);
      }
      if (!isAnswerHint(n)) confirmBox.textContent = ""; // plus de question en attente
    }
    document.addEventListener("octo:progress", refreshHints);

    function log(text, kind) {
      konsole.appendChild(el("div", "octo-console__line" + (kind ? " octo-console__line--" + kind : ""), text));
      konsole.scrollTop = konsole.scrollHeight;
    }

    function show(node, on) {
      node.classList.toggle("is-open", !!on);
      // énigme (fenêtre ou éditeur ouverts) : la souris reste visible partout, même en plein écran
      document.documentElement.classList.toggle("octo-puzzle", dialog.classList.contains("is-open") || panel.classList.contains("is-open"));
    }

    /** Texte enrichi sans innerHTML : `code` devient une pastille de code, **gras** devient du gras (les deux peuvent s'imbriquer). */
    function rich(node, text) {
      var re = /\*\*(.+?)\*\*|`([^`]+)`/g, last = 0, m;
      text = String(text);
      while ((m = re.exec(text))) {
        if (m.index > last) node.appendChild(document.createTextNode(text.slice(last, m.index)));
        if (m[1] != null) { var strong = el("strong"); rich(strong, m[1]); node.appendChild(strong); }
        else node.appendChild(el("code", "octo-key", m[2]));
        last = re.lastIndex;
      }
      if (last < text.length) node.appendChild(document.createTextNode(text.slice(last)));
      return node;
    }
    function label(text) { return el("div", "octo-dialog__label", text); }

    function openBriefing(then) {
      var b = def.briefing || {};
      card.textContent = "";
      card.appendChild(el("h2", "octo-dialog__title", b.title || def.title));
      if (b.lore) { card.appendChild(label("📖 L'histoire")); card.appendChild(rich(el("p", "octo-dialog__lore"), b.lore)); }
      if (b.lesson) { card.appendChild(label("🧠 Pour comprendre")); card.appendChild(rich(el("p", "octo-dialog__text"), b.lesson)); }
      // la mission passe avant les exemples : c'est ce qu'il faut absolument voir (surtout sur petit écran)
      if (b.goal) { var g = el("div", "octo-dialog__goal"); g.appendChild(el("div", "octo-dialog__goal-title", "🎯 TA MISSION")); g.appendChild(rich(el("p", "octo-dialog__goal-text"), b.goal)); card.appendChild(g); }
      if (b.examples) {
        card.appendChild(label("👀 Regarde un exemple"));
        var tabs = el("div", "octo-tabs"), code = el("pre", "octo-dialog__code");
        Object.keys(b.examples).forEach(function (name, i) {
          var t = el("button", "octo-tab" + (i === 0 ? " is-on" : ""), name);
          t.type = "button";
          t.addEventListener("click", function () {
            Array.prototype.forEach.call(tabs.children, function (x) { x.classList.remove("is-on"); });
            t.classList.add("is-on"); code.textContent = b.examples[name];
            if (name === "Python" || name === "JavaScript") window.OctoProgress.setLanguage(name);
          });
          tabs.appendChild(t);
          if (i === 0) code.textContent = b.examples[name];
        });
        card.appendChild(tabs); card.appendChild(code);
      }
      if ((b.tips || []).length) card.appendChild(label("💡 Petits conseils"));
      (b.tips || []).forEach(function (t) { var p = el("p", "octo-dialog__tip", "▸ "); card.appendChild(rich(p, t)); });
      var foot = el("div", "octo-dialog__foot");
      var go = el("button", "octo-btn octo-btn--primary", def.comingSoon ? "◂ RETOUR AU MENU" : "J'AI COMPRIS, JE JOUE ! ▶");
      go.type = "button";
      go.addEventListener("click", function () {
        show(dialog, false);
        if (def.comingSoon) hooks.menu(); else { show(panel, true); if (coarse) showBlank(); else editor.focus(); } // au doigt : le curseur ferait surgir le clavier par-dessus le jeu
        if (then) then();
      });
      foot.appendChild(go); card.appendChild(foot);
      show(dialog, true);
      go.focus();
    }

    /** Amène à l'écran la ligne à compléter (sur un téléphone, l'éditeur ne montre que quelques lignes) ; `select` : le ??? est sélectionné, la frappe le remplace. */
    function showBlank(select) {
      var m = /^(?!\s*(?:#|\/\/)).*?\?\?\?/m.exec(editor.value); // les ??? des commentaires ne comptent pas
      if (!m) return;
      var end = m.index + m[0].length, copy = editor.cloneNode(false); // une copie invisible, arrêtée au ???, donne sa hauteur (les longues lignes passent à la ligne)
      if (select) editor.setSelectionRange(end - 3, end);
      copy.value = editor.value.slice(0, end);
      copy.style.cssText = "position:absolute;visibility:hidden;height:0;min-height:0;width:" + editor.offsetWidth + "px";
      panel.appendChild(copy); editor.scrollTop = copy.scrollHeight - editor.clientHeight; copy.remove();
    }

    // Écran tactile : pendant la frappe, le clavier du téléphone mange la moitié de l'écran ou plus. Le panneau occupe alors toute la place restante, avec
    // l'essentiel (mission s'il y a la place, code, ⚡ Compiler). Selon le navigateur, le clavier rétrécit la fenêtre ou la recouvre : visualViewport dit ce qui reste visible.
    var coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches), vv = window.visualViewport, tallest = {};
    function fitKeyboard() {
      var w = window.innerWidth, h = vv ? vv.height : window.innerHeight;
      tallest[w] = Math.max(tallest[w] || 0, h);
      var typing = document.activeElement === editor && h < tallest[w] * 0.8, opened = typing && !panel.classList.contains("is-typing");
      panel.classList.toggle("is-typing", typing); panel.classList.toggle("is-tight", typing && h < 260);
      panel.style.top = typing ? (vv ? vv.offsetTop : 0) + "px" : ""; panel.style.height = typing ? h + "px" : "";
      if (opened && editor.value === (def && def.starter)) showBlank(true); // rien d'écrit encore : prêt à remplacer le ???
    }
    if (coarse) {
      window.setTimeout(fitKeyboard, 2500); // retient la hauteur sans clavier ; pas pendant le démarrage, où mesurer la page coûte cher
      window.addEventListener("resize", fitKeyboard);
      if (vv) { vv.addEventListener("resize", fitKeyboard); vv.addEventListener("scroll", fitKeyboard); }
      editor.addEventListener("focus", fitKeyboard); editor.addEventListener("blur", fitKeyboard);
      bCompile.addEventListener("mousedown", function (e) { e.preventDefault(); }); // sans cela le clavier se ferme avant le clic, le bouton bouge et le toucher tombe à côté
      bCompile.addEventListener("click", function () { editor.blur(); }); // le clavier se range : on voit la réponse et l'animation
    }

    function setBusy(b) { bCompile.disabled = b; bReset.disabled = b; }

    bCompile.addEventListener("click", function () { hooks.compile(); });
    bMenu.addEventListener("click", function () { hooks.menu(); });
    bReset.addEventListener("click", function () {
      editor.value = def.starter; konsole.textContent = "";
      log("// Le code est revenu au début. Tu peux recommencer !", "dim");
      hooks.reset();
    });
    bBrief.addEventListener("click", function () { show(panel, false); openBriefing(function () { show(panel, true); }); });
    bHint.addEventListener("click", function () {
      var P = window.OctoProgress, hints = def.hints || [], n = P.paidHints(def.id);
      if (!hints.length || n >= hints.length) return;
      var price = hintPrice(n, hints.length);
      if (P.coins() < price) { refreshHints(); refuse(n, price); return; } // pas assez de pièces : refus (gentil), rien n'est payé ni montré
      if (isAnswerHint(n)) { askAnswer(n, price); return; } // la réponse toute faite : on demande d'abord
      buyHint(price);
    });
    function buyHint(price) {
      var P = window.OctoProgress;
      confirmBox.textContent = "";
      if (!P.payHint(def.id, price)) { refreshHints(); return; }
      P.grant("curious");
      emit("hint", { level: def.id });
      refreshHints(); // « octo:progress » l'a déjà fait, mais on ne dépend pas de l'ordre des écouteurs
      log("💡 Indice acheté (−" + price + " 🪙). Il reste affiché en haut.", "dim");
    }
    /** Pas assez de pièces : un refus rigolo, avec ce qu'il manque et comment en gagner. Rien n'est payé. */
    function refuse(n, price) {
      var have = window.OctoProgress.coins(), lack = price - have, answer = isAnswerHint(n);
      confirmBox.textContent = "";
      var msg = el("div", "octo-confirm__text");
      rich(msg, answer
        ? "🐕 **Ouaf, refusé !** Laita a fouillé ta poche : la réponse toute faite coûte **" + price + " 🪙** et tu n'en as que **" + have + "**. Il t'en manque **" + lack + "** ! Ramasse des pièces (et cherche les trous secrets 🤫), ou creuse-toi la tête : tu en es capable ! 💪"
        : "🐕 **Ouaf, la poche est trop légère !** Cet indice coûte **" + price + " 🪙** et tu en as **" + have + "**. Il t'en manque **" + lack + "** : ramasse des pièces pendant les trajets, ou relis le 📜 Briefing, il est gratuit !");
      var row = el("div", "octo-confirm__row"), ok = el("button", "octo-btn", "OK, je cherche encore !");
      ok.type = "button";
      ok.addEventListener("click", function () { confirmBox.textContent = ""; });
      row.appendChild(ok); confirmBox.appendChild(msg); confirmBox.appendChild(row);
      confirmBox.classList.add("is-refused");
      log("🪙 Pas assez de pièces (" + have + "/" + price + ").", "hint");
    }
    /** Avertissement avant l'indice qui donne la réponse : il faut confirmer. */
    function askAnswer(n, price) {
      var coins = window.OctoProgress.coins();
      confirmBox.textContent = ""; confirmBox.classList.remove("is-refused");
      var msg = el("div", "octo-confirm__text");
      rich(msg, "⚠️ **Attention !** Cet indice te donne **la réponse toute faite** : il n'y aura plus rien à chercher. Il coûte **" + price + " 🪙** (tu en as " + coins + "). Tu veux vraiment le payer ?");
      var row = el("div", "octo-confirm__row");
      var yes = el("button", "octo-btn octo-btn--warn", "Oui, je paie " + price + " 🪙"), no = el("button", "octo-btn", "Non, je garde mes pièces");
      yes.type = "button"; no.type = "button";
      yes.addEventListener("click", function () { buyHint(price); });
      no.addEventListener("click", function () { confirmBox.textContent = ""; log("👍 D'accord, tes pièces sont gardées.", "dim"); });
      row.appendChild(yes); row.appendChild(no);
      confirmBox.appendChild(msg); confirmBox.appendChild(row);
      no.focus(); // par sécurité, « Non » est sélectionné d'office
    }
    editor.addEventListener("keydown", function (e) {
      if (e.key === "Tab" && !e.shiftKey) { // indentation plutôt que perte de focus
        e.preventDefault();
        var s = editor.selectionStart, t = editor.selectionEnd;
        editor.value = editor.value.slice(0, s) + "  " + editor.value.slice(t);
        editor.selectionStart = editor.selectionEnd = s + 2;
      } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault(); hooks.compile();
      }
    });

    return {
      log: log, setBusy: setBusy,
      clearLog: function () { konsole.textContent = ""; },
      code: function () { return editor.value; },
      /** Hub : aucune interface. */
      hide: function () { show(dialog, false); show(panel, false); def = null; },
      /** Niveau : briefing d'abord, puis éditeur. */
      showLevel: function (d) {
        def = d; confirmBox.textContent = "";
        title.textContent = "NIVEAU " + d.id + " · " + d.title;
        refreshHints();
        editor.value = d.starter || "";
        editor.rows = Math.max(4, (d.starter || "").split("\n").length + 1);
        konsole.textContent = "";
        log("// Écris ta réponse à la place des ???, puis clique sur ⚡ Compiler (ou Ctrl+Entrée).", "dim");
        setBusy(false); show(panel, false);
        openBriefing();
      }
    };
  }

  /* ---------- Jeu : KAPLAY plein écran + scènes ---------- */

  /* Téléphone ou tablette tenu droit : le jeu se joue couché, on invite à tourner l'appareil. */
  var UPRIGHT = window.matchMedia ? window.matchMedia("(orientation: portrait) and (max-width: 1100px) and (pointer: coarse)") : { matches: false }; // la même règle que .octo-rotate dans octocat.css
  var STAY_KEY = "octocat-code:droit", stayUp = false; // « Jouer quand même » : retenu jusqu'à la fermeture de l'onglet
  try { stayUp = window.sessionStorage.getItem(STAY_KEY) === "1"; } catch { /* stockage indisponible */ }
  function isUpright() { return !stayUp && UPRIGHT.matches; } // l'invite est à l'écran

  /* Plein écran par défaut. Un navigateur ne l'accorde qu'à un geste : c'est donc le premier clic, toucher ou touche qui le lance. S'il a été quitté
   * (Échap, bouton retour), le geste qui suit le prochain changement de scène le remet ; « Quitter » dans le menu ⚙ est retenu pour les visites suivantes.
   * Pas sur iPad : Safari y prend les touchers d'un jeu pour de la frappe et coupe la partie avec une alerte (bugs.webkit.org 206853) ; iPhone n'a pas de
   * plein écran de page. Sur ces deux appareils, c'est le jeu posé sur l'écran d'accueil qui est en plein écran. */
  var FULL_EVENTS = ["pointerup", "click", "keydown"], fullArmed = false, fullHere = false;
  function canFull() {
    var ua = navigator.userAgent || "", apple = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    return !!document.fullscreenEnabled && !apple && !(window.matchMedia && window.matchMedia("(display-mode: fullscreen)").matches); // jeu installé, ou F11 : déjà en plein écran
  }
  function wantsFull() { return fullHere && (!window.OctoSettings || window.OctoSettings.get("fullscreen") !== false); }
  function goFull(e) {
    if (document.fullscreenElement || !wantsFull()) { armFull(false); return; }
    if (e.button || (e.target && e.target.closest && e.target.closest(".octo-set"))) return; // clic gauche seulement ; le menu ⚙ a son propre bouton
    if (e.type === "keydown" && (e.repeat || e.ctrlKey || e.altKey || e.metaKey || /^(Escape|Tab|F\d|Shift|Caps)/.test(e.code))) return;
    var p = document.documentElement.requestFullscreen({ navigationUI: "hide" });
    if (p && p.then) p.then(null, function () { /* refusé cette fois : le geste suivant réessaiera */ });
  }
  function armFull(on) {
    if (on === fullArmed) return;
    fullArmed = on;
    FULL_EVENTS.forEach(function (ev) { document[on ? "addEventListener" : "removeEventListener"](ev, goFull, true); });
  }
  function onFullChange() {
    var on = !!document.fullscreenElement, kb = navigator.keyboard;
    if (on) armFull(false);
    // Échap ouvre le menu ⚙, comme en fenêtre (Chrome, Edge) ; la tenir enfoncée quitte le plein écran. Ailleurs, le navigateur la garde pour lui.
    if (kb && kb.lock) { if (on) kb.lock(["Escape"]).then(null, function () { /* indisponible : Échap quitte le plein écran */ }); else kb.unlock(); }
  }
  /** Le cadre pour lequel le jeu est composé : l'écran entier s'il va passer en plein écran, sinon la fenêtre. */
  function frame() {
    var w = window.innerWidth, h = window.innerHeight, s = window.screen;
    if (!wantsFull() || !s || !s.width || !s.height) return { w: w, h: h };
    if (!window.matchMedia("(pointer: coarse)").matches) return { w: s.width, h: s.height };
    var a = Math.max(s.width, s.height), b = Math.min(s.width, s.height); // au doigt, le sens de la fenêtre fait foi
    return w >= h ? { w: a, h: b } : { w: b, h: a };
  }

  function createRotate(host, onStay) {
    var rotate = el("div", "octo-rotate" + (stayUp ? " is-off" : ""));
    rotate.appendChild(el("p", "octo-rotate__icon", "↻"));
    rotate.appendChild(el("p", "octo-rotate__text", "TOURNE TON APPAREIL"));
    rotate.appendChild(el("p", "octo-rotate__sub", "Le jeu se joue en mode paysage."));
    var stay = el("button", "octo-rotate__stay", "Jouer quand même");
    stay.type = "button";
    stay.addEventListener("click", function () {
      stayUp = true; rotate.classList.add("is-off");
      try { window.sessionStorage.setItem(STAY_KEY, "1"); } catch { /* ignoré */ }
      onStay();
    });
    rotate.appendChild(stay);
    host.appendChild(rotate);
  }

  function startGame(host) {
    if (typeof window.kaplay !== "function") {
      host.appendChild(el("p", "octo-hero__error", "KAPLAY n'a pas pu être chargé : le jeu est indisponible."));
      return null;
    }
    var canvas = el("canvas", "octo-canvas");
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "OctoCat-Code : un jeu d'aventure pour apprendre à programmer");
    var stage = el("div", "octo-stage");
    stage.appendChild(canvas); host.appendChild(stage);
    // Hauteur logique selon le format de la fenêtre : le monde (600 de large) tient toujours en entier.
    var dpr = window.devicePixelRatio || 1;
    var view = frame(), aspect = view.w / view.h, forFull = wantsFull();
    var H = Math.round(Math.min(360, Math.max(250, 600 / aspect)));
    var W = Math.max(200, Math.round(H * aspect));
    var k = window.kaplay({
      canvas: canvas, width: W, height: H, global: false,
      background: [13, 17, 23], crisp: true, texFilter: "nearest",
      focus: false, debug: false, touchToMouse: false,
      pixelDensity: Math.min(window.OctoFX && window.OctoFX.modest() ? 4 : 6, Math.max(1, view.h * dpr / H)) // net sur grands écrans ; plafonné à 4 sur appareils modestes
    });
    canvas.style.width = "100%"; canvas.style.height = "100%";
    var rawShake = k.shake; // « secousses de l'écran » : réglable dans le menu ⚙
    k.shake = function (n) { if (!window.OctoSettings || window.OctoSettings.get("shake")) rawShake.call(k, n); };
    window.OctoSprites.load(k);
    // apparences : « octo » et « laita » deviennent « octo-sN » / « laita-sN » selon le tour (N = 0 à 4), lu au moment où l'objet est créé ;
    // le monde en cours (un langage = un monde) change le décor : « sky » devient « sky-w1 » (Python) ou « sky-w2 » (JavaScript)
    var rawSprite = k.sprite, skinMemo = null, worldMemo = null, worldNames = window.OctoSprites.worldSprites;
    document.addEventListener("octo:progress", function () { skinMemo = null; worldMemo = null; });
    k.sprite = function (name, opt) {
      if (name === "octo" || name === "laita") {
        if (skinMemo === null) skinMemo = window.OctoProgress ? window.OctoProgress.skin() : 0;
        if (skinMemo) name = name + "-s" + skinMemo;
      } else if (worldNames[name]) {
        if (worldMemo === null) worldMemo = window.OctoProgress && window.OctoProgress.world ? window.OctoProgress.world() : 0;
        if (worldMemo > 0) name = name + "-w" + worldMemo;
      }
      return rawSprite.call(k, name, opt);
    };
    var applyFx = window.OctoFX ? window.OctoFX.install(k) : function () {}; // post-traitement (halo, étalonnage)
    var helpers = {
      wait: function (s) { return wait(k, s); },
      tween: function (d, fn, e) { return tween(k, d, fn, e); },
      palette: window.OctoSprites.palette
    };

    // les navigateurs n'autorisent le son qu'après un geste : le premier clic ou la première touche lance la musique
    // Sur iPhone / iPad (et Android), seul un geste RELÂCHÉ (touchend, pointerup, click) débloque le son : « pointerdown » seul ne suffit pas.
    // On reste donc à l'écoute jusqu'à ce que le son sorte vraiment, et on se remet à l'écoute si le navigateur le recoupe (retour d'une autre appli).
    var AUDIO_EVENTS = ["pointerdown", "pointerup", "touchend", "click", "keydown"], audioArmed = false;
    function unlockAudio(e) {
      if (e && e.target && e.target.closest && e.target.closest(".octo-audio")) return; // les commandes du son gèrent leur propre clic
      var m = music();
      m.unlock();
      if (m.ready && !m.ready()) return; // pas encore autorisé : le prochain geste réessaiera
      AUDIO_EVENTS.forEach(function (ev) { document.removeEventListener(ev, unlockAudio, true); });
      audioArmed = false;
    }
    function armAudio() {
      if (audioArmed) return;
      audioArmed = true;
      AUDIO_EVENTS.forEach(function (ev) { document.addEventListener(ev, unlockAudio, true); });
    }
    armAudio();
    document.addEventListener("visibilitychange", function () {
      var m = music(), s = m.state ? m.state().ctx : "none";
      if (!document.hidden && s !== "none" && s !== "running") window.setTimeout(function () { if (m.ready && !m.ready()) armAudio(); }, 300);
    });

    /** L'écran d'attente s'en va quand la première scène est vraiment dessinée (deux images après sa construction), pas avant : sinon l'écran reste vide pendant ce temps. */
    var revealed = false;
    function reveal() {
      if (revealed) return;
      revealed = true;
      window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { var splash = document.querySelector(".octo-boot"); if (splash) splash.remove(); }); });
    }
    var P = window.OctoProgress, cur = { name: null, def: null, ctrl: null }, busy = false;
    var homeUrl = host.getAttribute("data-home"), forcedStart = host.getAttribute("data-start"); // page 404 : scène imposée, retour au jeu par une vraie adresse
    if (/[?&]unlock=all\b/.test(window.location.search)) P.unlockAll();

    function nextName(id) { return levels[id + 1] ? "level" + (id + 1) : "hub"; }

    /** Navigation : "hub", "levelN" (trajet puis énigme ; opts.skip = directement l'énigme). */
    function goTo(name, opts) {
      if (name === "hub" && homeUrl) { window.location.assign(homeUrl); return; } // page 404 : « l'accueil » est le vrai jeu, à l'adresse du site
      var m = /^level(\d+)$/.exec(name), target = name;
      if (m && !P.isUnlocked(parseInt(m[1], 10))) { name = "hub"; target = "hub"; m = null; }
      else if (m && levels[m[1]] && levels[m[1]].run && !(opts && opts.skip)) target = "run" + m[1];
      busy = false;
      document.documentElement.setAttribute("data-octo-scene", name); // le menu ⚙ s'en sert (bouton « Accueil » seulement hors de l'accueil)
      // Sur une télé, la touche Retour fait « page précédente » : quitter l'accueil ajoute une page, Retour y ramène donc (tv.js) au lieu de fermer le jeu.
      if (name !== "notfound") { try { window.history[window.OctoTV && cur.name === "hub" && name !== "hub" ? "pushState" : "replaceState"](null, "", name === "hub" ? window.location.pathname : "#" + name); } catch { /* ignoré */ } }
      k.go(target);
    }

    document.addEventListener("octo:home", function () { goTo("hub"); }); // bouton « Accueil » du menu ⚙

    var ui = createUI(host, {
      menu: function () { goTo("hub"); },
      reset: function () { if (cur.ctrl && cur.ctrl.reset) cur.ctrl.reset(); },
      compile: function () {
        var def = cur.def;
        if (busy || !def || !def.validate || !cur.ctrl) return;
        emit("compile", { level: def.id });
        ui.clearLog();
        ui.log("$ octo-compile niveau-" + def.id, "dim");
        var result;
        try { result = def.validate(ui.code(), api); }
        catch (e) { result = { ok: false, messages: ["Erreur interne du validateur : " + e.message] }; }
        (result.messages || []).forEach(function (m) { ui.log(m, result.ok ? "ok" : "err"); });
        busy = true; ui.setBusy(true);
        if (result.ok) {
          var gained = P.complete(def.id), lapUp = gained.lap; // lapUp : "lap" (tour fini) ou "end" (3e tour fini : crédits)
          ui.log("✔ Bravo, ça marche ! 🎉", "ok");
          gained.forEach(function (key) { ui.log("🏆 Succès débloqué : " + P.achievements[key].title, "gold"); });
          emit("success", { level: def.id, result: result });
          music().victory();
          cur.ctrl.success(result).then(function () {
            ui.log(lapUp === "end" ? "→ Les crédits arrivent…" : lapUp === "lap" ? "→ Tour terminé ! Retour à l'accueil…" : levels[def.id + 1] ? "→ Le portail s'ouvre vers le niveau suivant…" : "→ Retour au menu…", "dim");
            window.setTimeout(function () { goTo(lapUp === "end" && scenes.credits ? "credits" : nextName(def.id)); }, 600);
          });
        } else {
          P.recordFail(def.id);
          ui.log("✗ Pas encore… lis le message ci-dessus et réessaie : tu peux y arriver ! (Le bouton 💡 Indice t'aide, il coûte des pièces 🪙.)", "err");
          emit("fail", { level: def.id, result: result });
          music().hit();
          cur.ctrl.fail(result).then(function () { busy = false; ui.setBusy(false); });
        }
      }
    });

    // Easter egg des torches (scenery.js) : la magie ouvre le portail sans avoir résolu l'énigme. Le niveau compte comme fini (tour, générique),
    // mais ne donne ni succès de niveau ni « sans faute ». Le moteur refuse pendant une animation (compilation en cours).
    var magicTaken = false;
    document.addEventListener("octo:magic", function (e) {
      if (busy || !cur.def || !/^level\d+$/.test(cur.name || "") || !e.detail) return;
      magicTaken = true; busy = true; ui.setBusy(true); e.detail.take = true;
      ui.log("✨ La magie ouvre le portail… même sans la solution !", "gold");
    });
    document.addEventListener("octo:magic-exit", function () {
      if (!magicTaken || !cur.def) return;
      magicTaken = false;
      var id = cur.def.id, lapUp = P.complete(id, { magic: true }).lap; // le niveau compte (tour, générique), sans pièces ni succès de niveau
      ui.log(lapUp === "end" ? "→ Les crédits arrivent…" : lapUp === "lap" ? "→ Tour terminé ! Retour à l'accueil…" : levels[id + 1] ? "→ Tu passes le portail vers le niveau suivant !" : "→ Retour à l'accueil…", "dim");
      window.setTimeout(function () { goTo(lapUp === "end" && scenes.credits ? "credits" : nextName(id)); }, 300);
    });

    function leave() { magicTaken = false; if (cur.ctrl && cur.ctrl.destroy) cur.ctrl.destroy(); cur.ctrl = null; }

    /** Trajet au clavier (plateformes / beat'em up) avant l'énigme du niveau. */
    function enterRun(def) {
      reveal(); leave(); armFull(wantsFull() && !document.fullscreenElement);
      cur.name = "run" + def.id; cur.def = null;
      ui.hide();
      var world = window.OctoWorlds && P.world ? P.world() : 0; // un langage = un monde : le trajet (et son titre) change avec lui
      if (music().setWorld) music().setWorld(world); // et la musique : tonalité, tempo et timbre du monde
      music().setMood(0); music().setBattle(false);
      applyFx();
      cur.ctrl = window.OctoPlay.createRun(k, helpers, world ? window.OctoWorlds.apply(def, world) : def, { finish: function () { goTo("level" + def.id, { skip: true }); } });
      canvas.focus(); tellCursor();
    }

    /** Le niveau avec le titre de son monde (briefing et éditeur) : « Le Marais des Chaînes » en Python, « La Nébuleuse des Chaînes » en JavaScript… */
    function titled(def) {
      var wt = window.OctoWorlds && P.world ? window.OctoWorlds.title(def.id, P.world()) : null;
      if (!wt) return def;
      var c = Object.assign({}, def, { title: wt }), lore = window.OctoWorlds.lore(def.id, P.world());
      if (def.briefing) c.briefing = Object.assign({}, def.briefing, { title: wt }, lore ? { lore: lore } : {}); // l'histoire change avec le monde, la leçon reste la même
      return c;
    }

    function enter(name, def, isLevel) {
      reveal(); leave(); armFull(wantsFull() && !document.fullscreenElement);
      if (name === "hub") { try { window.localStorage.setItem("octocat-code:boot", String(P.world ? P.world() : 0)); } catch { /* ignoré */ } } // l'image d'attente de la prochaine visite : celle de ce monde
      cur.name = name; cur.def = def; cur.ctrl = null;
      if (music().setWorld) music().setWorld(P.world ? P.world() : 0);
      music().setMood(isLevel && def.mood != null ? def.mood : 0);
      music().setBattle(isLevel && !!def.combat); // combat : musique épique, seulement pour les niveaux qui le demandent
      var ctx = { go: goTo, host: host, name: name, reserve: isLevel ? 0.4 : 0 };
      applyFx();
      cur.ctrl = def.scene(k, helpers, ctx);
      if (isLevel) { var shown = window.OctoLangs ? window.OctoLangs.apply(def, P.lang()) : def; ui.showLevel(titled(shown)); } else { ui.hide(); canvas.focus(); }
    }

    Object.keys(scenes).forEach(function (name) { k.scene(name, function () { enter(name, scenes[name], false); }); });
    Object.keys(levels).forEach(function (id) {
      k.scene("level" + id, function () { enter("level" + id, levels[id], true); });
      if (levels[id].run && window.OctoPlay) k.scene("run" + id, function () { enterRun(levels[id]); });
    });

    // Reprise : #levelN rouvre le niveau (s'il est débloqué), #grange La Grange (à mettre en favori sur une télé), sinon on démarre au menu.
    var start = /^#(level\d+|grange)$/.test(window.location.hash) ? window.location.hash.slice(1) : "hub";
    if (/^level\d+$/.test(start) && !(levels[start.slice(5)] && P.isUnlocked(parseInt(start.slice(5), 10)))) start = "hub";
    if (P.creditsPending() && scenes.credits && start !== "grange") start = "credits"; // le jeu est fini mais les crédits n'ont pas été vus (page fermée en route)
    if (forcedStart && scenes[forcedStart]) start = forcedStart;
    k.onLoad(function () { goTo(start); });

    // Le format du cadre a changé (voir frame) : on recompose la vue (rechargement). Passer en plein écran ou en sortir n'en est pas un : le jeu est
    // composé pour l'écran entier, et le canvas garde son format dans la fenêtre, entouré de bandes (CSS). Composé pour la fenêtre (choix du menu ⚙),
    // il n'est jamais rechargé en plein écran : il le ferait quitter (écran noir puis retour à la fenêtre).
    var timer = null;
    host.style.setProperty("--octo-aspect", (W / H).toFixed(4));
    // Tactile : le clavier virtuel ou les barres du navigateur qui apparaissent changent la hauteur de la fenêtre. Ce n'est pas un vrai
    // changement de format : pas de rechargement pendant la frappe (le code tapé serait perdu) et seuil large (seule une rotation compte).
    var coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches), startW = window.innerWidth;
    function relayout() {
      if (isUpright() || (document.fullscreenElement && !forFull)) return; // tenu droit un instant : l'invite cache le jeu, qui attend ; couché à nouveau, il reprend là où il en était
      var ae = document.activeElement;
      if (ae && /^(TEXTAREA|INPUT|SELECT)$/.test(ae.tagName)) return; // le clavier est ouvert : on recompose à la fermeture (focusout)
      if (coarse && window.innerWidth === startW) return; // seule la hauteur a changé : c'est le clavier ou les barres du navigateur, jamais une rotation
      var now = frame();
      if (Math.abs(now.w / now.h / aspect - 1) > (coarse ? 0.25 : 0.06)) window.location.reload();
    }
    window.addEventListener("resize", function () { window.clearTimeout(timer); timer = window.setTimeout(relayout, 400); });
    window.addEventListener("orientationchange", function () { window.clearTimeout(timer); timer = window.setTimeout(relayout, 700); });
    document.addEventListener("focusout", function () { window.clearTimeout(timer); timer = window.setTimeout(relayout, 600); });
    // iPhone / iPad : le pincement à deux doigts (deux boutons tenus en même temps) ne doit jamais zoomer la page
    document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
    // Plein écran : la souris est cachée (même dans un niveau) ; un clic molette la montre ou la cache à nouveau.
    // Elle reste visible à l'accueil et dans La Grange, où l'on clique dans le décor (CSS), et toujours sur une télé : le message n'arrive donc qu'au premier trajet.
    var root = document.documentElement, cursorToast = null, cursorTold = false;
    function tellCursor() { if (cursorTold || coarse || !root.classList.contains("octo-hide-cursor") || !/^run/.test(cur.name || "")) return; cursorTold = true; toast("Souris cachée · clic molette pour la montrer"); }
    function toast(text) {
      if (!cursorToast) { cursorToast = el("div", "octo-toast"); host.appendChild(cursorToast); }
      cursorToast.textContent = text; cursorToast.classList.add("is-on");
      window.clearTimeout(cursorToast.__t); cursorToast.__t = window.setTimeout(function () { cursorToast.classList.remove("is-on"); }, 2600);
    }
    document.addEventListener("mousedown", function (e) {
      if (e.button !== 1 || !document.fullscreenElement) return;
      e.preventDefault();
      toast(root.classList.toggle("octo-hide-cursor") ? "Souris cachée · clic molette pour la montrer" : "Souris visible · clic molette pour la cacher");
    });
    document.addEventListener("auxclick", function (e) { if (e.button === 1 && document.fullscreenElement) e.preventDefault(); });
    // Plein écran : le clic droit sert à lancer le shuriken, pas à ouvrir le menu du navigateur (sauf dans un champ de texte : coller).
    document.addEventListener("contextmenu", function (e) {
      if (!document.fullscreenElement) return;
      var t = e.target && e.target.tagName;
      if (t !== "TEXTAREA" && t !== "INPUT") e.preventDefault();
    });
    function framed() { root.classList.toggle("octo-fs-on", !!document.fullscreenElement || wantsFull()); } // le canvas garde son format
    framed();
    document.addEventListener("fullscreenchange", function () {
      framed();
      var hide = !!document.fullscreenElement && !window.OctoTV && (!window.OctoSettings || window.OctoSettings.get("hideCursor") !== false);
      root.classList.toggle("octo-hide-cursor", hide);
      if (!hide) cursorTold = false;
      tellCursor();
      window.clearTimeout(timer);
      if (!document.fullscreenElement) timer = window.setTimeout(relayout, 900); // retour à la fenêtre : format redevenu normal, sinon on recompose
    });

    host.__kaplay = k;
    return { k: k, goTo: goTo, relayout: relayout };
  }

  function mountGame(host) {
    if (host.__octo) return;
    host.__octo = true;
    host.classList.add("octo-hero");
    host.innerHTML = "";
    if (!host.getAttribute("data-start") && canFull()) { // le jeu, pas la page 404
      fullHere = true;
      document.addEventListener("fullscreenchange", onFullChange);
      armFull(wantsFull());
    }
    var game = null, timer = null, boot = document.querySelector(".octo-boot");
    function start() {
      if (game) return;
      window.removeEventListener("resize", turned); window.removeEventListener("orientationchange", turned);
      game = startGame(host);
      if (game) mounted.push(host);
    }
    // Tenu droit : rien ne sert de construire le jeu maintenant, il faudrait tout refaire une fois l'écran tourné (le plus long sur un vieux téléphone).
    function turned() {
      window.clearTimeout(timer);
      timer = window.setTimeout(function () { if (!isUpright()) begin(); }, 150); // la fenêtre a pris sa forme définitive
    }
    function begin() {
      if (boot) boot.style.display = "";
      window.requestAnimationFrame(function () { window.setTimeout(start, 0); }); // l'image d'attente d'abord, la construction ensuite
    }
    createRotate(host, function () { if (game) game.relayout(); else begin(); });
    if (!isUpright()) { start(); return; }
    if (boot) boot.style.display = "none";
    window.addEventListener("resize", turned); window.addEventListener("orientationchange", turned);
  }

  var api = {
    version: "0.2.0",
    interpreter: { run: run, evalExpr: evalExpr },
    validators: validators,
    registerLevel: function (def) { levels[def.id] = def; },
    registerScene: function (name, def) { scenes[name] = def; },
    on: function (ev, cb) { (listeners[ev] = listeners[ev] || []).push(cb); return api; },
    mount: function () {
      Array.prototype.forEach.call(document.querySelectorAll(".octo-scene[data-fullscreen]"), mountGame);
    },
    isUpright: isUpright,
    get levels() { return levels; },
    get mounted() { return mounted; }
  };

  window.gameEngine = api;

  function boot() { api.mount(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
