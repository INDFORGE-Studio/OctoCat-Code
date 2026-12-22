/* OctoCat-Code — Télé et télécommande : tout ce qui se clique doit aussi se choisir avec des flèches et OK (toutes marques, et aussi le clavier d'un ordinateur).
 *   - OctoTV : vrai sur le navigateur d'une télé (ou avec ?tv=1 dans l'adresse, si une télé n'est pas reconnue) ;
 *   - accueil, menu ⚙, aide « ? » et fenêtres : une flèche passe au bouton le plus proche dans cette direction, entouré d'or (html.octo-keys) ; OK / Entrée l'active ;
 *   - touche Retour de la télécommande : ferme le menu ouvert, sinon ramène à l'accueil (jamais hors du jeu en pleine partie).
 * Les télécommandes à pointeur (LG, certaines Samsung) se comportent comme une souris : rien de spécial. Chargé avant ⚙ et « ? », qui gardent le clavier pour eux. */
(function () {
  "use strict";
  var ua = navigator.userAgent || "", root = document.documentElement;
  var asked = /[?&]tv=1\b/.test(window.location.search);
  try { // ?tv=1 vaut pour toute la visite : l'adresse le perd en route (accueil, « Recommencer le jeu à zéro » qui recharge la page)
    if (asked) window.sessionStorage.setItem("octocat-code:tv", "1"); else asked = window.sessionStorage.getItem("octocat-code:tv") === "1";
  } catch { /* stockage absent : ?tv=1 ne vaut que jusqu'au prochain rechargement */ }
  window.OctoTV = asked ||
    /Web0S|webOS|NetCast|SMART-TV|Smart-?TV|SmartHub|HbbTV|BRAVIA|Google ?TV|Android ?TV|AFT[A-Z0-9]{1,6}\b|CrKey|VIDAA|Hisense|Viera|Philips ?TV|TitanOS|Roku/i.test(ua) || (/Tizen/i.test(ua) && !/Mobile/i.test(ua));
  if (window.OctoTV) root.classList.add("octo-tv");

  var DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function scene() { return root.getAttribute("data-octo-scene"); }
  function shown(n) { return !n.disabled && n.getClientRects().length > 0 && window.getComputedStyle(n).visibility !== "hidden"; }
  function menus() { var S = window.OctoSettings, L = window.OctoLuciole; return { set: !!(S && S.isOpen()), help: !!(L && L.isOpen()) }; }

  /** Où les flèches choisissent un bouton : le menu ou la fenêtre du dessus, tout l'accueil, et les boutons du bord de La Grange une fois qu'on y est. */
  function zone() {
    var m = menus(), dialog;
    if (m.set) return document.querySelector(".octo-set.is-open");
    if (m.help) return document.querySelector(".octo-luciole");
    if (scene() !== "hub" && scene() !== "grange" && !window.OctoTV) return null; // en jeu, les flèches sont au joueur ; dans un texte à lire, elles le font défiler
    dialog = document.querySelector(".octo-dialog.is-open"); if (dialog) return dialog;
    if (scene() === "hub") return document.querySelector(".octo-hero");
    var a = document.activeElement;
    return scene() === "grange" && a && a.tagName === "BUTTON" ? document.querySelector(".octo-hero") : null;
  }
  function nearest(from, list, d) {
    var a = from.getBoundingClientRect(), best = null, score = Infinity;
    list.forEach(function (n) {
      if (n === from) return;
      var b = n.getBoundingClientRect(), dx = (b.left + b.right - a.left - a.right) / 2, dy = (b.top + b.bottom - a.top - a.bottom) / 2, along = dx * d[0] + dy * d[1];
      if (along < 4) return;
      // de travers : la distance qui reste entre les deux boutons, zéro s'ils se font face
      var side = d[0] ? Math.max(0, b.top - a.bottom, a.top - b.bottom) + Math.abs(dy) * 0.3 : Math.max(0, b.left - a.right, a.left - b.right) + Math.abs(dx) * 0.3, s = along + side * (d[0] ? 4 : 2.5); // gauche, droite : rester sur la ligne d'abord (du ✕ de ⚙ aux onglets, pas à une touche plus bas)
      if (s < score) { score = s; best = n; }
    });
    return best;
  }
  function focus(n) {
    root.classList.add("octo-keys");
    try { n.focus({ preventScroll: true }); } catch { n.focus(); }
    if (n.scrollIntoView && n.closest && n.closest(".octo-set, .octo-luciole, .octo-dialog, .octo-picker__panel, .octo-skin__panel")) n.scrollIntoView({ block: "nearest" });
  }
  function toGame() { var c = document.querySelector("canvas.octo-canvas"); if (c) c.focus(); return c; }
  function stop(e) { e.preventDefault(); e.stopPropagation(); }

  window.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    var S = window.OctoSettings;
    if (S && S.isCapturing && S.isCapturing()) return; // ⚙ attend une touche à lier
    var a = document.activeElement, tag = a && a.tagName, d = DIRS[e.code], m;
    if (e.code === "TVBack") {
      m = menus();
      if (m.set) S.close(); else if (m.help) window.OctoLuciole.close(false); else if (scene() !== "hub") document.dispatchEvent(new CustomEvent("octo:home")); else return;
      stop(e); return;
    }
    if (tag === "TEXTAREA" || tag === "SELECT" || (tag === "INPUT" && (a.type !== "range" && a.type !== "checkbox" && a.type !== "button" || (a.type === "range" && d && d[0])))) return;
    var z = d ? zone() : null;
    if (z) {
      var list = Array.prototype.filter.call(z.querySelectorAll("button, a[href], input, select, textarea"), shown), inside = a && a !== z && z.contains(a) && list.indexOf(a) >= 0;
      var next = inside ? nearest(a, list, d) : z.querySelector(".is-open button:not([disabled])") || z.querySelector(".octo-grange-btn") || list[0];
      if (inside && scene() === "grange" && !z.classList.contains("is-open") && z.classList.contains("octo-hero") && (d[1] || !next)) { stop(e); toGame(); return; } // haut, bas : on retourne jouer
      if (next) focus(next);
      stop(e);
      return;
    }
    // Un bouton vient de rendre la main (« blur ») : le clavier n'est plus à personne et le jeu n'entendrait pas cette touche.
    if ((!a || a === document.body) && !root.classList.contains("octo-puzzle") && !document.querySelector(".octo-dialog.is-open")) {
      m = menus(); if (m.set || m.help) return;
      var c = toGame();
      if (c && !e.repeat) c.dispatchEvent(new KeyboardEvent("keydown", { key: e.key, code: e.code })); // sans « bubbles » : le reste de la page a déjà la vraie touche
    }
  }, true);
  ["pointerdown", "mousedown"].forEach(function (ev) { window.addEventListener(ev, function () { root.classList.remove("octo-keys"); }, true); });

  // Télé : la touche Retour de certaines marques n'arrive pas à la page, elle fait « page précédente » : on y met l'accueil (voir goTo, engine.js).
  if (window.OctoTV) window.addEventListener("popstate", function () { if (scene() !== "hub") document.dispatchEvent(new CustomEvent("octo:home")); });
})();
