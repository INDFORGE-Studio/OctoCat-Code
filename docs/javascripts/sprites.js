/* OctoCat-Code — Les dessins du jeu, tout prêts : une seule image (atlas.js, produite par dev/atlas.mjs), envoyée UNE fois à la puce graphique.
 * window.OctoSprites = { palette, cities, cityMeta, worldSprites, grange, seeded(graine), load(k) }. Les dessinateurs eux-mêmes sont dans dev/sprites/.
 */
(function () {
  "use strict";
  var A = window.OctoAtlas, S = A.data;

  // le décodage commence ici, dès la lecture du script, pendant que le reste du jeu se prépare
  var image = new Image();
  var decoded = new Promise(function (resolve, reject) {
    image.onload = resolve;
    image.onerror = function () { reject(new Error("L'image des dessins est illisible")); };
  });
  image.src = A.src;

  /** Hasard qui donne toujours la même suite pour la même graine (décors identiques d'une partie à l'autre). */
  S.seeded = function (seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

  /** Déclare tous les dessins à KAPLAY. Son rangeur d'images est remplacé le temps du chargement : il redessinerait et renverrait tout son atlas à chaque dessin.
   *  (`_k` : l'intérieur de KAPLAY, version épinglée dans vendor/.) */
  S.load = function (k) {
    k.load(decoded.then(function () {
      var packer = k._k.assets.packer, whole = packer.addSingle(image);
      whole[0].white = A.white; // le carré blanc de l'image : les rectangles unis partent avec les dessins
      packer.add = function () { return whole; };
      try {
        Object.keys(A.sprites).forEach(function (name) {
          var s = A.sprites[name], n = s[4], frames = [];
          for (var i = 0; i < n; i++) frames.push({ x: (s[0] + i * s[2] / n) / A.size, y: s[1] / A.size, w: s[2] / n / A.size, h: s[3] / A.size });
          k.loadSprite(name, image, { frames: frames, anims: s[5] || {} });
        });
      } finally { delete packer.add; }
      A.src = ""; // l'image est sur la puce graphique : le texte ne sert plus
    }));
  };

  window.OctoSprites = S;
})();
