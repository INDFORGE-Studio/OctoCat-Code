/* OctoCat-Code — Le décor de « La Grange », vu de l'intérieur : murs en vieilles planches, pierres du poêle, poutre à ferrures, guirlande de sapin,
 * fenêtre à rideaux sur le village enneigé, traîneau du Père Noël, poêle et flammes, chaussettes, bûches, parquet, tapis, skis, carton de décorations, cadeaux, chats.
 * Tout est dessiné deux fois plus fin que les autres sprites du jeu, comme le sapin, Papa et Maman. Pixel art procédural, dessiné pour le projet.
 */
(function () {
  "use strict";

  var S = window.OctoSprites, Buf = S.Buf, OUT = "#120a20";

  /** Un « hasard » toujours le même pour un point donné, de 0 à 1. */
  function hash(x, y) { var h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function mix(a, b, t) {
    function h(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
    var p = h(a), q = h(b);
    return "#" + [0, 1, 2].map(function (j) { var v = Math.round(p[j] + (q[j] - p[j]) * t); return (v < 16 ? "0" : "") + v.toString(16); }).join("");
  }
  /** La couleur d'une rampe (du sombre au clair) pour une lumière `l` de 0 à 1. */
  function ramp(cols, l) { return cols[Math.max(0, Math.min(cols.length - 1, Math.floor(l * cols.length)))]; }
  /** Une boule brillante : dégradé, reflet. cols = [clair, moyen, sombre]. */
  function ball(b, x, y, r, cols) {
    b.ellipse(x, y, r, r, function (nx, ny) { var s = nx * 0.6 + ny * 0.8; return s < -0.35 ? cols[0] : s < 0.45 ? cols[1] : cols[2]; });
    b.set(x - r * 0.45, y - r * 0.5, "#ffffff");
  }
  var RED = ["#ff8a8a", "#e3303c", "#8f1420"], BLUE = ["#a5d0ff", "#3f86ea", "#1c4696"], GOLD = ["#fff6c4", "#f7bd32", "#a86a10"], PINK = ["#ffd0ea", "#f060ae", "#9c2a6c"];
  var PINE = ["#0b2f1d", "#13472b", "#1f6a40", "#2f8a54", "#56b277"];
  /** Une touffe d'aiguilles de sapin. */
  function tuft(b, x, y, n, len, seed) {
    for (var i = 0; i < n; i++) {
      var a = hash(seed + i * 7, i) * 6.283, l = len * (0.5 + hash(i, seed) * 0.6), c = PINE[Math.min(4, Math.floor(i / n * 3.4 + hash(seed, i * 3) * 1.6))];
      b.line(Math.round(x), Math.round(y), Math.round(x + Math.cos(a) * l), Math.round(y + Math.sin(a) * l), c);
    }
  }
  /** Un gros nœud de satin rouge. */
  function bow(b, x, y, s) {
    b.poly([[x, y], [x - 4 * s, y + 9 * s], [x - 1.4 * s, y + 7.4 * s], [x, y + 3 * s]], "#a81a2c"); b.poly([[x, y], [x + 4 * s, y + 9 * s], [x + 1.4 * s, y + 7.4 * s], [x, y + 3 * s]], "#8a1424");
    b.poly([[x, y], [x - 7 * s, y - 4 * s], [x - 7.4 * s, y + 3 * s]], "#e3303c"); b.poly([[x, y], [x + 7 * s, y - 4 * s], [x + 7.4 * s, y + 3 * s]], "#c4202e");
    b.poly([[x - 2 * s, y], [x - 5.4 * s, y - 1.8 * s], [x - 5.6 * s, y + 1.2 * s]], "#7c0f1c"); b.poly([[x + 2 * s, y], [x + 5.4 * s, y - 1.8 * s], [x + 5.6 * s, y + 1.2 * s]], "#7c0f1c");
    b.line(x - 6 * s, y - 3 * s, x - 2 * s, y - s, "#ff9aa4"); b.ellipse(x, y, 1.8 * s, 1.8 * s, "#ff5a68"); b.set(x - 0.6 * s, y - 0.8 * s, "#ffc4ca");
  }

  /** Le mur (96×128, se répète en largeur, posé du plafond au sol) : planches veinées, nœuds, clous, plus sombre vers le plafond, plinthe en bas. */
  function wallBuf() {
    var b = new Buf(96, 128), W = ["#21120a", "#2e1a0e", "#3c2413", "#4a2e1a", "#593a22", "#69472b", "#7a5535", "#8c6540"], x, y, p;
    var KNOTS = [[7, 40], [40, 88], [55, 62], [87, 30], [71, 104]];
    for (y = 0; y < 128; y++) for (x = 0; x < 96; x++) {
      p = Math.floor(x / 16);
      var u = x % 16, up = y / 128, light = up < 0.62 ? 0.24 + 0.4 * up / 0.62 : 0.64 - 0.16 * (up - 0.62) / 0.38; // la lumière du poêle et du sapin éclaire le milieu
      var wob = 1.6 * Math.sin(y * 0.055 + p * 2.1) + 0.7 * Math.sin(y * 0.17 + p), k, d = 9;
      for (k = 0; k < KNOTS.length; k++) { var dx = x - KNOTS[k][0], dy = (y - KNOTS[k][1]) * 0.55, r = Math.sqrt(dx * dx + dy * dy); if (r < d && Math.floor(KNOTS[k][0] / 16) === p) d = r; }
      var g = d < 6 ? Math.sin(d * 2.1) : Math.sin((u + wob) * 1.55 + p * 1.7);
      var l = light + (hash(p, 9) - 0.5) * 0.15 + g * 0.055 + (hash(x, Math.floor(y / 5)) - 0.5) * 0.07;
      if (d < 1.6) l -= 0.25;
      if (u === 0) l += 0.1; if (u === 1) l += 0.05; if (u === 14) l -= 0.1;
      b.set(x, y, u === 15 ? "#170c06" : ramp(W, l));
    }
    [[0, 71], [1, 24], [2, 112], [3, 46], [4, 83], [5, 17]].forEach(function (j) { // les bouts de planches et leurs clous
      b.rect(j[0] * 16, j[1], 15, 1, "#170c06"); b.rect(j[0] * 16, j[1] + 1, 15, 1, "#8c6540");
      [3, 11].forEach(function (nx) { [-4, 4].forEach(function (ny) { b.set(j[0] * 16 + nx, j[1] + ny, "#120904"); b.set(j[0] * 16 + nx, j[1] + ny - 1, "#9a8f86"); }); });
    });
    for (y = 119; y < 128; y++) for (x = 0; x < 96; x++) b.set(x, y, y === 119 ? "#b07a44" : y === 120 ? "#8c5c32" : y === 127 ? "#1c0f07" : ramp(["#4a2c17", "#583619", "#66401f"], hash(Math.floor(x / 7), y))); // la plinthe
    return b;
  }

  /** Le mur de pierre derrière le poêle (60×128) : moellons irréguliers, joints creux, bord droit en harpe, chaleur orange vers le bas. */
  function stoneBuf() {
    var b = new Buf(60, 128), y = 0, row = 0, x, i, j;
    var TONES = [["#3a3431", "#5a514b", "#7b7067", "#9a8d80", "#b7a998"], ["#38353a", "#55525a", "#74717a", "#928f98", "#afacb3"], ["#40342b", "#63513f", "#867055", "#a58d6d", "#c2ab88"]];
    b.rect(0, 0, 56, 128, "#1d1614");
    while (y < 128) {
      var h = 9 + Math.floor(hash(row, 3) * 6), edge = row % 2 ? 59 : 54;
      b.rect(0, y, edge + 1, h, "#1d1614");
      for (x = -Math.floor(hash(row, 5) * 9); x < edge;) {
        var w = 10 + Math.floor(hash(row * 5, x + 40) * 12); if (edge - (x + w) < 7) w = edge - x;
        var tone = TONES[Math.floor(hash(x + 31, row) * 3)], lum = 0.5 + (hash(row, x + 90) - 0.5) * 0.24;
        for (j = 0; j < h - 1; j++) for (i = 0; i < w - 1; i++) {
          var corner = (i < 2 || i > w - 4) && (j < 1 || j > h - 3) && !((i === 1 || i === w - 3) && (j > 0 && j < h - 2)); if (corner) continue;
          var l = lum + (j < 2 ? 0.2 : 0) - (j > h - 4 ? 0.2 : 0) + (i < 2 ? 0.1 : 0) - (i > w - 4 ? 0.12 : 0) + (hash(x + i + 60, y + j) - 0.5) * 0.15 - 0.2 * Math.max(0, 0.45 - (y + j) / 128);
          var c = ramp(tone, l), warm = Math.max(0, (y + j - 66) / 62) * (1 - Math.abs(x + i - 28) / 60);
          b.set(x + i, y + j, mix(c, "#ff8a3c", warm * 0.3));
        }
        x += w;
      }
      y += h; row++;
    }
    return b;
  }

  /** La grosse poutre du plafond (128×24, se répète) : taillée à la hache, fendue, avec une ferrure à gros clous. Tournée, elle sert de poteau. */
  function beamBuf() {
    var b = new Buf(128, 24), W = ["#1f1109", "#2f1b0e", "#422816", "#553620", "#6b472b", "#85603b"], x, y;
    for (y = 0; y < 24; y++) for (x = 0; x < 128; x++) {
      var chop = Math.sin(x * 0.0982 * 2 + Math.sin(y * 0.4)) * 0.07, g = Math.sin(y * 1.9 + Math.sin(x * 0.0491 * 2) * 1.6) * 0.07;
      b.set(x, y, ramp(W, 0.74 - y / 24 * 0.52 + chop + g + (hash(Math.floor(x / 4), y) - 0.5) * 0.13));
    }
    b.rect(0, 0, 128, 1, "#a87c4c"); b.rect(0, 1, 128, 1, "#8a6239"); b.rect(0, 22, 128, 2, "#120904");
    for (x = 0; x < 46; x++) b.set(62 + x, 12 + Math.round(Math.sin(x * 0.12) * 1.4), "#150b05"); // la fente
    for (x = 0; x < 20; x++) b.set(4 + x, 16 - Math.round(x * 0.06), "#150b05");
    b.rect(34, 0, 16, 24, "#17171c"); b.rect(35, 0, 14, 24, "#33343d"); b.rect(35, 0, 2, 24, "#5b5d6a"); b.rect(35, 0, 14, 1, "#8d90a0"); b.rect(47, 0, 2, 24, "#222329"); // la ferrure
    for (y = 3; y < 24; y += 3) b.set(38 + (y * 5) % 9, y, "#41434e"); // martelée
    [[39, 4], [45, 4], [39, 18], [45, 18]].forEach(function (r) { b.ellipse(r[0], r[1] + 0.5, 2.4, 2.4, "#101014"); b.ellipse(r[0], r[1], 2, 2, "#8a8d9c"); b.set(r[0] - 1, r[1] - 1, "#eef0f8"); });
    return b;
  }

  /** La guirlande de sapin en feston sous la poutre (96×36, se répète) : aiguilles, boules, nœud rouge à chaque attache. Les ampoules sont posées par la scène (SWAG_BULBS). */
  function swagY(x) { return 7 + 15 * Math.sin(Math.PI * x / 96); }
  var SWAG_BULBS = [16, 32, 48, 64, 80].map(function (x) { return [x, Math.round(swagY(x)) + 2]; });
  function swagBuf() {
    var b = new Buf(96, 36), x;
    for (x = -3; x <= 99; x += 2) tuft(b, x, swagY(x), 11, 6.4, ((x + 96) % 96) * 3 + 5);
    for (x = 0; x < 96; x++) { var tw = Math.sin(x * 0.52) * 2.6; b.set(x, swagY(x) + tw, x % 3 ? "#f7c948" : "#fff3b0"); b.set(x, swagY(x) + tw + 1, "#8a5a10"); } // le fil d'or qui s'enroule
    [[24, RED], [40, GOLD], [56, BLUE], [72, PINK]].forEach(function (o) { var y = swagY(o[0]) + 6; b.rect(o[0], y - 5, 1, 3, "#ffe08a"); b.ellipse(o[0] + 0.5, y + 0.6, 4, 4, "#0b2417"); ball(b, o[0] + 0.5, y, 3.4, o[1]); });
    bow(b, 0, 7, 1.2); bow(b, 96, 7, 1.2);
    return b.outline("#0a1610");
  }

  /** Ce qu'on voit par la fenêtre (60×68) : la nuit, la pleine lune, les montagnes, le village allumé, les sapins sous la neige. */
  function viewBuf() {
    var b = new Buf(60, 68), SKY = ["#0a1233", "#0f1b48", "#16285f", "#203874", "#304d8c", "#4866a2"], x, y, i;
    for (y = 0; y < 68; y++) for (x = 0; x < 60; x++) b.set(x, y, ramp(SKY, y / 58 + ((x + y) % 2 ? 0.045 : -0.045)));
    for (i = 0; i < 26; i++) b.set(hash(i, 1) * 60, hash(i, 2) * 34, i % 4 ? "#a9bfe8" : "#ffffff");
    b.ellipse(40, 16, 12.5, 12.5, function (nx, ny, px, py) { return (px + py) % 2 ? "#2a3f78" : null; }); // le halo
    b.ellipse(40, 16, 10, 10, function (nx, ny) { var v = nx * 0.38 + ny * 0.42; return v < -0.4 ? "#fffdf0" : v < 0 ? "#fff3c4" : v < 0.35 ? "#f4e0a0" : "#dcc27c"; });
    [[36, 13, 2.4], [44, 18, 2.8], [39, 22, 1.6], [44, 10, 1.4]].forEach(function (c) { b.ellipse(c[0], c[1], c[2], c[2] * 0.9, "#d9c07c"); b.ellipse(c[0] + 0.5, c[1] + 0.5, c[2] * 0.6, c[2] * 0.6, "#c9ae68"); });
    [[[-6, 52], [9, 27], [18, 38], [26, 30], [42, 52]], [[22, 52], [36, 36], [43, 42], [52, 31], [66, 52]]].forEach(function (m, n) { // les montagnes et leurs neiges
      b.poly(m, function (px, py) { var peak = n ? (px < 43 ? 36 + Math.abs(px - 36) * 0.5 : 31 + Math.abs(px - 52) * 0.7) : (px < 18 ? 27 + Math.abs(px - 9) * 0.7 : 30 + Math.abs(px - 26) * 0.6); return py < peak + 6 + hash(px, 4) * 4 ? (hash(px, py) < 0.25 ? "#c2d3ef" : "#e9f1ff") : (px + py) % 5 ? "#3d5590" : "#4a65a4"; });
    });
    b.ellipse(16, 62, 34, 14, "#cfdef5"); b.ellipse(48, 64, 26, 15, "#dfeafa"); b.rect(0, 60, 60, 8, "#eef5ff");
    [[8, 47, "#8a4a3a"], [21, 50, "#6f4a34"], [44, 48, "#7d5a40"]].forEach(function (h, n) { // trois maisons au chaud
      b.rect(h[0], h[1], 9, 7, h[2]); b.rect(h[0] + 7, h[1], 2, 7, mix(h[2], "#000000", 0.35)); b.poly([[h[0] - 2, h[1] + 1], [h[0] + 4.5, h[1] - 5], [h[0] + 11, h[1] + 1]], "#ffffff"); b.rect(h[0] - 1, h[1], 11, 1, "#b9cdeb");
      b.rect(h[0] + 1, h[1] + 2, 2, 2, "#ffd76a"); b.rect(h[0] + 5, h[1] + 2, 2, 2, "#ffe9a0"); b.rect(h[0] + 6, h[1] - 6, 2, 4, "#5a3a30"); b.set(h[0] + 7, h[1] - 8, "#8fa3cc"); b.set(h[0] + 8 + n % 2, h[1] - 10, "#7288b8");
    });
    b.rect(33, 43, 5, 14, "#b9a68c"); b.poly([[32, 44], [35.5, 32], [39, 44]], "#4a5f96"); b.rect(35, 46, 1, 3, "#ffd76a"); b.set(35, 31, "#ffe08a"); b.line(34, 38, 35, 34, "#ffffff"); // le clocher
    [[3, 63, 13], [29, 64, 11], [55, 65, 17], [15, 66, 9], [42, 67, 9]].forEach(function (t) {
      for (y = 0; y < t[2]; y++) { var hw = ((y % 5) + 2) * (0.5 + y / t[2] * 0.7); for (x = -Math.floor(hw); x <= hw; x++) b.set(t[0] + x, t[1] - t[2] + y, y % 5 < 2 && x < hw * 0.4 ? "#f4f9ff" : x > hw * 0.3 ? "#123524" : "#1f5538"); }
      b.rect(t[0], t[1], 1, 2, "#3a2414");
    });
    for (i = 0; i < 30; i++) b.set(hash(i, 8) * 60, 61 + hash(i, 9) * 7, "#c6d8f2");
    return b;
  }

  /** La fenêtre elle-même (92×100) : cadre et croisillons de bois, tringle, rideaux rouges à carreaux, rebord avec sa bougie. Les vitres sont vides : la vue (60×68) se pose derrière, en (16, 14). */
  function windowBuf() {
    var b = new Buf(92, 100), W = ["#4a2c17", "#6b4424", "#8c5e34", "#ad7a47"], x, y, side;
    function wood(x0, y0, w, h, vert) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) { var e = vert ? i / w : j / h; b.set(x0 + i, y0 + j, ramp(W, 0.92 - e * 0.7 + (hash(vert ? x0 + i : Math.floor((x0 + i) / 5), vert ? Math.floor((y0 + j) / 5) : y0 + j) - 0.5) * 0.25)); } }
    wood(12, 10, 68, 5); wood(12, 81, 68, 5); wood(12, 10, 5, 76, true); wood(75, 10, 5, 76, true); // le cadre
    wood(44, 14, 4, 68, true); wood(16, 46, 60, 4);
    for (x = 4; x < 88; x++) for (y = 0; y < 5; y++) b.set(x, 86 + y, y === 0 ? "#c08a54" : y === 4 ? "#3a2110" : ramp(W, 0.6 + (hash(Math.floor(x / 6), y) - 0.5) * 0.3)); // le rebord
    b.rect(10, 91, 4, 5, "#6b4424"); b.rect(78, 91, 4, 5, "#6b4424"); b.rect(10, 91, 1, 5, "#8c5e34"); b.rect(78, 91, 1, 5, "#8c5e34");
    b.rect(1, 4, 90, 3, "#2a2a32"); b.rect(1, 4, 90, 1, "#7d8090"); b.ellipse(2, 5.5, 2.6, 2.8, "#c9a24a"); b.ellipse(90, 5.5, 2.6, 2.8, "#c9a24a"); b.set(1, 4, "#fff0b0"); b.set(89, 4, "#fff0b0"); // la tringle
    for (side = 0; side < 2; side++) for (y = 6; y < 86; y++) {
      var t = y / 60, wd = y < 58 ? 24 - 15 * Math.pow(Math.min(1, t), 1.5) : 9 + (y - 58) * 0.22; // plus étroit à l'embrasse, puis il retombe
      for (x = 0; x < wd; x++) {
        var px = side ? 87 - x : 4 + x, fold = Math.sin(x / wd * 9.4 + (y < 58 ? 0 : 1)), a = Math.floor((x / wd * 24) / 4) % 2, c = Math.floor(y / 4) % 2;
        b.set(px, y, mix(a && c ? "#a5121f" : a || c ? "#dc3a45" : "#f7e6dc", "#3a0610", Math.max(0, 0.26 - fold * 0.26)));
      }
    }
    for (side = 0; side < 2; side++) { var ex = side ? 79 : 4; b.rect(ex, 56, 9, 3, "#f7bd32"); b.rect(ex, 56, 9, 1, "#fff3b0"); b.rect(ex + (side ? 1 : 7), 59, 1, 4, "#c98a1c"); } // les embrasses dorées
    for (x = 26; x < 68; x += 2) tuft(b, x, 86, 7, 3.4, x * 5); // un peu de sapin sur le rebord
    [30, 58].forEach(function (rx) { ball(b, rx, 86, 2.4, RED); });
    b.rect(42, 75, 6, 11, "#f3ead6"); b.rect(42, 75, 1, 11, "#ffffff"); b.rect(46, 75, 2, 11, "#cdbd9c"); b.rect(42, 74, 6, 2, "#fff8e4"); b.set(43, 77, "#fff8e4"); b.rect(40, 85, 10, 2, "#c9a24a"); b.rect(40, 85, 10, 1, "#fff0b0"); b.rect(44, 72, 1, 3, "#2a1c14"); // la bougie
    b.outline(OUT);
    b.ellipse(45, 69.4, 2.2, 4, "#ff9a2e"); b.ellipse(45, 70.4, 1.3, 2.6, "#fff0a0");
    return b;
  }

  /** Le traîneau du Père Noël (46×16) : quatre rennes au galop (le premier a le nez rouge), le Père Noël, la hotte qui déborde. */
  function sleighBuf() {
    var b = new Buf(46, 16);
    b.line(14, 9, 40, 5, "#c9a24a");
    [[19, 8], [25, 7], [31, 6], [37, 5]].forEach(function (r, n) {
      b.rect(r[0], r[1], 5, 2, "#a8713e"); b.rect(r[0] + 4, r[1] - 2, 2, 2, "#c08850"); b.set(r[0] + 6, r[1] - 1, n === 3 ? "#ff3a3a" : "#5a3a20"); b.set(r[0] + 3, r[1] - 4, "#e8d2a8"); b.set(r[0] + 5, r[1] - 4, "#e8d2a8"); b.set(r[0] + 4, r[1] - 3, "#e8d2a8");
      b.set(r[0] - (n % 2), r[1] + 2, "#7a4c26"); b.set(r[0] + 1, r[1] + 2 + n % 2, "#7a4c26"); b.set(r[0] + 4 + n % 2, r[1] + 2, "#7a4c26"); b.set(r[0], r[1], "#f0dcc0"); b.rect(r[0] + 3, r[1], 1, 2, "#e3303c");
    });
    b.poly([[2, 7], [4, 11], [14, 12], [16, 8], [13, 9], [5, 9]], "#d3263a"); b.line(1, 14, 15, 14, "#f7bd32"); b.set(16, 13, "#f7bd32"); b.set(4, 13, "#f7bd32"); b.set(12, 13, "#f7bd32"); b.line(2, 7, 5, 9, "#ffd76a");
    b.ellipse(5, 6, 3.6, 3.4, "#8a5a2c"); b.set(3, 3, "#5fd47a"); b.set(5, 2, "#58a6ff"); b.set(6, 3, "#f778ba"); // la hotte
    b.rect(9, 5, 4, 5, "#e3303c"); b.rect(9, 7, 4, 1, "#ffffff"); b.rect(10, 3, 3, 2, "#f0cfae"); b.rect(10, 4, 3, 2, "#ffffff"); b.poly([[9, 3], [11, 0], [13, 3]], "#e3303c"); b.set(9, 1, "#ffffff"); b.set(10, 0, "#ffffff"); b.rect(12, 6, 3, 1, "#e3303c");
    return b;
  }

  /** Le poêle à bois (80×60) : fonte noire, plaque où dorment les chats, laiton poli, grand foyer ouvert (x 24..56, y 26..54), dalle de pierre. Le tuyau et les flammes sont posés par la scène. */
  function stoveBuf() {
    var b = new Buf(80, 60), F = ["#0c0c10", "#17171d", "#23242c", "#32343f", "#474a58", "#686c7e"], x, y;
    b.poly([[6, 12], [74, 12], [73, 52], [7, 52]], function (px, py) { return ramp(F, 0.5 - (px - 6) / 68 * 0.24 - (py - 12) / 40 * 0.12 + (hash(px, py) - 0.5) * 0.12); });
    for (x = 0; x < 80; x++) for (y = 0; y < 8; y++) b.set(x, 5 + y, y === 0 ? "#a4a8ba" : y === 1 ? "#666a7a" : y === 7 ? "#08080b" : ramp(F, 0.62 - y * 0.06 + (hash(x, y) - 0.5) * 0.08)); // la plaque
    b.rect(3, 13, 74, 1, "#08080b");
    for (x = 2; x < 80; x += 4) { b.rect(x, 10, 2, 1, "#c99a3a"); b.set(x, 9, "#ffe08a"); } // la frise de laiton
    b.rect(30, 1, 20, 6, "#1b1b22"); b.rect(30, 1, 20, 1, "#7d8194"); b.rect(31, 2, 3, 5, "#474a58"); b.rect(28, 6, 24, 1, "#c99a3a"); // le collier du tuyau
    b.ellipse(40, 27, 20, 12, "#c99a3a"); b.rect(20, 27, 40, 26, "#c99a3a"); b.ellipse(40, 27, 20, 12, function (nx, ny) { return ny < -0.55 ? "#ffe9a0" : nx < 0 ? "#dcae48" : "#8f6518"; }); // l'arche de laiton
    b.rect(20, 27, 2, 26, "#ffe08a"); b.rect(58, 27, 2, 26, "#7a5412");
    b.ellipse(40, 28, 17.6, 10, "#0b0d12"); b.rect(22.4, 28, 35, 26, "#0b0d12"); b.ellipse(40, 29, 16, 8.6, "#1a0805"); b.rect(24, 29, 32, 25, "#1a0805");
    for (y = 24; y < 54; y++) for (x = 25; x < 55; x++) if (b.get(x, y) === "#1a0805" && hash(x >> 2, y >> 1) < 0.16 + (y - 24) / 90) b.set(x, y, y > 40 ? "#4a1509" : "#2b0c07"); // briques chauffées
    [[27, 50, 12], [42, 50, 12], [34, 47, 13]].forEach(function (l) { b.rect(l[0], l[1], l[2], 4, "#3a1a0c"); b.rect(l[0], l[1], l[2], 1, "#ff8a2e"); b.rect(l[0], l[1] + 2, 3, 1, "#ff5a1a"); b.set(l[0] + l[2] - 2, l[1] + 1, "#ffd76a"); }); // bûches rougeoyantes
    for (x = 25; x < 55; x++) b.set(x, 54, hash(x, 3) < 0.45 ? "#ffb03a" : hash(x, 4) < 0.6 ? "#ff5a1a" : "#6a1a0a");
    [[12, 24], [68, 24]].forEach(function (m) { // deux flocons de laiton sur les côtés
      for (var a = 0; a < 6; a++) b.line(m[0], m[1], Math.round(m[0] + Math.cos(a * 1.047) * 4.4), Math.round(m[1] + Math.sin(a * 1.047) * 4.4), a < 3 ? "#8f6518" : "#dcae48"); b.set(m[0], m[1], "#fff3b0");
    });
    [[9, 16], [70, 16], [9, 48], [70, 48], [9, 38], [70, 38]].forEach(function (r) { b.rect(r[0], r[1], 2, 2, "#7d8194"); b.set(r[0], r[1], "#d9dcea"); });
    b.rect(8, 53, 7, 4, "#17171d"); b.rect(65, 53, 7, 4, "#0c0c10"); b.rect(8, 53, 2, 4, "#474a58");
    for (x = 0; x < 80; x++) for (y = 0; y < 5; y++) b.set(x, 55 + y, (x + (y > 2 ? 7 : 0)) % 20 === 0 ? "#3c3836" : y === 0 ? "#c0b4a6" : ramp(["#5a534e", "#756b63", "#8f8478"], hash(x >> 1, y) * 0.9 - y * 0.06 + 0.15)); // la dalle
    for (x = 24; x < 57; x++) b.set(x, 55, "#ffb673");
    return b.outline(OUT);
  }
  /** Les flammes du foyer (30×26, 4 images). */
  function flameBuf(f) {
    var b = new Buf(30, 26), C = ["#c8330f", "#f0651a", "#ffa02e", "#ffd65a", "#fff6c4"], x, y;
    for (y = 0; y < 26; y++) for (x = 0; x < 30; x++) {
      var v = 1 - y / 26, best = 0; // v : 0 en bas, 1 en haut
      [[7, 0.62, 5.4], [15, 0.95, 7.2], [23, 0.7, 5.6]].forEach(function (t, n) {
        var ph = f * 1.571 + n * 2.1, h = t[1] * (0.86 + 0.14 * Math.sin(ph)), cx = t[0] + Math.sin(v * 5 + ph) * 2.6 * v, w = t[2] * Math.pow(Math.max(0, 1 - v / h), 0.75), d = Math.abs(x + 0.5 - cx);
        if (d < w) best = Math.max(best, (1 - d / w) * 0.7 + (1 - v / h) * 0.55);
      });
      if (best > 0.12) b.set(x, y, ramp(C, best));
    }
    [[6, 5], [20, 3], [12, 1], [25, 8]].forEach(function (s, n) { b.set(s[0] + (f % 2), (s[1] + 20 - f * 3 - n) % 9, "#ffd65a"); }); // étincelles
    return b;
  }

  /** La barre de fer et ses trois chaussettes (88×46) : bleue à étoiles (L), verte à rayures (E), rose à cœurs (I), bord de fausse fourrure, une surprise qui dépasse. */
  function stockingsBuf() {
    var b = new Buf(88, 46), LET = { L: ["X..", "X..", "X..", "X..", "XXX"], E: ["XXX", "X..", "XX.", "X..", "XXX"], I: ["XXX", ".X.", ".X.", ".X.", "XXX"] }, x;
    b.rect(0, 1, 88, 4, "#1b1b22"); b.rect(0, 1, 88, 1, "#8a8d9c"); b.rect(0, 2, 88, 1, "#474a58"); b.ellipse(2, 3, 2.8, 2.8, "#c99a3a"); b.ellipse(86, 3, 2.8, 2.8, "#8f6518"); b.set(1, 2, "#fff0b0");
    for (x = 8; x < 82; x += 2) tuft(b, x, 3, 6, 3.4, x * 3 + 1);
    [[8, "#2f6fd6", "#6db0ff", "#1c4696", "L"], [35, "#2a9148", "#74de8e", "#175a2c", "E"], [62, "#e0559f", "#ffa3d0", "#9c2a6c", "I"]].forEach(function (s, n) {
      var x0 = s[0], c = function (px, py) { return px < x0 + 4 ? s[2] : px > x0 + 11 && py < 32 ? s[3] : s[1]; };
      b.rect(x0 + 7, 4, 2, 6, "#c99a3a");
      if (n === 0) { b.rect(x0 + 10, 4, 2, 9, "#e3303c"); b.rect(x0 + 10, 5, 2, 2, "#ffffff"); b.rect(x0 + 10, 8, 2, 1, "#ffffff"); b.rect(x0 + 12, 3, 2, 2, "#ffffff"); } // un sucre d'orge
      else if (n === 1) { b.ellipse(x0 + 4, 8, 3, 3, "#a8713e"); b.ellipse(x0 + 2, 5.4, 1.4, 1.4, "#7a4c26"); b.ellipse(x0 + 6.4, 5.4, 1.4, 1.4, "#7a4c26"); b.set(x0 + 3, 7, OUT); b.set(x0 + 5, 7, OUT); b.set(x0 + 4, 9, OUT); } // un ourson
      else { b.rect(x0 + 2, 5, 7, 6, "#58d6ff"); b.rect(x0 + 5, 5, 1, 6, "#ffe08a"); b.rect(x0 + 2, 7, 7, 1, "#ffe08a"); } // un petit paquet
      b.poly([[x0 + 1, 14], [x0 + 15, 14], [x0 + 15, 30], [x0 + 21, 34], [x0 + 22, 39], [x0 + 19, 43], [x0 + 6, 43], [x0 + 1, 39]], c);
      b.poly([[x0 + 1, 35], [x0 + 6, 35], [x0 + 7, 43], [x0 + 5, 43], [x0 + 1, 39]], "#ffe9c0"); b.poly([[x0 + 18, 33], [x0 + 21, 34], [x0 + 22, 39], [x0 + 19, 43], [x0 + 16, 43]], "#ffe9c0"); // talon et bout
      if (n === 1) [26, 30].forEach(function (yy) { b.rect(x0 + 1, yy, 14, 2, "#ff5a68"); b.rect(x0 + 1, yy, 14, 1, "#ffffff"); });
      else if (n === 0) [[4, 27], [11, 29], [8, 32]].forEach(function (p) { b.set(x0 + p[0], p[1], "#ffe08a"); b.rect(x0 + p[0] - 1, p[1] + 1, 3, 1, "#ffe08a"); b.set(x0 + p[0], p[1] + 2, "#ffe08a"); });
      else [[4, 27], [10, 30]].forEach(function (p) { b.set(x0 + p[0] - 1, p[1], "#ffffff"); b.set(x0 + p[0] + 1, p[1], "#ffffff"); b.rect(x0 + p[0] - 1, p[1] + 1, 3, 1, "#ffffff"); b.set(x0 + p[0], p[1] + 2, "#ffffff"); });
      for (x = 0; x < 6; x++) { b.ellipse(x0 + 0.6 + x * 3, 13.4, 2.6, 3.6, "#c9d3e2"); } for (x = 0; x < 6; x++) b.ellipse(x0 + 0.4 + x * 3, 12.7, 2.2, 2.8, "#ffffff"); // la fourrure
      LET[s[4]].forEach(function (r, ry) { for (var i = 0; i < 3; i++) if (r[i] === "X") { b.set(x0 + 7 + i, 19 + ry, "#7a4c0c"); b.set(x0 + 6 + i, 18 + ry, "#ffe9a0"); } });
    });
    return b.outline(OUT);
  }

  /** Les deux petits chats (32×28, 2 images). « a » : le roux tigré, assis, bonnet de Noël sur l'oreille, la queue remue ; « b » : le gris et blanc, roulé en boule sur son coussin, il respire. */
  function catBuf(kind, f) {
    var b = new Buf(32, 28), i;
    if (kind === "a") {
      var FUR = ["#ffb866", "#ee8f3e", "#c4661f"], DK = "#9c4714", CREAM = "#ffe2b8";
      var fur = function (nx, ny) { var s = nx * 0.7 + ny * 0.6; return s < -0.35 ? FUR[0] : s < 0.4 ? FUR[1] : FUR[2]; };
      var tail = f ? [[7, 24], [3, 24], [1, 21], [1, 18]] : [[7, 24], [3, 25], [1, 23], [3, 20]];
      for (i = 0; i < 3; i++) for (var t = 0; t <= 1; t += 0.2) b.ellipse(tail[i][0] + (tail[i + 1][0] - tail[i][0]) * t + 0.5, tail[i][1] + (tail[i + 1][1] - tail[i][1]) * t + 0.5, 1.7, 1.7, i === 2 && t > 0.5 ? CREAM : i % 2 ? DK : FUR[1]);
      b.ellipse(13, 21.5, 7.6, 6.4, fur); b.ellipse(16, 17, 5.4, 6.4, fur); b.ellipse(17, 20, 3, 5, CREAM); // corps et plastron
      b.rect(14, 22, 3, 5, FUR[1]); b.rect(18, 22, 3, 5, FUR[1]); b.rect(14, 26, 4, 2, CREAM); b.rect(18, 26, 4, 2, CREAM); b.set(17, 24, DK); b.ellipse(9, 25.4, 4, 2.4, fur); b.rect(8, 27, 4, 1, CREAM);
      [[7, 18], [8, 19], [6, 21], [7, 22], [10, 17], [11, 18]].forEach(function (p) { b.rect(p[0], p[1], 2, 1, DK); }); // rayures
      b.poly([[11.6, 8], [12, 2.4], [16.4, 6]], FUR[1]); b.poly([[19.4, 6], [24, 2.4], [24.2, 8.4]], FUR[2]); b.poly([[12.8, 7], [13, 4.4], [15, 6.2]], "#ffb3b3"); b.poly([[21, 6.2], [23, 4.4], [23, 7.4]], "#ffb3b3");
      b.ellipse(18, 10.4, 7, 5.8, fur); b.ellipse(18, 13, 4, 2.8, CREAM);
      b.rect(17, 5, 1, 3, DK); b.rect(19, 5, 1, 3, DK); b.rect(12, 10, 2, 1, DK); b.rect(12, 12, 2, 1, DK); b.rect(23, 10, 2, 1, DK); b.rect(23, 12, 2, 1, DK);
      b.rect(14, 9, 3, 3, "#1d1228"); b.rect(20, 9, 3, 3, "#1d1228"); b.rect(14, 9, 2, 2, "#8be06a"); b.rect(20, 9, 2, 2, "#8be06a"); b.set(15, 10, "#1d1228"); b.set(21, 10, "#1d1228"); b.set(14, 9, "#ffffff"); b.set(20, 9, "#ffffff");
      b.rect(17, 12, 2, 1, "#e0607a"); b.set(16, 14, "#9c4714"); b.set(17, 14, "#9c4714"); b.set(19, 14, "#9c4714"); b.set(18, 13, "#9c4714");
      b.rect(13, 16, 10, 2, "#d3263a"); b.ellipse(18, 18.6, 1.6, 1.6, "#f7bd32"); b.set(17, 18, "#fff3b0"); // collier à grelot
      b.poly([[12, 5.4], [14.4, 0.4], [18.6, 0.6], [20, 4]], "#e3303c"); b.poly([[14.4, 0.4], [9.4, 1.6], [9, 4], [12.6, 4]], "#b81c2c"); b.rect(11, 4, 10, 2, "#ffffff"); b.rect(11, 6, 10, 1, "#c9d3e2"); b.ellipse(9, 4.6, 1.8, 1.8, "#ffffff"); // le mini bonnet
    } else {
      var G = ["#c3c9da", "#8f97ad", "#626a82"], WH = "#f6f8fd", dy = f ? -0.7 : 0;
      b.ellipse(16, 24.6, 15.4, 3.4, "#a81f2c"); b.ellipse(15.6, 23.8, 14.6, 2.6, "#d9404c"); for (i = 3; i < 30; i += 4) b.set(i, 25, "#ffd76a"); // le coussin
      b.ellipse(13.4, 17 + dy, 12, 7.2 - dy * 0.6, function (nx, ny) { var s = nx * 0.5 + ny * 0.8; return s < -0.45 ? G[0] : s < 0.35 ? G[1] : G[2]; });
      [[6, 11], [10, 10], [14, 10], [18, 11]].forEach(function (p) { b.rect(p[0], p[1] + Math.round(dy), 2, 3, G[2]); b.set(p[0] + 1, p[1] + 3 + Math.round(dy), G[2]); });
      b.poly([[18.4, 13], [19, 8], [23, 11.4]], G[1]); b.poly([[25.4, 11.4], [29.6, 8.6], [30, 14]], G[2]); b.set(20, 11, "#ffb3b3"); b.set(28, 11, "#ffb3b3");
      b.ellipse(24.4, 16.4, 6.6, 5.4, WH); b.ellipse(23, 13.4, 5, 2.6, G[1]); b.ellipse(28, 14, 2.6, 2.6, G[1]); b.ellipse(25, 16, 1.6, 4, WH);
      b.line(20, 16, 21, 17, "#1d1228"); b.line(21, 17, 23, 16, "#1d1228"); b.line(26, 16, 27, 17, "#1d1228"); b.line(27, 17, 29, 16, "#1d1228"); // il dort
      b.rect(24, 18, 2, 1, "#e0607a"); b.set(24, 19, "#8a7f92"); b.set(26, 19, "#8a7f92"); b.rect(19, 19, 2, 1, "#ffd5dc"); b.rect(28, 19, 2, 1, "#ffd5dc");
      for (i = 0; i < 9; i++) b.ellipse(4 + i * 2, 22.4 - Math.sin(i * 0.35) * 0.6, 2.1, 1.9, i > 6 ? WH : i % 2 ? G[1] : G[2]); // la queue enroulée devant
    }
    return b.outline(OUT);
  }

  /** La réserve de bûches (68×48) : six rondins aux cernes bien visibles, écorce, et la hache plantée dedans. */
  function logsBuf() {
    var b = new Buf(68, 48), R = ["#6b4020", "#a8713e", "#c99257", "#e8bd80"];
    function log(cx, cy, r, n) {
      b.ellipse(cx, cy, r, r, function (nx, ny, x, y) { return hash(x >> 1, y >> 1) < 0.35 ? "#33200f" : ny < -0.3 ? "#6b4a2c" : "#4a3018"; });
      b.ellipse(cx, cy, r - 1.8, r - 1.8, function (nx, ny) { var d = Math.sqrt(nx * nx + ny * ny) * (r - 1.8), s = Math.sin(d * 2.1 + n); return s > 0.45 ? R[1] : ny + nx < -0.4 ? R[3] : R[2]; });
      b.line(cx, cy, cx + r * 0.62 * Math.cos(n * 2), cy + r * 0.62 * Math.sin(n * 2), R[0]); b.set(cx, cy, R[0]);
    }
    [[12, 38, 10, 0], [33, 38, 10.4, 1], [55, 38, 10, 2], [22, 21.5, 9.4, 3], [44, 21.5, 9.6, 4]].forEach(function (l) { log(l[0], l[1], l[2], l[3]); });
    // la hache, plantée dans la bûche du haut
    for (var i = 0; i < 24; i++) { b.rect(42 + i * 0.82, 14 - i * 0.5, 2, 3, i % 7 === 6 ? "#7a4c26" : "#b8834a"); b.set(42 + i * 0.82, 14 - i * 0.5, "#e0b070"); }
    b.poly([[37, 5], [44, 9], [47, 15], [44, 20], [36, 19], [34, 12]], function (x, y) { return x + y * 0.3 < 41 ? "#e4e8f2" : x < 42 ? "#a4aaba" : "#c4202e"; }); b.line(35, 11, 36, 18, "#ffffff"); b.line(38, 6, 44, 10, "#ff8a92");
    return b.outline(OUT);
  }

  /** Le parquet (128×96, se répète en largeur) : larges lames veinées, de plus en plus grandes vers nous, clous et reflets. */
  function floorBuf() {
    var b = new Buf(128, 96), W = ["#4a2c16", "#5e3a1e", "#734a28", "#885a33", "#9c6b3f", "#b27e4d", "#c89561"], ROWS = [[0, 13, 40, 9], [13, 19, 64, 38], [32, 27, 64, 12], [59, 37, 128, 70]], x, y;
    ROWS.forEach(function (r, n) {
      for (y = 0; y < r[1]; y++) for (x = 0; x < 128; x++) {
        var col = r[2] === 40 ? (x + 128 - r[3]) % 128 : (x + 128 - r[3]) % r[2], id = r[2] === 40 ? Math.min(2, Math.floor(col / 43)) : Math.floor(((x + 128 - r[3]) % 128) / r[2]);
        if (r[2] === 40) col = col - id * 43;
        var g = Math.sin((y * 1.5 + Math.sin(x * 0.0982 + id * 2 + n) * 2.2) * (1.7 - n * 0.22)), l = 0.46 + n * 0.045 + (hash(id, n) - 0.5) * 0.2 + g * 0.055 + (hash(Math.floor(x / 6), y + r[0]) - 0.5) * 0.09;
        if (y === 0) l += 0.17; if (y === r[1] - 2) l -= 0.12;
        if (n === 0) l -= 0.1 * (1 - y / r[1]);
        b.set(x, r[0] + y, y === r[1] - 1 || col === 0 ? "#2e190c" : ramp(W, l));
        if ((col === 4 || col === 125 - (128 - r[2])) && (y === 4 || y === r[1] - 6)) { b.set(x, r[0] + y, "#24140a"); }
      }
    });
    return b;
  }

  /** La moitié gauche du grand tapis tressé (150×46 ; l'autre moitié est son reflet) : anneaux rouges, crème et vert sapin, franges. */
  function rugBuf() {
    var b = new Buf(150, 46), RING = ["#f1dfc2", "#a81f2c", "#c93440", "#a81f2c", "#f1dfc2", "#1f6a40", "#2f8a54", "#f1dfc2", "#c93440", "#a81f2c", "#8a1424"], x, y, i;
    for (i = 0; i < 40; i++) { var a = Math.PI / 2 + (i + 0.5) / 40 * Math.PI, ex = 150 + Math.cos(a) * 144, ey = 22 + Math.sin(a) * 20; b.line(ex, ey, 150 + Math.cos(a) * 149, 22 + Math.sin(a) * 22.6, "#e8d2a8"); }
    for (y = 0; y < 46; y++) for (x = 0; x < 150; x++) {
      var dx = (x + 0.5 - 150) / 145, dy = (y + 0.5 - 22) / 20.4, d = Math.sqrt(dx * dx + dy * dy); if (d > 1) continue;
      var q = d * RING.length, n = Math.min(RING.length - 1, Math.floor(q)), f = q - n, strand = (Math.floor(Math.atan2(dy, dx) * (6 + n * 5) + (f > 0.5 ? 0.5 : 0) * 2) % 2 + 2) % 2;
      b.set(x, y, mix(RING[n], "#1a0508", (f > 0.86 ? 0.45 : 0) + (strand ? 0.17 : 0) + Math.max(0, dy) * 0.1));
    }
    for (x = 8; x < 150; x++) { var e = 22 + 20.4 * Math.sqrt(1 - Math.pow((x + 0.5 - 150) / 145, 2)); b.set(x, e, "#4a0d16"); b.set(x, e + 1, "#4a0d16"); }
    return b;
  }

  /** Le trophée du mur (112×76) : les vieux skis de la famille croisés, leurs bâtons, une grosse couronne de sapin, son nœud et ses grelots. */
  function skisBuf() {
    var b = new Buf(112, 76), i;
    function ski(x0, y0, x1, y1, cols, bend) {
      for (i = 0; i <= 130; i++) { var t = i / 130, tip = t > 0.88 ? Math.pow((t - 0.88) / 0.12, 2) * 5 : 0, x = x0 + (x1 - x0) * t + bend * tip, y = y0 + (y1 - y0) * t, r = t > 0.9 ? 3.4 - (t - 0.9) * 22 : 3.4; b.ellipse(x, y, r, r, t > 0.44 && t < 0.56 ? "#2a2a32" : t > 0.8 && t < 0.84 || t > 0.16 && t < 0.2 ? cols[3] : cols[1]); b.ellipse(x - 0.8, y - 0.8, Math.max(0.6, r - 2), Math.max(0.6, r - 2), cols[0]); }
    }
    [[4, 60, 108, 24], [108, 60, 4, 24]].forEach(function (p) { b.line(p[0], p[1], p[2], p[3], "#c9a24a"); b.line(p[0], p[1] + 1, p[2], p[3] + 1, "#7a5412"); b.ellipse(p[0] + (p[0] < 50 ? 6 : -6), p[1] - 2, 4, 4, "#5a3a20"); b.ellipse(p[0] + (p[0] < 50 ? 6 : -6), p[1] - 2, 2.6, 2.6, "#c08850"); }); // les bâtons
    ski(16, 72, 90, 6, ["#ff8a7a", "#c4303a", "#8a1424", "#ffe9c0"], 1); ski(96, 72, 22, 6, ["#8fc4ff", "#2f62b8", "#1c4696", "#ffe9c0"], -1);
    b.ellipse(56, 38, 21, 21, "#0b2417");
    for (i = 0; i < 46; i++) { var a = i / 46 * 6.283; tuft(b, 56 + Math.cos(a) * 16.5, 38 + Math.sin(a) * 16.5, 13, 6.6, i * 11 + 3); }
    b.ellipse(56, 38, 9.6, 9.6, "#3c2413"); b.ellipse(56, 38, 8.6, 8.6, function (nx, ny, x) { return x % 6 === 0 ? "#21120a" : "#4a2e1a"; }); // on voit le mur au travers
    [[-2.6, RED], [-1.9, GOLD], [-1.1, BLUE], [-0.4, RED], [0.3, GOLD], [0.9, PINK], [2.3, GOLD], [3, PINK]].forEach(function (o) { ball(b, 56 + Math.cos(o[0]) * 16.5, 38 + Math.sin(o[0]) * 16.5, 3, o[1]); });
    bow(b, 56, 54, 1.7);
    [[50, 64], [62, 65]].forEach(function (g) { b.ellipse(g[0], g[1], 3.6, 3.6, "#3a2408"); ball(b, g[0], g[1], 3, GOLD); b.rect(g[0] - 2, g[1], 4, 1, "#5a3a0c"); });
    return b.outline(OUT);
  }

  /** Le carton des décorations (52×38), ouvert au pied du sapin tant qu'il n'est pas décoré : boules, guirlande qui déborde, étoile qui dépasse. */
  function boxBuf() {
    var b = new Buf(52, 38), P = [], i, a, x;
    for (i = 0; i < 10; i++) { a = -Math.PI / 2 + 0.25 + i * Math.PI / 5; P.push([33 + Math.cos(a) * (i % 2 ? 3.6 : 8.4), 9 + Math.sin(a) * (i % 2 ? 3.6 : 8.4)]); } b.poly(P, "#ffc928"); b.ellipse(32, 8, 3, 3, "#fff0a0");
    ball(b, 15, 13, 5, RED); ball(b, 24, 14, 4.6, BLUE); ball(b, 41, 14, 4.4, PINK);
    b.poly([[5, 17], [47, 17], [45, 37], [7, 37]], function (px, py) { return px > 38 ? "#8a6238" : hash(px >> 2, py) < 0.2 ? "#b98a52" : "#c99a62"; });
    b.poly([[5, 17], [47, 17], [49, 13], [44, 16], [8, 16], [2, 13]], "#7a5530"); b.poly([[5, 17], [0, 24], [2, 25], [7, 19]], "#e0b47c"); b.poly([[47, 17], [52, 24], [50, 25], [45, 19]], "#a87a46"); // rabats
    b.rect(24, 18, 4, 19, "#e8d2a8"); b.rect(24, 18, 1, 19, "#f6e8cc");
    ["X..X", "XX.X", "X.XX", "X..X"].forEach(function (r, ry) { for (i = 0; i < 4; i++) if (r[i] === "X") b.set(9 + i, 25 + ry, "#a81f2c"); }); // NOEL
    [".XX.", "X..X", "X..X", ".XX."].forEach(function (r, ry) { for (i = 0; i < 4; i++) if (r[i] === "X") b.set(15 + i, 25 + ry, "#a81f2c"); });
    ["XXX", "XX.", "X..", "XXX"].forEach(function (r, ry) { for (i = 0; i < 3; i++) if (r[i] === "X") b.set(30 + i, 25 + ry, "#a81f2c"); }); ["X..", "X..", "X..", "XXX"].forEach(function (r, ry) { for (i = 0; i < 3; i++) if (r[i] === "X") b.set(35 + i, 25 + ry, "#a81f2c"); });
    for (x = 6; x < 30; x++) { var gy = 17 + Math.sin((x - 6) / 24 * 3.14) * 6; b.rect(x, gy, 1, 2, x % 3 ? "#ffd54a" : "#fff3b0"); }
    return b.outline(OUT);
  }

  /** Un cadeau (40×48, 2 images) : papier à motifs de l'enfant (étoiles, pièces, cœurs), ruban de satin, énorme nœud ; ouvert, le couvercle bascule et la lumière jaillit. */
  function giftBuf(open, body, light, ribbon, motif) {
    var b = new Buf(40, 48), dark = mix(body, "#0a0420", 0.42), rl = mix(ribbon, "#ffffff", 0.55), rd = mix(ribbon, "#3a0a20", 0.4), x, y;
    function paper(x0, y0, w, h, lift) {
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var c = x < 3 ? light : x > w - 9 ? dark : body; b.set(x0 + x, y0 + y, mix(c, "#ffffff", (lift || 0) + (y === 0 ? 0.3 : 0))); }
      for (var j = 0; j < h / 9; j++) for (var i = 0; i < 4; i++) {
        var mx = x0 + 3 + i * 10 + (j % 2) * 5, my = y0 + 3 + j * 9, mc = mx > x0 + w - 10 ? light : "#ffffff"; if (mx > x0 + w - 5) continue;
        if (motif === "star") { b.set(mx + 1, my, mc); b.rect(mx, my + 1, 3, 1, mc); b.set(mx + 1, my + 2, mc); }
        else if (motif === "coin") { b.rect(mx, my, 3, 3, "#ffe08a"); b.set(mx + 1, my + 1, "#c98a1c"); }
        else { b.set(mx, my, mc); b.set(mx + 2, my, mc); b.rect(mx, my + 1, 3, 1, mc); b.set(mx + 1, my + 2, mc); }
      }
    }
    function sash(x0, y0, h) { b.rect(x0, y0, 6, h, ribbon); b.rect(x0, y0, 1, h, rl); b.rect(x0 + 5, y0, 1, h, rd); }
    paper(4, 24, 32, 24); sash(17, 24, 24);
    if (!open) {
      b.rect(4, 24, 32, 2, dark); paper(2, 15, 36, 9, 0.12); b.rect(2, 23, 36, 1, dark); sash(17, 15, 9);
      [[-1, 0], [1, 1]].forEach(function (s) { // le gros nœud à quatre boucles
        var d = s[0];
        b.poly([[20, 15], [20 + d * 15, 10], [20 + d * 14, 16.6]], rd);
        b.poly([[20, 14], [20 + d * 6, 3], [20 + d * 13, 1], [20 + d * 16, 7], [20 + d * 11, 12]], ribbon); b.poly([[20 + d * 5, 11], [20 + d * 9, 5], [20 + d * 13, 5], [20 + d * 11, 9]], rd); b.line(20 + d * 6, 4, 20 + d * 12, 2, rl);
      });
      b.ellipse(20, 12.4, 3.6, 3.6, ribbon); b.ellipse(19.2, 11.6, 2, 2, rl);
    } else {
      b.rect(4, 24, 32, 3, "#fff3b0"); b.rect(5, 25, 30, 2, "#ffd25a"); // l'intérieur brille
      b.poly([[1, 13], [28, 2], [35, 8], [8, 20]], function (px, py) { return px + py * 2 < 44 ? light : body; }); b.poly([[8, 20], [35, 8], [36, 11], [9, 23]], dark); // le couvercle bascule
      b.poly([[13, 8.4], [18, 6.2], [25, 12.4], [20, 15]], ribbon); b.poly([[17, 7], [10, 0], [6, 6]], ribbon); b.poly([[17, 7], [24, 0], [27, 5]], rl); b.ellipse(17, 7, 2.4, 2.4, rl);
    }
    b.outline(OUT);
    if (open) for (y = 0; y < 24; y++) for (x = 0; x < 40; x++) if (!b.get(x, y) && Math.abs(x - 20) < 15 + (24 - y) * 0.2 && (x + y) % 2 === 0) b.set(x, y, hash(x, y) < 0.08 ? "#ffffff" : y > 14 ? "#ffe9a0aa" : "#ffe9a055");
    return b;
  }

  S.grangeDeco = {
    swagBulbs: SWAG_BULBS, wallBuf: wallBuf, stoneBuf: stoneBuf, beamBuf: beamBuf, swagBuf: swagBuf, viewBuf: viewBuf, windowBuf: windowBuf, sleighBuf: sleighBuf, stoveBuf: stoveBuf, flameBuf: flameBuf,
    stockingsBuf: stockingsBuf, catBuf: catBuf, logsBuf: logsBuf, floorBuf: floorBuf, rugBuf: rugBuf, skisBuf: skisBuf, boxBuf: boxBuf, giftBuf: giftBuf
  };
})();
