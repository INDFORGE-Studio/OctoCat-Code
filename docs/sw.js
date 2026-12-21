/* OctoCat-Code — Service worker : le jeu s'installe dans le navigateur de chaque joueur.
 * Au premier chargement, tout le site (~3 Mo) est mis en cache : ensuite, le jeu ne se retélécharge pas et marche hors ligne.
 * VERSION et PRECACHE sont réécrits à chaque build par tools/postbuild.py ; une nouvelle version
 * remplace l'ancien cache au rechargement suivant. La progression, elle, vit dans localStorage (OctoProgress).
 */
var VERSION = "__VERSION__";
var PRECACHE = ["./"]; /* __PRECACHE__ */
var CACHE = "octocat-" + VERSION;

self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) { return cache.addAll(PRECACHE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k.indexOf("octocat-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

/** La page : le réseau d'abord (sinon un appareil reste bloqué sur une ancienne version du jeu), 3 s au plus ; ensuite, ou hors ligne, la copie gardée.
 *  Ses fichiers portent l'empreinte de leur contenu (tools/postbuild.py) : une page et le jeu d'une autre version ne se mélangent jamais. */
function page(req) {
  return new Promise(function (resolve, reject) {
    function kept() { return caches.match("./"); }
    var timer = setTimeout(function () { kept().then(function (hit) { if (hit) resolve(hit); }); }, 3000); // pas de copie : on attend le réseau
    fetch(req).then(function (res) {
      clearTimeout(timer);
      if (res.status < 500) { resolve(res); return; }
      kept().then(function (hit) { resolve(hit || res); }); // GitHub Pages répond parfois « 503 »
    }, function (err) {
      clearTimeout(timer);
      kept().then(function (hit) { if (hit) resolve(hit); else reject(err); });
    });
  });
}

// Le reste (jeu, images, polices) : cache d'abord (instantané, hors ligne), réseau en secours.
self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === "navigate") { event.respondWith(page(req)); return; }
  event.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || fetch(req); }));
});
