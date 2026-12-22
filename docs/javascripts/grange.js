/* OctoCat-Code — La Grange (la vieille grange retapée en maison de campagne de la famille) : le cadeau de Noël caché dans le jeu.
 * On y entre depuis l'accueil (la maison à côté de la niche de Laita, ou le bouton 🏠 GRANGE) ou par l'adresse #grange (favori sur une télé). À l'intérieur : poutres,
 * guirlandes, village enneigé à la fenêtre, poêle et chaussettes, un sapin nu que Maman fait décorer (« AU TRAVAIL ! »), et trois cadeaux, un par héros de la famille
 * (Liam, Elias, Izia). Ouvrir un cadeau fait lire un petit mot ; quand les trois sont ouverts, le sapin s'embrase, puis viennent la lettre du Père Noël (c'est lui qui a commandé le jeu) et le mot de tonton, son lutin. Laita, la chienne, suit l'OctoCat (elle n'est pas un héros : c'est leur chienne).
 * Les textes sont en capitales sans accents (la police du canvas n'a pas les accents). Rien n'est enregistré ailleurs que dans le navigateur du joueur.
 */
(function () {
  "use strict";

  var KEY = "octocat-code:grange:v1";

  /** Un héros = un cadeau. `icon` est un sprite déjà chargé par le jeu (étoile, pièce, cœur). */
  var HEROES = [
    { id: "liam", name: "LIAM", icon: "power", power: "LE COURAGE", color: "#58a6ff",
      text: "QUAND OCTOCAT SAUTE PAR-DESSUS UN TROU SANS AVOIR PEUR, C'EST UN PEU TOI. DANS CE JEU, LIAM, TU ES SON COURAGE !" },
    { id: "elias", name: "ELIAS", icon: "bit", power: "LA CURIOSITE", color: "#5fd47a",
      text: "QUAND OCTOCAT PART DECOUVRIR UNE SALLE SECRETE OU FAIT UNE MAGIE, C'EST UN PEU TOI. DANS CE JEU, ELIAS, TU ES SA CURIOSITE !" },
    { id: "izia", name: "IZIA", icon: "heart", power: "LE GRAND COEUR", color: "#f778ba",
      text: "QUAND OCTOCAT PROTEGE SES AMIS ET QUE SON COEUR LE REND INVINCIBLE, C'EST UN PEU TOI. DANS CE JEU, IZIA, TU ES SON GRAND COEUR !" }
  ];
  /** Le jeu est une commande du Père Noël : sa lettre d'abord, puis le mot de tonton, son lutin sur ce coup. */
  var LETTER = {
    title: "LETTRE DU PERE NOEL",
    text: "LIAM, ELIAS, IZIA : CETTE ANNEE, MON TRAINEAU DEBORDE ET MES LUTINS NE SAVENT PAS CODER ! J'AI DONC CHOISI LE MEILLEUR LUTIN QUE JE CONNAISSE POUR FABRIQUER VOTRE JEU : VOTRE TONTON. HO HO HO !",
    sign: "- LE PERE NOEL -"
  };
  var FINALE = {
    title: "JOYEUX NOEL 2026 !",
    text: "VOUS ETES LES 3 HEROS DE CE JEU, ET UNE PART DE CHACUN DE VOUS VIT DANS OCTOCAT. LE PERE NOEL M'A PRETE UN BONNET DE LUTIN, MAIS PAS SES RENNES... A BIENTOT A LA GRANGE ! LAITA VOUS DIT OUAF !",
    sign: "- TONTON, LUTIN EN CHEF -"
  };
  var GIFT_SIGN = "- LE PERE NOEL ET SON LUTIN TONTON -";
  var TREE_WAIT = "LE PERE NOEL A DIT : LES 3 CADEAUX D'ABORD !";

  /** Le sapin arrive nu : Maman lance la décoration (ou le fait seule après le 3e cadeau), puis prend la pose. */
  var DECO = { bare: "LE SAPIN N'EST PAS DECORE !", ask: "DEMANDE A MAMAN !", go: "AU TRAVAIL !", yes: "C'EST PARTI !", hero: "WONDER MAMAN !", done: "MISSION SAPIN REUSSIE !" };

  /** Cadeaux déjà ouverts et sapin décoré : { opened: { liam: true, … }, deco: true }. Lecture prudente (le stockage peut manquer ou contenir n'importe quoi). */
  function load() {
    var s = { opened: {}, deco: false };
    try {
      var o = JSON.parse(window.localStorage.getItem(KEY) || "null");
      if (o && typeof o === "object" && o.opened && typeof o.opened === "object") HEROES.forEach(function (hero) { if (o.opened[hero.id] === true) s.opened[hero.id] = true; });
      s.deco = !!o && o.deco === true;
    } catch { /* stockage absent ou illisible : on repart de zéro */ }
    if (allOpened(s)) s.deco = true; // déjà venu quand le sapin était décoré d'avance
    return s;
  }
  function save(s) {
    try { window.localStorage.setItem(KEY, JSON.stringify({ opened: s.opened, deco: s.deco === true })); } catch { /* navigation privée : tant pis, la visite reste jouable */ }
  }
  /** « Recommencer le jeu à zéro » (⚙) : cadeaux refermés, sapin à décorer. */
  function reset() { try { window.localStorage.removeItem(KEY); } catch { /* stockage absent : rien n'était gardé */ } }
  function count(s) { return HEROES.filter(function (hero) { return s.opened[hero.id]; }).length; }
  function allOpened(s) { return count(s) === HEROES.length; }

  window.OctoGrange = { HEROES: HEROES, LETTER: LETTER, FINALE: FINALE, GIFT_SIGN: GIFT_SIGN, TREE_WAIT: TREE_WAIT, DECO: DECO, KEY: KEY, load: load, save: save, reset: reset, count: count, allOpened: allOpened };

  if (!window.gameEngine) return;

  window.gameEngine.registerScene("grange", {
    alt: "L'intérieur de La Grange, la maison de campagne de la famille, décorée pour Noël : un poêle à bois avec deux petits chats, un grand sapin à décorer, des guirlandes, un village enneigé à la fenêtre où passe parfois un traîneau, l'enseigne LA GRANGE habillée de guirlandes et d'un bonnet de Père Noël, Papa et Maman bras dessus bras dessous, et trois cadeaux à ouvrir, un pour chaque héros.",

    scene: function (k, h, ctx) {
      var M = window.OctoMusic, kit = window.OctoPlay && window.OctoPlay.kit;
      var VW = k.width(), VH = k.height();
      function rgb(hex) { return k.Color.fromHex(hex); }
      function add(list) { list.push(k.fixed()); return k.add(list); }
      function sfx(name) { try { if (M) M.sfx(name); } catch { /* le son est un bonus */ } }
      function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
      var fit = Math.min(1, VW / 420), u = VH / 250;
      function fsz(n) { return Math.max(7, Math.round(n * fit)); }
      var SO = Math.max(2, Math.round(VH / 100)), SD = Math.max(0.5, Math.floor(Math.min((SO - 1) / 2, VW / 400) * 4) / 4), SG = 2 * SD; // SD : l'échelle des dessins de la maison (deux fois plus fins que les autres)
      var FLOOR = Math.round(VH * 0.74), BASE = Math.round(FLOOR + (VH - FLOOR) * 0.62), GBASE = Math.round(FLOOR + (VH - FLOOR) * 0.5), TBASE = Math.round(FLOOR + (VH - FLOOR) * 0.34);
      var state = load(), alive = true, time = 0;
      var touch = false, tv = !!window.OctoTV;
      try { touch = window.matchMedia("(pointer: coarse)").matches; } catch { /* ancien navigateur */ }
      if (tv) touch = false; // une télécommande, pas un doigt
      if (M) { try { M.setMood(0); M.setBattle(false); } catch { /* ignoré */ } }
      k.camPos(VW / 2, VH / 2);

      // ----- géométrie de l'enseigne (la fenêtre, les guirlandes et la famille se placent autour d'elle) -----
      var SGN = Math.max(1, Math.floor(Math.min(VW * 0.58 / 177, VH * 0.34 / 63) * 2) / 2), sX = VW / 2, sY = Math.round(VH * 0.21);
      var PLATE = 0.82, pw = 175 * SGN, ph = 49 * SGN, signFlare = 0, chaseT = 0, signL = sX - pw / 2 - 10, signB = sY + ph / 2 + 8 * SGN;
      var G = window.OctoSprites.grange || {}, COLS = ["#ff5c5c", "#ffd54a", "#5fd47a", "#58a6ff", "#f778ba"], COLR = COLS.map(rgb), x, i;
      function deco(name, px, py, anchor, s, z) { return add([k.sprite("barn-" + name), k.pos(px, py), k.anchor(anchor), k.scale(s), k.z(z)]); }
      function quarter(n) { return Math.ceil(n * 4) / 4; }

      // ----- décor : planches du plafond au sol, pierres derrière le poêle, poutre et poteau, parquet, tapis. De grandes tuiles : peu d'objets, donc léger pour un vieux téléphone -----
      var fireX = Math.round(Math.max(VW * 0.075, 41 * SD)), fireY = FLOOR + Math.round((VH - FLOOR) * 0.3);
      var WS = quarter(FLOOR / 128), FS = quarter((VH - FLOOR) / 96), BMS = Math.max(0.5, Math.round(u * 2.2) / 4), beamY = Math.round(VH * 0.03);
      for (x = 0; x < VW; x += 96 * WS) deco("wall", x, FLOOR, "botleft", WS, -8);
      for (x = 0; x < VW; x += 128 * FS) deco("floor", x, FLOOR, "topleft", FS, -3);
      var stoneR = Math.round(fireX + 45 * SD);
      deco("stone", Math.min(0, stoneR - 60 * WS), FLOOR, "botleft", WS, -7.9);
      for (i = 0; i < FLOOR; i += 128 * BMS) add([k.sprite("barn-beam"), k.pos(VW + 2, i), k.anchor("topleft"), k.scale(BMS), k.rotate(90), k.z(-7.6)]); // le poteau de droite
      for (x = -40 * BMS; x < VW; x += 128 * BMS) deco("beam", x, beamY, "topleft", BMS, -7.5);
      // la fenêtre : le village, la lune, la neige qui tombe et, de temps en temps, le traîneau du Père Noël
      var winX = Math.round(stoneR + 3), winY = Math.round(winX + 92 * SD > signL ? signB + 4 : beamY + 24 * BMS + 14 * SD);
      winY = Math.min(winY, FLOOR - 98 * SD);
      var vx = winX + 16 * SD, vy = winY + 14 * SD;
      deco("view", vx, vy, "topleft", SD, -6.9);
      var sleigh = add([k.sprite("barn-sleigh"), k.pos(vx, vy), k.anchor("center"), k.scale(SD), k.opacity(0), k.z(-6.8)]), sleighT = -4;
      deco("window", winX, winY, "topleft", SD, -6.6);
      var candle = add([k.sprite("glow"), k.pos(winX + 45 * SD, winY + 69 * SD), k.anchor("center"), k.scale(0.7 * SD), k.color(rgb("#ffb347")), k.opacity(0.4), k.z(-6.5)]);
      // la guirlande de sapin sous la poutre, et ses ampoules (pas celles que l'enseigne cacherait)
      var bulbs = [], GY = Math.round(beamY + 24 * BMS - 5 * SD), swags = Math.ceil(VW / (96 * SD)), swag0 = (VW - swags * 96 * SD) / 2;
      for (i = 0; i < swags; i++) {
        x = swag0 + i * 96 * SD;
        if (x > signL && x + 96 * SD < 2 * sX - signL) continue;
        deco("swag", x, GY, "topleft", SD, -5.2);
        (G.swagBulbs || []).forEach(function (p, n) {
          var bx = x + (p[0] + 0.5) * SD, bs = Math.max(3, Math.round(3 * SD));
          if (bx > signL && bx < 2 * sX - signL) return;
          bulbs.push({ o: add([k.rect(bs, bs + 1), k.pos(bx, GY + p[1] * SD), k.anchor("center"), k.color(COLR[(i * 5 + n) % COLR.length]), k.opacity(1), k.z(-5.1)]), p: (i * 5 + n) * 1.7, sp: 1.5 + (n % 4) * 0.5 });
        });
      }
      // le grand tapis tressé, sous les cadeaux (une moitié et son reflet)
      var rugX = Math.round(VW * 0.34), rugY = GBASE - 15 * SD;
      deco("rug", rugX, rugY, "topright", SD, 0.5); deco("rug", rugX, rugY, "topleft", SD, 0.5).flipX = true;

      // ----- le poêle : tuyau jusqu'au plafond, flammes, chaussettes sur leur barre de fer, deux petits chats sur la plaque -----
      var fireGlow = add([k.sprite("glow"), k.pos(fireX, fireY - 11 * SG), k.anchor("center"), k.scale(SG * 2.6), k.color(rgb("#ff9a3c")), k.opacity(0.2), k.z(1.3)]);
      var pipeW = 16 * SD, pipeX = fireX - pipeW / 2, pipeH = fireY - 57 * SD, catBase = fireY - 53 * SD;
      add([k.rect(pipeW, pipeH), k.pos(pipeX, 0), k.color(rgb("#1b1b22")), k.z(-7.3)]);
      add([k.rect(3 * SD, pipeH), k.pos(pipeX + SD, 0), k.color(rgb("#565a6b")), k.z(-7.29)]);
      for (var py = pipeH - 40 * SD; py > 0; py -= 52 * SD) add([k.rect(pipeW + 4 * SD, 4 * SD), k.pos(pipeX - 2 * SD, py), k.color(rgb("#c99a3a")), k.z(-7.28)]); // bagues de laiton
      deco("stock", fireX, Math.round(Math.min(VH * 0.4, catBase - 76 * SD)), "top", SD, -7.2);
      deco("fire", fireX, fireY, "bot", SD, 1);
      var flame = add([k.sprite("barn-flame", { frame: 0 }), k.pos(fireX, fireY - 6 * SD), k.anchor("bot"), k.scale(SD), k.z(1.1)]);
      var cats = [
        { kind: "a", dx: -20, rate: 2.2, words: ["MIAOU !", "MROUAW ?", "MIAOU MIAOU !"], n: 0, hop: 0 },
        { kind: "b", dx: 20, rate: 0.9, words: ["RON RON...", "MRRR...", "RONRON RONRON"], n: 0, hop: 0 }
      ].map(function (c) {
        c.x = fireX + c.dx * SD;
        c.o = add([k.sprite("cat-" + c.kind, { frame: 0 }), k.pos(c.x, catBase), k.anchor("bot"), k.scale(SD), k.z(1.2)]);
        return c;
      });
      function catAt(p) {
        for (var q = 0; q < cats.length; q++) if (Math.abs(p.x - cats[q].x) < 16 * SD + 4 && p.y > catBase - 28 * SD - 4 && p.y < catBase + 3) return cats[q];
        return null;
      }
      function catAct(c) {
        if (c.hop > 0) return;
        c.hop = 1; sfx(c.kind === "a" ? "boing" : "heart");
        say(c.words[c.n++ % c.words.length], c.x, catBase - 18 * SG, c.kind === "a" ? "#ffb26b" : "#d6dcf0");
        if (c.kind === "a") { laitaHop = 0.8; h.wait(0.3).then(function () { if (alive) sfx("bark"); }); } // Laïta voit un chat : ouaf !
        else burst(c.x, catBase - 8 * SG, ["#ff7eb6", "#ffb3d9"], 5);
      }
      // ----- le sapin : aussi grand que la pièce le permet, le long du mur de droite (dessin deux fois plus fin que le reste, comme Papa et Maman) -----
      var TW = 96, TH = 136, TS = Math.max(0.75, Math.floor(Math.min((TBASE - GY - 6 * SD) / TH, VW * 0.3 / TW) * 4) / 4);
      var treeX = Math.round(VW - TW / 2 * TS - 4), treeL = treeX - TW / 2 * TS, treeR = 30 * TS, starY = TBASE - (TH - 14) * TS;
      var WARM = ["#fff6d8", "#ffd977"].map(rgb), FROM = G.treeFrom || [999, 71, 47, 0], dressed = state.deco ? 3 : 0, decorating = false; // dressed : les étages déjà décorés (les 4 images du sapin)
      function treeAt(p) { return k.pos(treeX + (p[0] + 0.5 - TW / 2) * TS, TBASE - (TH - p[1] - 0.5) * TS); }
      var treeGlow = add([k.sprite("glow"), k.pos(treeX, TBASE - TH * 0.48 * TS), k.anchor("center"), k.scale(TS * 2.1, TS * 2.7), k.color(rgb("#ffd98a")), k.opacity(0.2), k.z(1.9)]);
      var rays = [0, 45, 90, 135].map(function (a) { // les rayons de l'étoile, quand tout est allumé
        return add([k.rect(Math.round((a % 90 ? 46 : 64) * TS), Math.max(1, Math.round(1.5 * TS))), k.pos(treeX, starY), k.anchor("center"), k.rotate(a), k.color(rgb("#fff0a0")), k.opacity(0), k.z(1.95)]);
      });
      var starGlow = add([k.sprite("glow"), k.pos(treeX, starY), k.anchor("center"), k.scale(TS), k.color(rgb("#ffe27a")), k.opacity(0.5), k.z(1.96)]);
      var tree = add([k.sprite("barn-tree", { frame: dressed }), k.pos(treeX, TBASE), k.anchor("bot"), k.scale(TS), k.z(2)]);
      var box = dressed ? null : deco("box", Math.round(treeX + 6 * TS), TBASE + 12 * SD, "bot", SD, 2.4); // le carton des décorations attend au pied
      // les ampoules (seulement sur les étages décorés) : blanches et dorées d'abord, de toutes les couleurs une fois les trois cadeaux ouverts (une sur deux a son halo)
      var bulbS = Math.max(3, Math.round(2.6 * TS)), treeLights = (G.treeBulbs || []).map(function (p, n) {
        return {
          halo: n % 2 ? null : add([k.sprite("glow"), treeAt(p), k.anchor("center"), k.scale(0.34 * TS), k.color(WARM[0]), k.opacity(0.4), k.z(2.05)]),
          o: add([k.rect(bulbS, bulbS), treeAt(p), k.anchor("center"), k.color(WARM[n % 2]), k.opacity(1), k.z(2.1)]), y: p[1], p: n * 1.9, sp: 1.6 + (n % 5) * 0.45, n: n
        };
      });
      function lightUp(l) { l.o.color = COLR[l.n % COLR.length]; if (l.halo) l.halo.color = COLR[l.n % COLR.length]; }
      var lit = allOpened(state) ? treeLights.length : 0, litT = 0, finaleOn = lit > 0;
      if (finaleOn) treeLights.forEach(lightUp);

      // ----- Papa et Maman, bras dessus bras dessous, à droite des cadeaux (clique sur eux : ils font un petit numéro) -----
      var SF = Math.max(2, Math.floor(Math.min(SG + 1, (TBASE - (sY + ph / 2 + 4)) / 50, VW * 0.34 / 56) * 2) / 2); // des adultes : bien plus grands que Laïta (un jack russell) ; ils tiennent sous l'enseigne, et font 56 pixels de large à deux
      var FB = TBASE, famX = Math.round(Math.min(VW * 0.665, treeL + 10 * TS - 45 * SF)), momL = famX + 28 * SF; // sol du couple, bord gauche, bord gauche de Maman
      var dad = add([k.sprite("dad", { frame: 0 }), k.pos(famX, FB), k.anchor("botleft"), k.scale(SF / 2), k.z(2.2)]);
      var mom = add([k.sprite("mom", { frame: 0 }), k.pos(momL, FB), k.anchor("botleft"), k.scale(SF / 2), k.z(2.3)]);
      var crepe = add([k.sprite("crepe"), k.pos(famX, FB), k.anchor("center"), k.scale(SF), k.rotate(0), k.opacity(0), k.z(30.4)]); // lancée haut, elle passe devant l'enseigne
      var famBusy = { dad: false, mom: false }, famN = { dad: 0, mom: 0 };
      /** Un mot qui flotte en l'air puis s'efface (cris, onomatopées). */
      function say(str, px, py, color, life) {
        var o = label(str, fsz(10), color || "#ffffff", px, py, 31);
        px = clamp(px, o.width / 2 + 4, VW - o.width / 2 - 4); // toujours en entier à l'écran
        h.tween(life || 1.2, function (e, p) { place(o, px, py - (life ? 5 : 20) * u * p); show(o, p < 0.65 ? 1 : (1 - p) / 0.35); }).then(function () { if (o.plate.exists()) o.plate.destroy(); if (o.exists()) o.destroy(); });
        return o;
      }
      function famHit(p) {
        if (p.x > famX - 2 * SF && p.x < famX + 56 * SF && p.y > FB - 50 * SF && p.y < FB + 2) return p.x < momL + 4 * SF ? "dad" : "mom";
        return null;
      }
      function famNear() { return !card && Math.abs(octo.pos.x - (famX + 28 * SF)) <= 30 * SF + 10 * SO + 14; }
      function famAct(who) { if (!card) { if (who === "mom") momReact(); else dadReact(); } }
      /** Papa, tour à tour : saute une crêpe (il la rattrape), tape des clous (TOC TOC TOC), jette une crêpe… que Laïta attrape en vol. */
      function dadReact() {
        if (famBusy.dad) return;
        famBusy.dad = true;
        var v = famN.dad++ % 3, panX = famX + 3 * SF, panY = FB - 39 * SF, hx = famX + 7 * SF, hy = FB - 21 * SF;
        function done() { dad.frame = 0; famBusy.dad = false; }
        if (v === 1) { // le marteau : trois coups
          var n = 0;
          (function bang() {
            if (!alive) return;
            dad.frame = 2;
            h.wait(0.2).then(function () {
              if (!alive) return;
              dad.frame = 3; n++; sfx("bit"); burst(hx, hy, ["#ffe08a", "#ffffff", "#c4c9d4"], 8); say(n < 3 ? "TOC !" : "TOC TOC !", hx, hy - 30 * SF, "#ffe08a");
              h.wait(0.22).then(function () { if (!alive) return; if (n < 3) bang(); else { dad.frame = 0; h.wait(0.3).then(function () { if (alive) done(); }); } });
            });
          })();
          return;
        }
        var steal = v === 2, tx = steal ? laita.pos.x : panX, ty = steal ? BASE - 14 * SO : panY - 3 * SF;
        dad.frame = 1; sfx("boing"); crepe.opacity = 1;
        h.tween(steal ? 1.25 : 1, function (e, p) {
          crepe.pos.x = panX + (tx - panX) * p; crepe.pos.y = panY - 3 * SF + (ty - panY + 3 * SF) * p - Math.sin(p * Math.PI) * 80 * u; crepe.angle = p * 540;
        }).then(function () {
          if (!alive) return;
          crepe.opacity = 0; crepe.angle = 0;
          if (steal) { laitaHop = 1; sfx("bark"); say("OUAF !", laita.pos.x, BASE - 40 * SO, "#ffe08a"); dad.frame = 0; say("OH NON !", famX + 12 * SF, FB - 52 * SF, "#ff9a9a"); burst(laita.pos.x, BASE - 14 * SO, ["#ffd54a", "#ffffff"], 10); }
          else { sfx("bit"); say("HOP !", panX + 4 * SF, panY - 14 * SF, "#ffe08a"); burst(panX, panY - 3 * SF, ["#ffd54a", "#f6cd70"], 8); }
          h.wait(0.7).then(function () { if (alive) done(); });
        });
      }
      /** Le sapin est nu : Maman crie « AU TRAVAIL ! », Papa cloue, les étages se décorent un par un, l'étoile en dernier ; elle finit en Wonder Maman. */
      function decorate(then) {
        if (decorating || dressed === 3) return;
        decorating = true; famBusy.mom = famBusy.dad = true;
        mom.frame = 2; dad.frame = 0; sfx("checkpoint"); say(DECO.go, momL + 14 * SF, FB - 50 * SF, "#ffe08a", 1.6); celebrate = 0.7;
        h.wait(1).then(function () {
          if (!alive) return;
          dad.frame = 2; say(DECO.yes, famX + 10 * SF, FB - 54 * SF, "#9ae7ff"); laitaHop = 1; sfx("bark");
          h.wait(0.7).then(dress);
        });
        function dress() {
          if (!alive) return;
          dressed++; tree.frame = dressed; dad.frame = 3; mom.frame = dressed % 2; laitaHop = 0.8; celebrate = 0.6;
          sfx("star"); if (dressed === 3) sfx("magic");
          var ty = dressed === 3 ? starY : TBASE - (TH - FROM[dressed] - 20) * TS;
          for (var q = 0; q < 26; q++) spark(treeX + k.rand(-1, 1) * treeR * (1.3 - dressed * 0.3), ty + k.rand(-10, 10) * TS, k.rand(-60, 60), k.rand(-70, 10), k.rand(0.6, 1.2), q % 3 ? COLS[q % COLS.length] : "#ffffff", q % 2 ? 3 : 2, 120);
          h.wait(0.35).then(function () { if (alive && dressed < 3) dad.frame = 2; });
          if (dressed < 3) { h.wait(0.95).then(dress); return; }
          state.deco = true; save(state);
          if (box) { burst(box.pos.x, box.pos.y - 16 * SD, ["#ffd54a", "#ffffff", "#c99a62"], 12); box.destroy(); box = null; }
          h.wait(0.6).then(function () {
            if (!alive) return;
            dad.frame = 0; famBusy.dad = false;
            wonder(DECO.done, function () { decorating = false; famBusy.mom = false; if (then) then(); });
          });
        }
      }
      /** Wonder Maman : la cape, le poing levé, une pluie d'étoiles d'or. */
      function wonder(words, done) {
        var hx = momL + 18 * SF, hy = FB - 40 * SF;
        mom.frame = 4; sfx("star"); sfx("heart"); laitaHop = 0.8; celebrate = 1.2;
        say(words, momL + 14 * SF, FB - 52 * SF, "#ffe08a", 2.4);
        for (var q = 0; q < 24; q++) { var a = q / 24 * 6.283; spark(hx, hy, Math.cos(a) * 90 * u, Math.sin(a) * 90 * u, 0.9, q % 3 ? "#ffd54a" : "#ffffff", q % 2 ? 3 : 2, 20); }
        h.wait(2).then(function () { if (alive) { mom.frame = 0; done(); } });
      }
      /** Maman, tour à tour : dirige tout le monde avec sa cuillère en bois, devient Wonder Maman, goûte la crêpe (« miam »). */
      function momReact() {
        if (famBusy.mom || decorating) return;
        if (dressed < 3) { decorate(); return; }
        famBusy.mom = true;
        var v = famN.mom++ % 3, mx = momL + 14 * SF, my = FB - 48 * SF;
        function done() { mom.frame = 0; famBusy.mom = false; }
        if (v === 0) { // la cheffe d'orchestre : tout le monde saute en rythme
          var n = 0;
          (function beat() {
            if (!alive) return;
            mom.frame = n % 2 ? 0 : 1; n++; sfx(n % 2 ? "bit" : "checkpoint");
            spark(momL + 22 * SF, FB - 44 * SF, k.rand(-10, 25), k.rand(-50, -30), 0.8, COLS[n % COLS.length], 3, 30);
            if (n === 2) { celebrate = 1.2; laitaHop = 0.8; }
            h.wait(0.3).then(function () { if (!alive) return; if (n < 6) beat(); else { say("EN RYTHME !", mx, my, "#9ae7ff"); mom.frame = 0; h.wait(0.5).then(function () { if (alive) done(); }); } });
          })();
        } else if (v === 1) {
          wonder(DECO.hero, done);
        } else { // la crêpe
          mom.frame = 3; sfx("bit");
          h.wait(0.5).then(function () { if (!alive) return; sfx("heart"); say("MIAM !", momL + 10 * SF, FB - 44 * SF, "#ffb3d9"); burst(momL + 10 * SF, FB - 38 * SF, ["#ff7eb6", "#ffb3d9", "#ffffff"], 10); });
          h.wait(1.6).then(function () { if (alive) done(); });
        }
      }

      // ----- les trois cadeaux -----
      var GS = 1.25 * SD, iconY = GBASE - 58 * GS;
      var gifts = HEROES.map(function (hero, n) {
        var gx = Math.round(VW * (0.215 + n * 0.125));
        var glow = add([k.sprite("glow"), k.pos(gx, GBASE - 11 * SG), k.anchor("center"), k.scale(SG * 1.5), k.color(rgb(hero.color)), k.opacity(state.opened[hero.id] ? 0 : 0.35), k.z(2.9)]);
        var obj = add([k.sprite("gift-" + hero.id, { frame: state.opened[hero.id] ? 1 : 0 }), k.pos(gx, GBASE), k.anchor("bot"), k.scale(GS), k.z(3)]);
        label(hero.name, fsz(9), hero.color, gx, GBASE + 3 * SG + fsz(9) * 0.6, 4);
        var g = { hero: hero, id: hero.id, x: gx, obj: obj, glow: glow, icon: null, baseY: GBASE };
        if (state.opened[hero.id]) g.icon = makeIcon(g);
        return g;
      });
      function makeIcon(g) {
        return add([k.sprite(g.hero.icon), k.pos(g.x, iconY), k.anchor("center"), k.scale(SG), k.z(3.5)]);
      }

      // sur le mur, entre la fenêtre et Papa : les vieux skis et leur couronne ; au sol, la réserve de bûches (s'il y a la place)
      var wallL = winX + 92 * SD, giftR = VW * 0.465 + 21 * GS, SKS = [1, 0.75].filter(function (s) { return famX - wallL > 112 * SD * s; })[0];
      if (SKS) deco("skis", Math.round((wallL + famX) / 2), Math.round(Math.min(signB + 6, FLOOR - 80 * SD * SKS)), "top", SD * SKS, -6);
      if (famX - giftR > 34 * SD) deco("logs", Math.round((giftR + famX) / 2), FLOOR + Math.round((VH - FLOOR) * 0.2), "bot", SD, 0.9);

      // ----- OctoCat et Laita -----
      var shadowO = add([k.sprite("glow"), k.pos(0, BASE), k.anchor("center"), k.scale(0.75, 0.2), k.color(rgb("#1a0f08")), k.opacity(0.55), k.z(8.9)]);
      var shadowL = add([k.sprite("glow"), k.pos(0, BASE), k.anchor("center"), k.scale(0.5, 0.15), k.color(rgb("#1a0f08")), k.opacity(0.5), k.z(8.8)]);
      var octo = add([k.sprite("octo", { anim: "idle" }), k.pos(Math.round(VW * 0.53), BASE), k.anchor("bot"), k.scale(SO), k.z(9)]);
      var laita = add([k.sprite("laita", { anim: "sit" }), k.pos(Math.round(VW * 0.53) + 56, BASE), k.anchor("bot"), k.scale(Math.max(2, SO - 1)), k.z(8.9)]);
      var oAnim = "idle", lAnim = "sit", faceR = false, SPEED = 95 * Math.max(1, u), minX = Math.round(VW * 0.06), maxX = Math.round(VW * 0.94);
      var celebrate = 0, laitaHop = 0;
      function playO(a) { if (oAnim !== a) { oAnim = a; octo.play(a); } }
      function playL(a) { if (lAnim !== a) { lAnim = a; laita.play(a); } }

      // ----- textes fixes -----
      /** Un texte sur sa plaque sombre : lisible sur n'importe quel décor. */
      function label(str, size, color, cx, cy, z) {
        var o = add([k.text(str, { size: size, font: "monospace" }), k.pos(cx, cy), k.anchor("center"), k.color(rgb(color)), k.z(z)]);
        o.plate = add([k.rect(o.width + Math.min(size, 10), Math.round(size * 1.6), { radius: 2 }), k.pos(cx, cy), k.anchor("center"), k.color(rgb("#150c22")), k.opacity(PLATE), k.z(z - 0.1)]);
        return o;
      }
      function show(o, v) { o.opacity = v; o.plate.opacity = PLATE * v; } // la plaque suit le texte
      function place(o, px, py) { o.pos.x = o.plate.pos.x = px; o.pos.y = o.plate.pos.y = py; }
      function setText(o, str) { o.text = str; o.plate.width = o.width + Math.min(o.textSize, 10); }
      // ----- l'enseigne : « LA GRANGE », plaque d'acier et lettres d'or, guirlande de sapin, bonnet du Père Noël ; les ampoules se poursuivent autour (clique dessus !) -----
      var signTop = sY - 44.5 * SGN; // haut du sprite : 20 pixels de chaînes et de bonnet au-dessus de la plaque (SIGN, sprites-grange.js)
      var signGlow = add([k.sprite("glow"), k.pos(sX, sY), k.anchor("center"), k.scale(pw / 64 * 1.3, ph / 64 * 2), k.color(rgb("#ffe6ad")), k.opacity(0.12), k.z(-4.2)]);
      add([k.sprite("grange-sign"), k.pos(sX, Math.round(signTop)), k.anchor("top"), k.scale(SGN), k.z(29)]);
      var signS = Math.max(3, Math.round(2.8 * SGN)), signLights = (G.signBulbs || []).map(function (p, n) {
        return { o: add([k.rect(signS, signS), k.pos(sX + (p[0] + 0.5 - 115.5) * SGN, Math.round(signTop) + (p[1] + 0.5) * SGN), k.anchor("center"), k.color(COLR[n % COLR.length]), k.opacity(1), k.z(29.1)]), n: n };
      });
      var signShine = add([k.rect(Math.max(6, Math.round(8 * SGN)), Math.round(ph - 16 * SGN)), k.pos(sX - pw / 2, sY), k.anchor("center"), k.color(rgb("#ffffff")), k.opacity(0), k.z(29.5)]);
      function signHit(p) { return Math.abs(p.x - sX) < pw / 2 && Math.abs(p.y - sY) < ph / 2; }
      function signAct() { // un coup sur l'enseigne : la guirlande s'emballe
        signFlare = 1; sfx("star"); sfx("magic"); laitaHop = 0.8;
        for (var q = 0; q < 30; q++) { var top = q % 2; spark(sX + k.rand(-pw / 2, pw / 2), sY + (top ? -ph / 2 : ph / 2), k.rand(-50, 50), top ? -k.rand(40, 110) * Math.max(1, u * 0.8) : k.rand(-10, 30), k.rand(0.7, 1.4), q % 4 ? COLS[q % COLS.length] : "#ffffff", q % 3 ? 3 : 2, 90); }
      }
      var hint = label(touch ? "TOUCHE L'ECRAN POUR MARCHER ET PRENDRE TON CADEAU" : tv ? "FLECHES : MARCHER   OK : AGIR   HAUT : ENSEIGNE   BAS : SORTIR" : "FLECHES : MARCHER   ESPACE : PRENDRE TON CADEAU", fsz(8), "#ffe9b0", Math.round(VW / 2), VH - fsz(8), 30);
      var ACTS = touch ? { gift: "TOUCHE LE CADEAU", mom: "TOUCHE MAMAN", dad: "TOUCHE PAPA", tree: "TOUCHE LE SAPIN", cat: "TOUCHE LE CHAT" } : { gift: "OUVRIR", mom: "PARLER A MAMAN", dad: "PARLER A PAPA", tree: "REGARDER LE SAPIN", cat: "CARESSER LE CHAT" };
      function actText(kind) { return touch ? ACTS[kind] : (tv ? "OK : " : "ESPACE : ") + ACTS[kind]; }
      var prompt = label(actText("gift"), fsz(8), "#ffffff", 0, 0, 30);
      var mark = label("!", fsz(20), "#ffe08a", momL + 20 * SF, FB - 54 * SF, 30.2), nagT = 3; // au-dessus de Maman, tant que le sapin est nu
      show(prompt, 0); show(mark, 0); // le « ! » n'apparaît que si le sapin attend (sinon il restait affiché quand on revenait, sapin déjà décoré)

      // ----- particules (étincelles, confettis, neige) -----
      var parts = [], snowT = 0, confT = 0;
      function spark(px, py, vx, vy, life, col, size, grav, z) {
        if (parts.length > 170) return;
        parts.push({ o: add([k.rect(size, size), k.pos(px, py), k.anchor("center"), k.color(rgb(col)), k.opacity(1), k.z(z || 20)]), vx: vx, vy: vy, life: life, t: 0, g: grav || 0 });
      }
      function burst(px, py, cols, n) {
        for (var j = 0; j < n; j++) { var a = k.rand(0, 6.283), sp = k.rand(30, 120) * Math.max(1, u * 0.8); spark(px, py, Math.cos(a) * sp, Math.sin(a) * sp - 30, k.rand(0.6, 1.2), cols[j % cols.length], j % 3 ? 3 : 2, 160); }
      }

      // ----- cartes (le petit mot de tonton) -----
      var card = null;
      function showCard(spec, onClose) {
        if (card) return;
        var pw = Math.min(VW - 16, Math.round(330 * Math.max(0.8, fit))), inner = pw - 28, pad = 12, rows = [], total = pad;
        function row(o, hgt, gap) { rows.push({ o: o, y: total, h: hgt }); total += hgt + gap; }
        var ic = null;
        if (spec.icon) { ic = add([k.sprite(spec.icon), k.pos(VW / 2, 0), k.anchor("top"), k.scale(3), k.z(32)]); row(ic, Math.max(24, ic.height * 3), 6); }
        var title = add([k.text(spec.title, { size: fsz(14), font: "monospace", align: "center", width: inner }), k.pos(VW / 2, 0), k.anchor("top"), k.color(rgb(spec.color || "#ffe08a")), k.z(32)]);
        row(title, title.height, 8);
        var body = add([k.text(spec.text, { size: fsz(9), font: "monospace", align: "center", width: inner, lineSpacing: 3 }), k.pos(VW / 2, 0), k.anchor("top"), k.color(rgb("#ffffff")), k.z(32)]);
        row(body, body.height, 8);
        if (spec.power) { var pw2 = add([k.text(spec.power, { size: fsz(11), font: "monospace", align: "center", width: inner }), k.pos(VW / 2, 0), k.anchor("top"), k.color(rgb("#7ae7ff")), k.z(32)]); row(pw2, pw2.height, 8); }
        if (spec.sign) { var sg = add([k.text(spec.sign, { size: fsz(10), font: "monospace", align: "center", width: inner }), k.pos(VW / 2, 0), k.anchor("top"), k.color(rgb("#ffe08a")), k.z(32)]); row(sg, sg.height, 8); }
        var foot = add([k.text(tv ? "[ OK ]" : touch ? "[ TOUCHE L'ECRAN ]" : "[ CLIC / ESPACE ]", { size: fsz(7), font: "monospace" }), k.pos(VW / 2, 0), k.anchor("top"), k.color(rgb("#9fb0c3")), k.opacity(0.9), k.z(32)]);
        row(foot, foot.height, 0);
        total += pad;
        var y0 = Math.max(6, Math.round((VH - total) / 2 - VH * 0.03));
        rows.forEach(function (r) { r.o.pos.y = y0 + r.y; });
        var panel = add([k.rect(pw, total, { radius: 4 }), k.pos(VW / 2, y0 + total / 2), k.anchor("center"), k.color(rgb("#150c33")), k.opacity(0.95), k.outline(3, rgb(spec.color || "#ffe08a")), k.z(31)]);
        var shade = add([k.rect(VW + 40, VH + 40), k.pos(-20, -20), k.color(rgb("#000000")), k.opacity(0.35), k.z(30.5)]);
        card = { objs: rows.map(function (r) { return r.o; }).concat([panel, shade]), title: title, blink: !!spec.blink, onClose: onClose, born: Date.now() };
      }
      function closeCard() {
        if (!card || Date.now() - card.born < 350) return; // garde de temps réel (pas d'images) : un appareil lent ne bloque pas la carte
        var c = card; card = null;
        c.objs.forEach(function (o) { if (o.exists()) o.destroy(); });
        sfx("checkpoint");
        if (c.onClose) c.onClose();
      }

      // ----- ouvrir un cadeau, allumer le sapin -----
      var pending = null, promptKind = "gift";
      function openGift(g) {
        if (card) return;
        var first = !state.opened[g.id];
        if (first) { state.opened[g.id] = true; save(state); }
        g.obj.frame = 1; g.glow.opacity = 0;
        if (!g.icon) g.icon = makeIcon(g);
        burst(g.x, g.baseY - 20 * SG, [g.hero.color, "#ffffff", "#ffe08a"], first ? 30 : 12);
        sfx(first ? "star" : "bit"); if (first) sfx("magic");
        celebrate = 0.9; playO("success");
        h.tween(0.35, function (e) { g.obj.pos.y = g.baseY - Math.sin(e * Math.PI) * 8 * SG; });
        showCard({ icon: g.hero.icon, title: "POUR " + g.hero.name, color: g.hero.color, text: g.hero.text, power: "+ POUVOIR : " + g.hero.power, sign: GIFT_SIGN }, function () {
          if (first && allOpened(state)) h.wait(0.5).then(finaleSoon);
        });
      }
      /** Les trois cadeaux sont ouverts : si le sapin est encore nu, Maman le fait décorer d'abord. */
      function finaleSoon() {
        if (!alive) return;
        if (card || decorating || (dressed < 3 && famBusy.mom)) h.wait(0.3).then(finaleSoon);
        else if (dressed < 3) decorate(startFinale);
        else startFinale();
      }
      function startFinale() {
        finaleOn = true; litT = 0;
        burst(treeX, starY, ["#ffd54a", "#ffffff", "#ff7eb6", "#58d6ff", "#7ee787"], 40);
        sfx("magic"); laitaHop = 1; celebrate = 2.2; playO("success");
        h.wait(0.9).then(function () { if (alive) sfx("bark"); });
        h.wait(2.4).then(function () { if (alive) showLetter(); });
      }
      /** La lettre du Père Noël, puis le mot de tonton. */
      function showLetter() {
        showCard({ title: LETTER.title, color: "#ff8a8a", text: LETTER.text, sign: LETTER.sign }, function () { sfx("heart"); showFinaleCard(); });
      }
      function showFinaleCard() {
        showCard({ title: FINALE.title, color: "#ffe08a", text: FINALE.text, sign: FINALE.sign, blink: true }, function () { sfx("bark"); laitaHop = 1; });
      }
      function nearOf(g) { return Math.abs(octo.pos.x - g.x) <= 10 * SO + 8 * SG + 20; }
      function standX(g) { var off = 10 * SO + 8 * SG; return clamp(octo.pos.x < g.x ? g.x - off : g.x + off, minX, maxX); }
      var target = null;
      function walkToGift(g) {
        if (nearOf(g)) { target = null; pending = null; openGift(g); return; }
        target = standX(g); pending = g;
      }
      function treeAct() {
        if (dressed < 3) { if (!decorating) { sfx("bit"); say(DECO.ask, treeX, TBASE - TH * 0.6 * TS, "#ffe08a", 2); nagT = 2; } return; }
        if (allOpened(state)) { showLetter(); return; }
        sfx("bit"); setText(hint, TREE_WAIT); show(hint, 1); hintLife = 4;
      }
      var treeNear = function () { return Math.abs(octo.pos.x - treeX) <= treeR + 10 * SO + 10; };
      function walkToTree() {
        if (treeNear()) { target = null; pending = null; treeAct(); return; }
        target = clamp(treeX - (treeR + 10 * SO + 4), minX, maxX); pending = "tree";
      }

      // ----- entrées : flèches (réglages du joueur), clavier, souris et doigt -----
      var input = kit && kit.createInput ? kit.createInput(false) : null;
      function menuOpen() { return !!(kit && kit.menuOpen && kit.menuOpen()); }
      /** Ce qui est à portée d'OctoCat, le plus proche d'abord : un cadeau, sinon Papa, Maman ou le sapin, sinon un chat. */
      function nearest() {
        var ox = octo.pos.x, best = null;
        function d(px) { return Math.abs(ox - px); }
        gifts.forEach(function (g) { if (nearOf(g) && (!best || d(g.x) < d(best.g.x))) best = { kind: "gift", g: g }; });
        if (best) return best;
        if (treeNear() && (!famNear() || d(treeX) < d(famX + 28 * SF))) return { kind: "tree" };
        if (famNear()) return { kind: ox < momL + 4 * SF ? "dad" : "mom" };
        var c = d(cats[0].x) <= d(cats[1].x) ? cats[0] : cats[1];
        return d(c.x) < 22 * SD + 6 ? { kind: "cat", c: c } : null;
      }
      function act() {
        if (menuOpen()) return;
        if (card) { closeCard(); return; }
        var n = nearest();
        if (!n) return;
        if (n.kind === "gift") openGift(n.g); else if (n.kind === "tree") treeAct(); else if (n.kind === "cat") catAct(n.c); else famAct(n.kind);
      }
      k.onKeyPress("up", function () { if (!card && !menuOpen()) signAct(); }); // flèche du haut : l'enseigne ; du bas : le bouton RETOUR (télécommande, clavier)
      k.onKeyPress("down", function () { if (!card && !menuOpen()) { document.documentElement.classList.add("octo-keys"); backBtn.focus(); } });
      k.onKeyPress("space", act);
      k.onKeyPress("enter", act);
      var canvas = k.canvas;
      function toLocal(e) { var r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * VW / r.width, y: (e.clientY - r.top) * VH / r.height }; }
      function hit(p) {
        for (var q = 0; q < gifts.length; q++) { var g = gifts[q]; if (Math.abs(p.x - g.x) < 21 * GS + 3 && p.y > GBASE - 50 * GS && p.y < GBASE + 14 * SG) return g; }
        var ty = (p.y - (TBASE - TH * TS)) / (TH * TS); // 0 à l'étoile, 1 au pied : la zone suit le cône
        var onTree = ty > -0.03 && ty < 1.05 && Math.abs(p.x - treeX) < (12 + 38 * Math.min(1, ty)) * TS;
        return catAt(p) || famHit(p) || (onTree ? "tree" : null) || (signHit(p) ? "sign" : null);
      }
      function onDown(e) {
        if (menuOpen() || (e.pointerType === "mouse" && e.button !== 0)) return;
        if (card) { closeCard(); return; }
        var p = toLocal(e), t = hit(p);
        if (t === "tree") walkToTree();
        else if (t === "sign") signAct();
        else if (t === "dad" || t === "mom") famAct(t);
        else if (t && t.kind) catAct(t);
        else if (t) walkToGift(t);
        else { target = clamp(p.x, minX, maxX); pending = null; }
      }
      var cursorOn = false;
      function onMove(e) {
        if (e.pointerType !== "mouse") return;
        var now = !card && !!hit(toLocal(e));
        if (now !== cursorOn) { cursorOn = now; canvas.style.cursor = now ? "pointer" : ""; }
      }
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);

      // bouton « retour » (même place que le sélecteur de niveaux de l'accueil)
      var back = document.createElement("div"); back.className = "octo-picker octo-picker--top"; // en haut à gauche : en bas, il cachait Laita
      var backBtn = document.createElement("button"); backBtn.type = "button"; backBtn.className = "octo-picker__toggle"; backBtn.textContent = "◀ RETOUR";
      backBtn.setAttribute("aria-label", "Retourner à l'accueil");
      backBtn.addEventListener("click", function () { backBtn.blur(); sfx("checkpoint"); ctx.go("hub"); });
      back.appendChild(backBtn); ctx.host.appendChild(back);

      var hintLife = 14;
      k.onUpdate(function () {
        var dt = Math.min(k.dt(), 0.05);
        time += dt;
        // marche : flèches ou cible touchée / cliquée
        var inp = input ? input.get() : {};
        var dir = 0;
        if (!card) {
          dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
          if (dir) { target = null; pending = null; }
          else if (target !== null) {
            var d = target - octo.pos.x;
            if (Math.abs(d) <= SPEED * dt + 1) {
              octo.pos.x = target; target = null;
              var pg = pending; pending = null;
              if (pg === "tree") treeAct(); else if (pg) openGift(pg);
            } else dir = d > 0 ? 1 : -1;
          }
        }
        if (dir) { faceR = dir > 0; octo.pos.x = clamp(octo.pos.x + dir * SPEED * dt, minX, maxX); }
        octo.flipX = !faceR;
        if (celebrate > 0) { celebrate -= dt; if (celebrate <= 0) playO(dir ? "run" : "idle"); else playO("success"); }
        else playO(dir ? "run" : "idle");
        // Laita suit, assise quand elle est arrivée
        var goal = clamp(octo.pos.x + (faceR ? -1 : 1) * 56, Math.round(VW * 0.02), maxX), dl = goal - laita.pos.x;
        if (Math.abs(dl) > 5) { laita.pos.x += Math.sign(dl) * Math.min(Math.abs(dl), SPEED * 1.25 * dt); laita.flipX = dl < 0; playL("run"); }
        else { playL("sit"); laita.flipX = !faceR ? true : false; }
        if (laitaHop > 0) { laitaHop -= dt * 1.2; laita.pos.y = BASE - Math.abs(Math.sin(laitaHop * 9)) * 16 * u * (laitaHop > 0 ? 1 : 0); if (laitaHop <= 0) laita.pos.y = BASE; }
        shadowO.pos.x = octo.pos.x; shadowL.pos.x = laita.pos.x;
        // invite « ouvrir » près d'un cadeau
        var n0 = card ? null : nearest();
        if (n0 && !(decorating && n0.kind !== "gift")) {
          if (promptKind !== n0.kind) { promptKind = n0.kind; setText(prompt, actText(promptKind)); }
           place(prompt, octo.pos.x, BASE - 24 * SO - 8); show(prompt, 0.7 + 0.3 * Math.sin(time * 6)); }
        else show(prompt, 0);
        // décor vivant
        flame.frame = Math.floor(time * 9) % 4;
        candle.opacity = 0.34 + 0.05 * Math.sin(time * 13) + 0.05 * Math.sin(time * 7.3);
        sleighT += dt; if (sleighT > 17) sleighT = 0; // un passage toutes les 17 secondes
        var sp = sleighT / 5; sleigh.opacity = sp > 0 && sp < 1 ? Math.min(1, Math.sin(sp * Math.PI) * 2.6) : 0;
        if (sleigh.opacity) { sleigh.pos.x = vx + (10 + 40 * sp) * SD; sleigh.pos.y = vy + (24 - 12 * sp + Math.sin(time * 3) * 0.8) * SD; }
        fireGlow.opacity = 0.17 + 0.07 * Math.sin(time * 9);
        bulbs.forEach(function (b) { b.o.opacity = 0.45 + 0.55 * Math.abs(Math.sin(time * b.sp + b.p)); });
        cats.forEach(function (c) { // le roux remue la queue, le gris respire ; un clic les fait sursauter
          c.o.frame = Math.floor(time * c.rate) % 2;
          if (c.hop > 0) { c.hop -= dt * 2.2; c.o.pos.y = c.hop > 0 ? catBase - Math.sin(c.hop * Math.PI) * 7 * SG : catBase; }
        });
        signFlare = Math.max(0, signFlare - dt * 0.4);
        var step0 = Math.floor(chaseT), step; chaseT += dt * (3.5 + 14 * Math.min(1, signFlare * 2)); step = Math.floor(chaseT);
        if (step !== step0) signLights.forEach(function (l) { // les ampoules se poursuivent : une sur trois à fond ; emballée, chacune change aussi de couleur
          l.o.opacity = (((l.n - step) % 3) + 3) % 3 === 0 ? 1 : 0.4;
          if (signFlare > 0) l.o.color = COLR[(l.n + step) % COLR.length];
        });
        signGlow.opacity = 0.11 + 0.02 * Math.sin(time * 2) + 0.2 * signFlare;
        var shineP = (time % 4.5) / 1.4; signShine.opacity = shineP < 1 ? 0.16 * Math.sin(shineP * Math.PI) : 0; signShine.pos.x = sX - pw / 2 + pw * Math.min(1, shineP);
        gifts.forEach(function (g) {
          if (!state.opened[g.id]) g.glow.opacity = 0.22 + 0.16 * Math.sin(time * 3 + g.x);
          if (g.icon) g.icon.pos.y = iconY + Math.sin(time * 2.4 + g.x) * 3;
        });
        if (finaleOn && lit < treeLights.length) { litT += dt; if (litT > 0.08) { litT = 0; lightUp(treeLights[lit]); if (lit % 3 === 0) sfx("bit"); lit++; } }
        treeLights.forEach(function (l) {
          var on = l.y >= FROM[dressed], tw = on ? Math.abs(Math.sin(time * l.sp + l.p)) : 0; l.o.opacity = on ? 0.6 + 0.4 * tw : 0;
          if (l.halo) l.halo.opacity = on ? (l.n < lit ? 0.45 : 0.3) + 0.45 * tw : 0;
        });
        var full = treeLights.length ? lit / treeLights.length : 0;
        treeGlow.opacity = 0.05 + 0.19 * dressed / 3 + 0.04 * Math.sin(time * 1.7) + 0.16 * full;
        starGlow.opacity = dressed === 3 ? 0.45 + 0.15 * Math.sin(time * 2.6) + 0.25 * full : 0;
        rays.forEach(function (o, n) { o.angle = n * 45 + time * 14; o.opacity = full * (0.4 + 0.2 * Math.sin(time * 3 + n * 1.6)); });
        if (dressed < 3 && !decorating) { // Maman réclame son sapin
          place(mark, momL + 20 * SF, FB - 54 * SF - Math.abs(Math.sin(time * 3.4)) * 8 * u); show(mark, card || nagT > 6.2 ? 0 : 1);
          if (!card && !famBusy.mom) { nagT -= dt; if (nagT <= 0) { nagT = 9; say(DECO.bare, momL + 14 * SF, FB - 52 * SF, "#ffe08a", 2.8); } }
        } else if (mark.opacity) show(mark, 0);
        if (hintLife > 0) { hintLife -= dt; if (hintLife < 1.5) show(hint, Math.max(0, hintLife / 1.5)); }
        // neige à la fenêtre ; confettis quand le sapin est allumé
        snowT -= dt;
        if (snowT <= 0) { snowT = 0.14; spark(vx + k.rand(6, 54) * SD, vy + 2, k.rand(-5, 5), k.rand(14, 24) * SD, 2.6, "#ffffff", Math.max(1, SD), 0, -6.75); }
        if (finaleOn && lit >= treeLights.length) { confT -= dt; if (confT <= 0) { confT = 0.22; spark(k.rand(0, VW), -4, k.rand(-12, 12), k.rand(30, 55) * u, 5, COLS[Math.floor(k.rand(0, COLS.length))], 3, 0); } }
        parts = parts.filter(function (p) {
          p.t += dt;
          if (p.t >= p.life || p.o.pos.y > VH + 6) { p.o.destroy(); return false; }
          p.o.pos.x += p.vx * dt; p.o.pos.y += p.vy * dt; p.vy += p.g * dt;
          p.o.opacity = Math.min(1, (p.life - p.t) * 2);
          return true;
        });
        // carte ouverte : le titre du mot final change de couleur
        if (card) {
          if (card.blink && card.title.exists()) card.title.color = rgb(kit && kit.rainbowHex ? kit.rainbowHex(time * 0.6, 0.6) : (Math.floor(time * 3) % 2 ? "#ffe08a" : "#fff4c2"));
        }
      });

      /** Positions (en pixels de la page) des cadeaux et du sapin : sert aux tests de navigateur (dev/grange-check.mjs). */
      window.OctoGrange.points = function () {
        var r = canvas.getBoundingClientRect(), f = r.width / VW;
        function P(px, py) { return { x: r.left + px * f, y: r.top + py * f }; }
        return { gifts: gifts.map(function (g) { var p = P(g.x, GBASE - 10 * SG); p.id = g.id; p.open = !!state.opened[g.id]; return p; }), tree: P(treeX, TBASE - TH * 0.4 * TS), sign: P(sX, sY), dressed: dressed, decorating: decorating, mark: mark.opacity > 0, octo: P(octo.pos.x, BASE - 30), card: !!card, lit: lit, lights: treeLights.length, dad: P(famX + 22 * SF, FB - 25 * SF), mom: P(momL + 10 * SF, FB - 20 * SF), cat: P(cats[0].x, catBase - 6 * SG), frames: { dad: dad.frame, mom: mom.frame, hop: cats[0].hop } };
      };
      sfx("checkpoint");
      return {
        reset: function () {},
        destroy: function () {
          alive = false; window.OctoGrange.points = null;
          canvas.removeEventListener("pointerdown", onDown); canvas.removeEventListener("pointermove", onMove); canvas.style.cursor = "";
          if (input) input.destroy();
          back.remove();
        }
      };
    }
  });
})();
