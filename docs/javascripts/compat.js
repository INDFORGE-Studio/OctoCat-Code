/* OctoCat-Code — Vieux téléphones et tablettes : ajoute ce qui leur manque, ne fait rien sur un navigateur récent. Chargé en premier (avant KAPLAY).
 *   - iPhone / iPad avant iOS 13 : pas d'événements « pointer », or tout le jeu au doigt s'en sert (accueil, boutons, La Grange, torches) → fabriqués à partir des « touch » ;
 *   - avant iOS 13.4 : pas de ResizeObserver, que KAPLAY crée au démarrage. */
(function () {
  "use strict";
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
