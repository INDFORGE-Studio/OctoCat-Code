/* OctoCat-Code — Vieux téléphones et tablettes : ajoute ce qui leur manque, ne fait rien sur un navigateur récent. Chargé en premier (avant KAPLAY).
 *   - iPhone / iPad avant iOS 13 : pas d'événements « pointer », or tout le jeu au doigt s'en sert (accueil, boutons, La Grange, torches) → fabriqués à partir des « touch » ;
 *   - avant iOS 13.4 : pas de ResizeObserver, que KAPLAY crée au démarrage ;
 *   - télés : touches de la télécommande sans nom (`code`, `key`), seulement un numéro → le nom que tout le jeu attend ; vieux moteurs sans flat, flatMap ni finally. */
(function () {
  "use strict";
  // Numéros : flèches et OK pareils partout ; Retour : 10009 Samsung, 461 LG et HbbTV.
  var KEYS = { 13: ["Enter", "Enter"], 27: ["Escape", "Escape"], 32: ["Space", " "], 37: ["ArrowLeft", "ArrowLeft"], 38: ["ArrowUp", "ArrowUp"], 39: ["ArrowRight", "ArrowRight"], 40: ["ArrowDown", "ArrowDown"], 461: ["TVBack", "GoBack"], 10009: ["TVBack", "GoBack"] };
  function named(e) {
    var n = KEYS[e.keyCode];
    if (!n) return;
    if (e.code !== n[0] && (!e.code || e.code === "Unidentified" || n[0] === "TVBack")) Object.defineProperty(e, "code", { value: n[0] });
    if (e.key !== n[1] && (!e.key || e.key === "Unidentified" || /^(Left|Up|Right|Down|OK|Select|Spacebar|Esc)$/.test(e.key) || n[0] === "TVBack")) Object.defineProperty(e, "key", { value: n[1] });
  }
  window.addEventListener("keydown", named, true); window.addEventListener("keyup", named, true); // en premier : tout le jeu lit ensuite les bons noms
  function add(proto, name, value) { if (!proto[name]) Object.defineProperty(proto, name, { value: value, configurable: true, writable: true }); }
  add(Array.prototype, "flat", function (depth) {
    var max = depth === undefined ? 1 : depth, out = [];
    this.forEach(function (v) { if (Array.isArray(v) && max > 0) out.push.apply(out, v.flat(max - 1)); else out.push(v); });
    return out;
  });
  add(Array.prototype, "flatMap", function (fn, self) { return this.map(fn, self).flat(); });
  add(Promise.prototype, "finally", function (fn) { return this.then(function (v) { return Promise.resolve(fn()).then(function () { return v; }); }, function (e) { return Promise.resolve(fn()).then(function () { throw e; }); }); });
  if (!window.ResizeObserver) {
    window.ResizeObserver = function (callback) {
      var watched = [];
      window.addEventListener("resize", function () {
        callback(watched.map(function (el) { return { target: el, contentRect: el.getBoundingClientRect() }; }));
      });
      this.observe = function (el) { if (watched.indexOf(el) < 0) watched.push(el); };
      this.unobserve = function (el) { watched = watched.filter(function (w) { return w !== el; }); };
      this.disconnect = function () { watched = []; };
    };
  }
  if (window.PointerEvent || !("ontouchstart" in window)) return;
  if (!Element.prototype.setPointerCapture) Element.prototype.setPointerCapture = function () {}; // un « touch » reste toujours sur l'élément touché au départ
  var NAMES = { touchstart: "pointerdown", touchmove: "pointermove", touchend: "pointerup", touchcancel: "pointercancel" };
  Object.keys(NAMES).forEach(function (type) {
    document.addEventListener(type, function (e) {
      Array.prototype.forEach.call(e.changedTouches, function (t) {
        var p = new CustomEvent(NAMES[type], { bubbles: true, cancelable: true });
        p.pointerType = "touch"; p.pointerId = t.identifier; p.button = 0;
        p.clientX = t.clientX; p.clientY = t.clientY;
        t.target.dispatchEvent(p);
        if (p.defaultPrevented && e.cancelable) e.preventDefault();
      });
    }, { capture: true, passive: false });
  });
})();
