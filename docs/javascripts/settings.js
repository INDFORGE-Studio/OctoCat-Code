/* OctoCat-Code — Réglages du joueur (localStorage, aucun serveur).
 *
 *   OctoSettings.get(nom) / set(nom, valeur)   options : sfx, shake, hints, quiet, pad, relax, skipAlways
 *   OctoSettings.lookup(code)                  action liée à une touche (« KeyX », « Space ») ou un bouton de souris (« Mouse0 »)
 *   OctoSettings.keys(action) / bind / unbind  touches personnalisées (jusqu'à 4 par action, clavier ou souris)
 *   OctoSettings.open(parent?, onglet?) / close() / toggle()   menu ⚙ (Échap) ; isOpen() met la partie en pause
 *   OctoSettings.mountButton(conteneur)        ajoute le bouton ⚙ à la boîte son
 *
 * Les codes sont les codes PHYSIQUES du clavier (KeyW = la touche Z d'un AZERTY) : ils valent pour toutes les dispositions.
 * Toute la logique (touches, sauvegarde) est pure et testée sous Node ; l'interface n'existe que dans un navigateur.
 */
(function () {
  "use strict";

  var KEY = "octocat-code:settings:v1";

  var ACTIONS = [
    { id: "left", label: "Aller à gauche" },
    { id: "right", label: "Aller à droite" },
    { id: "jump", label: "Sauter" },
    { id: "up", label: "Haut", note: "saute en plateforme, monte dans l'arène" },
    { id: "down", label: "Bas", note: "descend dans l'arène" },
    { id: "attack", label: "Frapper" },
    { id: "throw", label: "Lancer un shuriken", note: "niveaux avec shuriken" },
    { id: "dog", label: "Appeler Laita", note: "elle fait fuir le monstre le plus proche" }
  ];

  var DEFAULT_KEYS = {
    left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"], up: ["ArrowUp", "KeyW"], down: ["ArrowDown", "KeyS"],
    jump: ["Space"], attack: ["KeyX", "KeyJ", "Mouse0"], throw: ["KeyF", "KeyC", "KeyK"], dog: ["Mouse2", "KeyV"]
  };
  var DEFAULT_OPTS = { sfx: true, shake: true, hints: true, quiet: false, pad: "auto", relax: false, skipAlways: false, hideCursor: true, fullscreen: true };
  var PAD_MODES = ["auto", "on", "off"];
  var MAX_BINDS = 4;
  var BLOCKED = /^(Escape|Tab|F\d{1,2}|MetaLeft|MetaRight|OSLeft|OSRight|ContextMenu|PrintScreen)$/;
  var VALID = /^[A-Za-z0-9]{2,24}$/;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------- état ---------- */

  var state = null, rev = null, version = 0, listeners = [], seen = {}, layout = null;

  function sanitize(raw) {
    var out = clone(DEFAULT_OPTS), used = {}, keys = {};
    if (raw && typeof raw === "object") {
      Object.keys(DEFAULT_OPTS).forEach(function (n) {
        if (typeof raw[n] === typeof DEFAULT_OPTS[n]) out[n] = raw[n];
      });
      if (PAD_MODES.indexOf(out.pad) < 0) out.pad = "auto";
    }
    // Anciennes réglages (avant Laita) : le clic droit lançait le shuriken ; il appelle maintenant Laita, le shuriken garde ses touches du clavier.
    var legacy = !!(raw && raw.keys && !Array.isArray(raw.keys.dog));
    ACTIONS.forEach(function (a) {
      var src = raw && raw.keys && Array.isArray(raw.keys[a.id]) ? raw.keys[a.id] : DEFAULT_KEYS[a.id], list = [];
      if (legacy && a.id === "throw") src = src.filter(function (c) { return c !== "Mouse2"; });
      if (a.id === "throw" && src.join() === "KeyC,KeyK") src = DEFAULT_KEYS.throw; // anciennes touches par défaut (C / K) : F, plus pratique, devient la première
      src.forEach(function (c) {
        if (typeof c === "string" && VALID.test(c) && !BLOCKED.test(c) && !used[c] && list.length < MAX_BINDS) { used[c] = 1; list.push(c); }
      });
      keys[a.id] = list;
    });
    out.keys = keys;
    return out;
  }

  function load() {
    var raw = null;
    try { raw = JSON.parse(window.localStorage.getItem(KEY)); } catch { /* valeurs par défaut */ }
    state = sanitize(raw);
  }

  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* mémoire seule */ }
  }

  function bump() {
    version++; rev = null;
    listeners.slice().forEach(function (fn) { try { fn(); } catch { /* un abonné fautif ne bloque pas les autres */ } });
  }

  function actionLabel(id) { for (var i = 0; i < ACTIONS.length; i++) if (ACTIONS[i].id === id) return ACTIONS[i].label; return id; }

  /* ---------- noms de touches ---------- */

  var MOUSE = { Mouse0: "Clic gauche", Mouse1: "Clic molette", Mouse2: "Clic droit", Mouse3: "Souris 4", Mouse4: "Souris 5" };
  var NAMES = {
    Space: "Espace", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Enter: "Entrée", NumpadEnter: "Entrée (pavé)",
    ShiftLeft: "Maj gauche", ShiftRight: "Maj droite", ControlLeft: "Ctrl gauche", ControlRight: "Ctrl droit", AltLeft: "Alt", AltRight: "Alt Gr",
    Backspace: "Retour", CapsLock: "Verr. Maj", Comma: ",", Period: ".", Slash: "/", Semicolon: ";", Quote: "'", Minus: "-", Equal: "=",
    BracketLeft: "[", BracketRight: "]", Backslash: "\\", Backquote: "`", Delete: "Suppr", Insert: "Inser", Home: "Début", End: "Fin",
    PageUp: "Page ↑", PageDown: "Page ↓"
  };
  // Sans information de disposition du clavier (certains navigateurs ne la donnent pas), les touches par défaut de WASD s'affichent pour QWERTY et AZERTY.
  var FALLBACK = { KeyW: "W / Z", KeyA: "A / Q" };

  function label(code) {
    if (MOUSE[code]) return MOUSE[code];
    if (NAMES[code]) return NAMES[code];
    if (layout && layout.get && layout.get(code)) return String(layout.get(code)).toUpperCase();
    if (seen[code]) return seen[code];
    if (FALLBACK[code]) return FALLBACK[code];
    var m = /^Key([A-Z])$/.exec(code) || /^Digit(\d)$/.exec(code);
    if (m) return m[1];
    var n = /^Numpad(\w+)$/.exec(code);
    return n ? "Pavé " + n[1] : code;
  }

  /** Version sans accents ni symboles, pour le texte dessiné dans le canvas (police par défaut de KAPLAY). */
  function ascii(code) {
    var A = { ArrowLeft: "GAUCHE", ArrowRight: "DROITE", ArrowUp: "HAUT", ArrowDown: "BAS", Space: "ESPACE", Mouse0: "CLIC GAUCHE", Mouse2: "CLIC DROIT", Mouse1: "CLIC MOLETTE" };
    if (A[code]) return A[code];
    return label(code).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\x20-\x7e]/g, "?").toUpperCase();
  }

  /* ---------- API ---------- */

  function lookup(code) {
    if (!rev) {
      rev = {};
      ACTIONS.forEach(function (a) { state.keys[a.id].forEach(function (c) { rev[c] = a.id; }); });
    }
    return rev[code] || null;
  }

  var Settings = {
    actions: ACTIONS,
    defaultKeys: DEFAULT_KEYS,
    version: function () { return version; },
    get: function (n) { return state[n]; },
    set: function (n, v) {
      if (!(n in DEFAULT_OPTS) || typeof v !== typeof DEFAULT_OPTS[n]) return false;
      if (n === "pad" && PAD_MODES.indexOf(v) < 0) return false;
      state[n] = v; save(); bump();
      return true;
    },
    keys: function (action) { return (state.keys[action] || []).slice(); },
    lookup: lookup,
    label: label,
    ascii: ascii,
    /** Texte d'aide pour une action : ses n premières touches, bouton de souris en tête (« CLIC GAUCHE/X »). */
    hintFor: function (action, n) {
      var all = state.keys[action], mouse = all.filter(function (c) { return /^Mouse/.test(c); }), keys = all.filter(function (c) { return !/^Mouse/.test(c); });
      return mouse.slice(0, 1).concat(keys).slice(0, n || 2).map(ascii).join("/") || "?";
    },
    /** Lie une touche à une action. Si elle servait à une autre action, elle lui est retirée (`moved`). */
    bind: function (action, code) {
      if (!state.keys[action]) return { ok: false, reason: "Action inconnue." };
      if (typeof code !== "string" || !VALID.test(code)) return { ok: false, reason: "Touche non reconnue." };
      if (BLOCKED.test(code)) return { ok: false, reason: "Cette touche est réservée." };
      if (state.keys[action].indexOf(code) >= 0) return { ok: true, moved: null };
      if (state.keys[action].length >= MAX_BINDS) return { ok: false, reason: "Déjà " + MAX_BINDS + " touches pour cette action : retires-en une d'abord." };
      var moved = lookup(code);
      if (moved) state.keys[moved] = state.keys[moved].filter(function (c) { return c !== code; });
      state.keys[action].push(code);
      save(); bump();
      return { ok: true, moved: moved ? actionLabel(moved) : null };
    },
    unbind: function (action, code) {
      if (!state.keys[action]) return;
      state.keys[action] = state.keys[action].filter(function (c) { return c !== code; });
      save(); bump();
    },
    resetKeys: function () { state.keys = sanitize(null).keys; save(); bump(); },
    resetAll: function () { state = sanitize(null); save(); bump(); },
    subscribe: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },
    isOpen: function () { return false; },
    open: function () {}, close: function () {}, toggle: function () {}, mountButton: function () {},
    _sanitize: sanitize
  };

  /* ---------- le navigateur garde-t-il nos données ? ---------- */

  // Les réglages et la progression vivent dans le localStorage du navigateur. Certains navigateurs les effacent à la fermeture
  // (navigation privée, option « effacer les données des sites à la fermeture » de certains navigateurs) : on le détecte quand c'est possible,
  // on demande un stockage « persistant » (bouton du menu) et on propose un code de sauvegarde qui contient TOUT.
  var storage = { ok: true, persisted: null };
  try { window.localStorage.setItem(KEY + ":probe", "1"); window.localStorage.removeItem(KEY + ":probe"); } catch { storage.ok = false; }
  var nav = typeof navigator === "object" && navigator ? navigator : {};
  if (nav.storage && nav.storage.persisted) { try { nav.storage.persisted().then(function (v) { storage.persisted = !!v; }, function () {}); } catch { /* indisponible */ } }

  Settings.storage = function () { return { ok: storage.ok, persisted: storage.persisted, canPersist: !!(nav.storage && nav.storage.persist) }; };
  Settings.requestPersist = function () {
    if (!(nav.storage && nav.storage.persist)) return Promise.resolve(false);
    return nav.storage.persist().then(function (v) { storage.persisted = !!v; return !!v; }, function () { return false; });
  };

  /** Code de sauvegarde complet : progression + réglages (touches, options) + son (volume, musique). */
  Settings.exportAll = function () {
    var P = window.OctoProgress, M = window.OctoMusic, o = { v: 2, settings: clone(state) };
    if (P && P.get) o.progress = P.get();
    if (M && M.getVolume) o.music = { muted: !!M.isMuted(), volume: M.getVolume() };
    return JSON.stringify(o);
  };
  /** Recharge un code de sauvegarde (le nouveau, ou l'ancien qui ne contenait que la progression). */
  Settings.importAll = function (text) {
    var o, P = window.OctoProgress, M = window.OctoMusic;
    try { o = JSON.parse(String(text || "").trim()); } catch { return { ok: false, error: "Ce code est illisible : copie-le en entier." }; }
    if (!o || typeof o !== "object" || Array.isArray(o)) return { ok: false, error: "Ce code n'est pas une sauvegarde." };
    if (o.v !== 2 && o.unlocked != null) return P && P.importSave ? P.importSave(text) : { ok: false, error: "Sauvegarde indisponible." }; // ancien code : progression seule
    if (o.v !== 2) return { ok: false, error: "Ce code n'est pas une sauvegarde." };
    if (o.progress && P && P.importSave) { var r = P.importSave(JSON.stringify(o.progress)); if (!r.ok) return r; }
    if (o.settings) { state = sanitize(o.settings); save(); bump(); }
    if (o.music && M) {
      if (typeof o.music.volume === "number") M.setVolume(o.music.volume);
      if (typeof o.music.muted === "boolean" && o.music.muted !== !!M.isMuted()) M.toggle();
      document.dispatchEvent(new CustomEvent("octo:audio"));
    }
    return { ok: true };
  };

  load();
  window.OctoSettings = Settings;

  if (typeof document === "undefined" || !document.createElement) return; // Node (tests) : pas d'interface

  /* ---------- disposition du clavier (pour afficher la vraie lettre) ---------- */

  window.addEventListener("keydown", function (e) {
    if (e.key && e.key.length === 1 && e.code && seen[e.code] !== e.key.toUpperCase()) { seen[e.code] = e.key.toUpperCase(); }
  }, { passive: true });
  try {
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then(function (m) { layout = m; bump(); }, function () {});
  } catch { /* indisponible */ }

  /* ---------- interface ---------- */

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function typing(e) { return e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName); }
  function music() { return window.OctoMusic || null; }

  var TABS = [["keys", "Touches"], ["sound", "Son"], ["screen", "Affichage"], ["game", "Jeu"]];
  var homeBtn = null, overlay = null, bodyEl = null, tabsEl = null, msgEl = null, closeBtn = null, openState = false, tab = "keys", capturing = null, lastFocus = null, confirmReset = false;

  function say(text, bad) { if (msgEl) { msgEl.textContent = text || ""; msgEl.classList.toggle("is-bad", !!bad); } }

  function toggleRow(name, title, desc, onChange) {
    var row = el("div", "octo-set__row"), txt = el("div", "octo-set__txt");
    txt.appendChild(el("strong", "", title)); if (desc) txt.appendChild(el("span", "octo-set__desc", desc));
    var b = el("button", "octo-set__switch"); b.type = "button"; b.setAttribute("role", "switch");
    function paint() { var on = !!Settings.get(name); b.setAttribute("aria-checked", on ? "true" : "false"); b.textContent = on ? "OUI" : "NON"; b.classList.toggle("is-on", on); }
    b.addEventListener("click", function () { Settings.set(name, !Settings.get(name)); paint(); if (onChange) onChange(); });
    paint(); row.appendChild(txt); row.appendChild(b);
    return row;
  }

  function button(text, cls, fn) {
    var b = el("button", "octo-set__btn " + (cls || ""), text); b.type = "button"; b.addEventListener("click", fn);
    return b;
  }

  /* ----- onglet Touches ----- */

  function stopCapture() {
    if (!capturing) return;
    window.removeEventListener("keydown", capturing.onKey, true);
    window.removeEventListener("mousedown", capturing.onMouse, true);
    window.removeEventListener("contextmenu", capturing.onMenu, true);
    capturing = null;
  }

  function startCapture(action, addBtn) {
    stopCapture();
    function finish(code) {
      var r = Settings.bind(action, code);
      stopCapture();
      if (!r.ok) say(r.reason, true);
      else say(label(code) + " → " + actionLabel(action) + (r.moved ? " (retirée de « " + r.moved + " »)" : ""), false);
      render();
    }
    capturing = {
      onKey: function (e) {
        e.preventDefault(); e.stopPropagation();
        if (e.code === "Escape") { stopCapture(); say(""); render(); return; }
        if (e.repeat) return;
        if (BLOCKED.test(e.code)) { say("Cette touche est réservée.", true); return; }
        finish(e.code);
      },
      onMouse: function (e) {
        if (e.target.closest && e.target.closest("[data-cancel]")) return;
        e.preventDefault(); e.stopPropagation();
        finish("Mouse" + e.button);
      },
      onMenu: function (e) { e.preventDefault(); }
    };
    window.addEventListener("keydown", capturing.onKey, true);
    window.addEventListener("mousedown", capturing.onMouse, true);
    window.addEventListener("contextmenu", capturing.onMenu, true);
    addBtn.textContent = "Appuie sur une touche ou un bouton de souris…";
    addBtn.classList.add("is-wait");
    addBtn.setAttribute("data-cancel", "1");
    say("Échap pour annuler.");
  }

  function renderKeys() {
    bodyEl.appendChild(el("p", "octo-set__lead", "Clique sur « + » puis appuie sur la touche (ou le bouton de souris) de ton choix. Jusqu'à " + MAX_BINDS + " par action ; une touche déjà utilisée est reprise à l'autre action."));
    ACTIONS.forEach(function (a) {
      var row = el("div", "octo-set__row octo-set__row--keys"), txt = el("div", "octo-set__txt");
      txt.appendChild(el("strong", "", a.label));
      if (a.note) txt.appendChild(el("span", "octo-set__desc", a.note));
      var chips = el("div", "octo-set__chips");
      Settings.keys(a.id).forEach(function (c) {
        var chip = el("span", "octo-set__chip"); chip.appendChild(el("span", "", label(c)));
        var x = el("button", "octo-set__chipx", "×"); x.type = "button"; x.setAttribute("aria-label", "Retirer " + label(c));
        x.addEventListener("click", function () { Settings.unbind(a.id, c); say(label(c) + " retirée de « " + a.label + " »."); render(); });
        chip.appendChild(x); chips.appendChild(chip);
      });
      if (!Settings.keys(a.id).length) chips.appendChild(el("span", "octo-set__none", "aucune touche"));
      if (Settings.keys(a.id).length < MAX_BINDS) {
        var add = el("button", "octo-set__add", "+"); add.type = "button"; add.setAttribute("aria-label", "Ajouter une touche : " + a.label);
        add.addEventListener("click", function () { startCapture(a.id, add); });
        chips.appendChild(add);
      }
      row.appendChild(txt); row.appendChild(chips); bodyEl.appendChild(row);
    });
    var foot = el("div", "octo-set__actions");
    foot.appendChild(button("Touches par défaut", "", function () { Settings.resetKeys(); say("Touches remises par défaut."); render(); }));
    bodyEl.appendChild(foot);
    bodyEl.appendChild(el("p", "octo-set__lead octo-set__lead--small", "Fixe : Échap ouvre / ferme ce menu. Sur tactile, les boutons à l'écran restent disponibles."));
  }

  /* ----- onglet Son ----- */

  function renderSound() {
    var m = music();
    var row = el("div", "octo-set__row"), txt = el("div", "octo-set__txt");
    txt.appendChild(el("strong", "", "Musique")); txt.appendChild(el("span", "octo-set__desc", "Synthétisée dans ton navigateur, sans fichier audio."));
    var sw = el("button", "octo-set__switch"); sw.type = "button"; sw.setAttribute("role", "switch");
    function paint() { var on = m && !m.isMuted(); sw.setAttribute("aria-checked", on ? "true" : "false"); sw.textContent = on ? "OUI" : "NON"; sw.classList.toggle("is-on", !!on); }
    sw.addEventListener("click", function () {
      if (!m) return;
      if (!m.isMuted() && !m.isRunning()) m.unlock(); else m.toggle();
      paint(); document.dispatchEvent(new CustomEvent("octo:audio"));
    });
    paint(); row.appendChild(txt); row.appendChild(sw); bodyEl.appendChild(row);

    var vrow = el("div", "octo-set__row"), vt = el("div", "octo-set__txt");
    vt.appendChild(el("strong", "", "Volume")); var out = el("span", "octo-set__desc", "");
    vt.appendChild(out);
    var range = el("input", "octo-set__range"); range.type = "range"; range.min = "0"; range.max = "100"; range.step = "5";
    range.setAttribute("aria-label", "Volume");
    range.value = String(Math.round((m ? m.getVolume() : 0.7) * 100)); out.textContent = range.value + " %";
    range.addEventListener("input", function () {
      out.textContent = range.value + " %";
      if (!m) return;
      m.setVolume(range.value / 100);
      if (m.isMuted() && range.value > 0) m.toggle(); else if (!m.isRunning() && !m.isMuted()) m.unlock();
      paint(); document.dispatchEvent(new CustomEvent("octo:audio"));
    });
    vrow.appendChild(vt); vrow.appendChild(range); bodyEl.appendChild(vrow);

    bodyEl.appendChild(toggleRow("sfx", "Effets sonores", "Sauts, coups, pièces… (la musique reste réglée à part)."));
    var test = el("div", "octo-set__actions");
    test.appendChild(button("Écouter un effet", "", function () { if (m) { m.unlock(); m.sfx("bit"); } }));
    bodyEl.appendChild(test);
  }

  /* ----- onglet Affichage ----- */

  function renderScreen() {
    bodyEl.appendChild(toggleRow("shake", "Secousses de l'écran", "Désactive-les si elles te gênent."));
    bodyEl.appendChild(toggleRow("hints", "Aide des touches à l'écran", "Rappel des commandes au début de chaque trajet."));

    var row = el("div", "octo-set__row"), txt = el("div", "octo-set__txt");
    txt.appendChild(el("strong", "", "Boutons tactiles")); txt.appendChild(el("span", "octo-set__desc", "Automatique : visibles sur téléphone et tablette."));
    var seg = el("div", "octo-set__seg"); seg.setAttribute("role", "group");
    [["auto", "Auto"], ["on", "Toujours"], ["off", "Jamais"]].forEach(function (o) {
      var b = el("button", "octo-set__segbtn", o[1]); b.type = "button";
      b.classList.toggle("is-on", Settings.get("pad") === o[0]);
      b.addEventListener("click", function () { Settings.set("pad", o[0]); render(); });
      seg.appendChild(b);
    });
    row.appendChild(txt); row.appendChild(seg); bodyEl.appendChild(row);

    var ua = navigator.userAgent || "", ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), installed = (window.matchMedia && window.matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches) || navigator.standalone;
    if (ios && !installed) { // iPhone : pas de plein écran de page ; iPad : Safari le coupe en pleine partie (voir engine.js). Le jeu installé sur l'écran d'accueil le remplace
      var irow = el("div", "octo-set__row"), it = el("div", "octo-set__txt");
      it.appendChild(el("strong", "", "Plein écran"));
      it.appendChild(el("span", "octo-set__desc", "Sur iPhone et iPad : touche le bouton Partager de ton navigateur, puis « Sur l'écran d'accueil ». Le jeu s'ouvrira alors en plein écran."));
      irow.appendChild(it); bodyEl.appendChild(irow);
    }
    if (document.fullscreenEnabled && !ios) {
      var frow = el("div", "octo-set__row"), ft = el("div", "octo-set__txt");
      ft.appendChild(el("strong", "", "Plein écran")); ft.appendChild(el("span", "octo-set__desc", "Automatique au premier clic ou toucher. « Quitter » est retenu pour la prochaine fois."));
      var isFull = !!document.fullscreenElement, fb = button(isFull ? "Quitter" : "Activer", "", function () {
        Settings.set("fullscreen", !isFull);
        var p = isFull ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: "hide" });
        if (p && p.then) p.then(null, function () { say("Le plein écran n'est pas disponible ici.", true); });
      });
      frow.appendChild(ft); frow.appendChild(fb); bodyEl.appendChild(frow);
      bodyEl.appendChild(toggleRow("hideCursor", "Cacher la souris en plein écran", "Clic molette : la montrer ou la cacher quand tu veux."));
    }
  }

  /* ----- onglet Jeu ----- */

  function reloadFresh() {
    try { window.history.replaceState(null, "", window.location.pathname); } catch { /* ignoré */ }
    window.location.reload();
  }

  function renderGame() {
    bodyEl.appendChild(toggleRow("quiet", "Annonces réduites à l'essentiel", "Plus de « POINT DE CONTROLE », « + VIE », « SALLE SECRETE »… : seuls restent les K.O., les chutes, les recommencements et la victoire."));
    bodyEl.appendChild(toggleRow("relax", "Mode détente", "Les ennemis et les pics ne te font plus de dégâts : tu te concentres sur le code."));
    bodyEl.appendChild(toggleRow("skipAlways", "« Passer le trajet » toujours visible", "Sinon il apparaît après quelques échecs."));

    var P = window.OctoProgress;
    // état de la mémoire du navigateur
    var mem = el("div", "octo-set__block"), stg = Settings.storage();
    mem.appendChild(el("strong", "", "Ma mémoire"));
    if (!stg.ok) {
      mem.appendChild(el("span", "octo-set__desc octo-set__desc--warn", "⚠️ Ce navigateur ne peut pas garder tes réglages ni ta progression (navigation privée ?). Ils seront perdus quand tu fermeras la page. Utilise le code de sauvegarde ci-dessous pour les retrouver."));
    } else {
      if (stg.persisted) {
        mem.appendChild(el("span", "octo-set__desc", "🔒 Ta progression est notée dans ce navigateur, et il la protège : il ne l'effacera pas tout seul. Un fichier de sauvegarde reste une bonne idée."));
      } else {
        mem.appendChild(el("span", "octo-set__desc octo-set__desc--warn", "⚠️ Ta progression est notée dans ce navigateur, mais rien ne garantit qu'il la gardera : s'il est réglé pour effacer les données des sites quand tu le fermes (ou en navigation privée), tout disparaît. Pour ne rien perdre, enregistre un fichier de sauvegarde ci-dessous."));
        mem.appendChild(el("span", "octo-set__desc", "Pour que le navigateur la garde : dans ses réglages de confidentialité, cherche « cookies et données de sites » puis décoche l'effacement à la fermeture, ou ajoute ce site en exception. Tu peux aussi lui demander :"));
      }
      if (!stg.persisted && stg.canPersist) {
        var pa = el("div", "octo-set__actions");
        pa.appendChild(button("🔒 Demander au navigateur de les garder", "", function () {
          Settings.requestPersist().then(function (v) { say(v ? "Le navigateur va les garder." : "Le navigateur n'a pas accepté (essaie de les garder avec le code de sauvegarde)."  , !v); render(); });
        }));
        mem.appendChild(pa);
      }
    }
    bodyEl.appendChild(mem);

    if (P && P.exportSave) {
      var save = el("div", "octo-set__block");
      save.appendChild(el("strong", "", "Code de sauvegarde"));
      save.appendChild(el("span", "octo-set__desc", "Contient tout : niveaux, touches, son et réglages. Copie-le pour tout retrouver (sur un autre appareil, ou si ton navigateur oublie tout), puis colle-le ici et clique sur « Charger ce code »."));
      var ta = el("textarea", "octo-set__ta"); ta.rows = 3; ta.spellcheck = false; ta.value = Settings.exportAll();
      ta.setAttribute("aria-label", "Code de sauvegarde");
      ta.addEventListener("focus", function () { ta.select(); });
      var acts = el("div", "octo-set__actions");
      acts.appendChild(button("Copier", "", function () {
        ta.select();
        var done = function () { say("Code copié."); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, function () { document.execCommand && document.execCommand("copy"); done(); });
        else { try { document.execCommand("copy"); } catch { /* ignoré */ } done(); }
      }));
      acts.appendChild(button("Charger ce code", "", function () {
        var r = Settings.importAll(ta.value);
        if (r.ok) { say("Sauvegarde chargée : tout est retrouvé !"); render(); } else say(r.error, true);
      }));
      // Un fichier sur le disque survit à tout (même si le navigateur efface les données des sites à la fermeture).
      acts.appendChild(button("💾 Enregistrer un fichier", "", function () {
        try {
          var blob = new Blob([Settings.exportAll()], { type: "text/plain" }), a = document.createElement("a");
          a.href = URL.createObjectURL(blob); a.download = "octocat-code-sauvegarde.txt";
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
          say("Fichier enregistré (cherche « octocat-code-sauvegarde.txt » dans tes téléchargements).");
        } catch { say("Impossible d'enregistrer un fichier ici : copie le code à la place.", true); }
      }));
      var pick = document.createElement("input"); pick.type = "file"; pick.accept = ".txt,text/plain"; pick.hidden = true;
      pick.addEventListener("change", function () {
        var f = pick.files && pick.files[0]; if (!f) return;
        var rd = new FileReader();
        rd.onload = function () {
          var r = Settings.importAll(String(rd.result || ""));
          if (r.ok) { say("Sauvegarde chargée : tout est retrouvé !"); render(); } else say(r.error, true);
        };
        rd.onerror = function () { say("Je n'arrive pas à lire ce fichier.", true); };
        rd.readAsText(f); pick.value = "";
      });
      acts.appendChild(button("📂 Charger un fichier", "", function () { pick.click(); }));
      acts.appendChild(pick);
      save.appendChild(ta); save.appendChild(acts); bodyEl.appendChild(save);
    }

    var danger = el("div", "octo-set__block octo-set__block--danger");
    danger.appendChild(el("strong", "", "Réinitialiser"));
    var a2 = el("div", "octo-set__actions");
    a2.appendChild(button("Réglages par défaut", "", function () { Settings.resetAll(); say("Réglages remis par défaut."); render(); }));
    if (!confirmReset) {
      a2.appendChild(button("Recommencer le jeu à zéro…", "octo-set__btn--danger", function () { confirmReset = true; render(); }));
    } else {
      a2.appendChild(button("Oui, tout effacer", "octo-set__btn--danger", function () {
        if (P) P.reset();
        if (window.OctoGrange) window.OctoGrange.reset();
        confirmReset = false;
        reloadFresh();
      }));
      a2.appendChild(button("Annuler", "", function () { confirmReset = false; render(); }));
      danger.appendChild(el("span", "octo-set__desc octo-set__desc--warn", "Ça efface tes niveaux terminés et tes succès, et ça referme les cadeaux de La Grange (pas tes réglages). Le jeu reprend au niveau 1."));
    }
    danger.appendChild(a2); bodyEl.appendChild(danger);
  }

  function render() {
    if (!overlay) return;
    stopCapture();
    bodyEl.textContent = "";
    Array.prototype.forEach.call(tabsEl.children, function (b) {
      var on = b.getAttribute("data-tab") === tab;
      b.classList.toggle("is-on", on); b.setAttribute("aria-selected", on ? "true" : "false");
    });
    if (tab === "keys") renderKeys(); else if (tab === "sound") renderSound(); else if (tab === "screen") renderScreen(); else renderGame();
  }

  function build() {
    overlay = el("div", "octo-set");
    overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "true"); overlay.setAttribute("aria-label", "Réglages");
    var card = el("div", "octo-set__card");
    var head = el("div", "octo-set__head");
    head.appendChild(el("h2", "octo-set__title", "RÉGLAGES"));
    closeBtn = el("button", "octo-set__x", "✕"); closeBtn.type = "button"; closeBtn.setAttribute("aria-label", "Fermer les réglages");
    closeBtn.addEventListener("click", function () { Settings.close(); });
    head.appendChild(closeBtn);
    tabsEl = el("div", "octo-set__tabs"); tabsEl.setAttribute("role", "tablist");
    TABS.forEach(function (t) {
      var b = el("button", "octo-set__tab", t[1]); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("data-tab", t[0]);
      b.addEventListener("click", function () { tab = t[0]; say(""); confirmReset = false; render(); });
      tabsEl.appendChild(b);
    });
    msgEl = el("div", "octo-set__msg"); msgEl.setAttribute("aria-live", "polite");
    bodyEl = el("div", "octo-set__body");
    var foot = el("div", "octo-set__foot"), footBtns = el("div", "octo-set__footbtns");
    foot.appendChild(el("span", "", "Échap : ouvrir / fermer · la partie est en pause"));
    homeBtn = button("⌂ Retour à l'accueil", "", function () { Settings.close(); document.dispatchEvent(new CustomEvent("octo:home")); });
    footBtns.appendChild(homeBtn);
    footBtns.appendChild(button("Fermer", "octo-set__btn--ok", function () { Settings.close(); }));
    foot.appendChild(footBtns);
    card.appendChild(head); card.appendChild(tabsEl); card.appendChild(msgEl); card.appendChild(bodyEl); card.appendChild(foot);
    overlay.appendChild(card);
    overlay.addEventListener("pointerdown", function (e) { if (e.target === overlay && !capturing) Settings.close(); });
  }

  Settings.isOpen = function () { return openState; };
  Settings.isCapturing = function () { return !!capturing; }; // attend une touche à lier : tv.js la lui laisse
  Settings.open = function (parent, startTab) {
    if (openState) return;
    if (TABS.some(function (t) { return t[0] === startTab; })) tab = startTab; // onglet demandé (l'aide LUCIOLE mène droit au bon endroit)
    if (!overlay) build();
    var host = parent || (overlay.parentNode && overlay.parentNode !== document.body ? overlay.parentNode : null) || document.querySelector(".octo-fs") || document.body;
    host.appendChild(overlay);
    lastFocus = document.activeElement;
    openState = true; confirmReset = false; say("");
    homeBtn.style.display = document.documentElement.getAttribute("data-octo-scene") === "hub" ? "none" : ""; // déjà à l'accueil : pas de bouton
    document.documentElement.classList.add("octo-menu-open"); // la souris reste visible dans le menu
    overlay.classList.add("is-open");
    render();
    try { closeBtn.focus({ preventScroll: true }); } catch { /* ignoré */ }
    document.dispatchEvent(new CustomEvent("octo:settings", { detail: { open: true } }));
  };
  Settings.close = function () {
    if (!openState) return;
    stopCapture();
    openState = false;
    document.documentElement.classList.remove("octo-menu-open");
    overlay.classList.remove("is-open");
    if (lastFocus && lastFocus.blur) lastFocus.blur();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    document.dispatchEvent(new CustomEvent("octo:settings", { detail: { open: false } }));
  };
  Settings.toggle = function () { if (openState) Settings.close(); else Settings.open(); };

  Settings.mountButton = function (container) {
    var gear = el("button", "octo-mute octo-gear", "⚙");
    gear.type = "button"; gear.setAttribute("aria-label", "Réglages (Échap)"); gear.title = "Réglages (Échap)";
    gear.addEventListener("click", function () { if (openState) Settings.close(); else Settings.open(container.parentNode); gear.blur(); });
    if (!storage.ok) { gear.classList.add("octo-gear--warn"); gear.title = "Réglages — ⚠ ce navigateur ne garde pas tes réglages"; }
    container.appendChild(gear);
    if (overlay && overlay.parentNode !== container.parentNode && !openState) container.parentNode.appendChild(overlay);
    return gear;
  };

  window.addEventListener("keydown", function (e) {
    if (e.code !== "Escape" || capturing || e.repeat) return;
    if (typing(e) && !openState) return; // dans l'éditeur de code, Échap ne dérange pas la frappe
    e.preventDefault();
    Settings.toggle();
  });
  window.addEventListener("blur", stopCapture);
  document.addEventListener("fullscreenchange", function () { if (openState && !capturing) render(); }); // « Activer » / « Quitter »
})();
