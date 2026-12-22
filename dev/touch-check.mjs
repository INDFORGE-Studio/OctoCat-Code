// Jeu au doigt : `npm run build && node dev/touch-check.mjs [appareil…]`. Vrais touchers (protocole de Chromium, pas des clics ni des appels au code) :
// l'écran de chargement s'affiche, TOUCHER l'accueil lance la partie, puis chaque bouton du trajet est visible, non recouvert et agit vraiment
// (plateformes et arène), couché et debout. LIVE=<adresse du site> : la même chose sur le site en ligne. devices-check.mjs regardait seulement si les boutons étaient là : la panne de Noël 2026 est passée au travers.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), SITE = path.join(ROOT, "site"), OUT = path.join(ROOT, "dev", "shots"), BASE = "/OctoCat-Code/";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
let failOnce = false; // simule le « 503 » de GitHub Pages sur le fichier du jeu
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let f = p.startsWith(BASE) ? path.join(SITE, p.slice(BASE.length)) : "";
  if (f && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (failOnce && /game-.*\.js$/.test(p)) { failOnce = false; res.writeHead(503).end(); return; }
  if (!f || !fs.existsSync(f)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const URL_BASE = process.env.LIVE || `http://127.0.0.1:${server.address().port}${BASE}`;
const DEVICES = { "telephone-couche": [844, 390], "telephone-debout": [390, 844], "petit-debout": [320, 568], "tablette-couchee": [1180, 820], "tablette-debout": [820, 1180], "vieil-ipad": [1024, 768], "vieux-telephone": [568, 320] };
const OLD = /^vieux?/; // imite un appareil d'avant iOS 13 : ni événements « pointer », ni ResizeObserver, ni gap / inset… (voir compat.js)
const names = process.argv.slice(2).filter((a) => DEVICES[a]);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const bad = [];

async function check(name) {
  const [w, h] = DEVICES[name], lines = [], errors = [];
  const ok = (what, cond, extra = "") => { lines.push(`${cond ? "✓" : "✗"} ${name} : ${what} ${extra}`); if (!cond) bad.push(`${name} : ${what} ${extra}`); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, // le rendu est logiciel ici : une définition réelle ferait tourner le jeu à 1 image/s
    isMobile: true, hasTouch: true });
  if (OLD.test(name)) await ctx.addInitScript(() => {
    ["pointerdown", "pointermove", "pointerup", "pointercancel", "lostpointercapture"].forEach((t) => window.addEventListener(t, (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true));
    delete window.PointerEvent; delete window.ResizeObserver; delete Element.prototype.setPointerCapture; delete Array.prototype.at; delete String.prototype.replaceAll;
    window.webkitAudioContext = window.AudioContext; delete window.AudioContext;
  });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  page.on("pageerror", (e) => errors.push(e.message));
  const down = (x, y) => cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  const up = () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const stay = async () => { const b = page.locator(".octo-rotate__stay"); if (await b.isVisible()) await b.tap(); };
  const inRun = () => page.waitForFunction(() => window.OctoPlay && window.OctoPlay.current, null, { timeout: 25000 }).then(() => true, () => false);

  await page.goto(URL_BASE, { waitUntil: "commit" });
  await page.waitForSelector(".octo-boot, html[data-octo-scene]", { state: "attached" });
  await page.waitForSelector(".octo-rotate", { state: "attached", timeout: 25000 });
  await stay(); // tenu droit : le jeu attend ce choix (ou l'écran couché) pour se construire ; ce choix vaut pour toute la visite
  await page.waitForSelector('html[data-octo-scene="hub"]', { timeout: 25000 });
  ok("l'écran de chargement est retiré", await page.waitForSelector(".octo-boot", { state: "detached", timeout: 15000 }).then(() => true, () => false));
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, `touch-${name}-accueil.png`) });
  await down(w / 2, h * 0.36); await page.waitForTimeout(60); await up(); // l'invite « TOUCHE = COMMENCER »
  ok("toucher l'accueil lance la partie", await inRun());

  for (const level of [1, 2, 4]) {
    await page.goto("about:blank");
    await page.goto(`${URL_BASE}?unlock=all#level${level}`, { waitUntil: "commit" });
    if (!(await inRun())) { ok(`trajet ${level} ouvert`, false); continue; }
    await stay(); await page.waitForTimeout(500);
    if (level !== 4) await page.screenshot({ path: path.join(OUT, `touch-${name}-trajet${level}.png`) });
    const btns = await page.evaluate(() => [...document.querySelectorAll(".octo-pad__btn")].map((e) => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return { n: e.getAttribute("aria-label"), x, y, free: [[x, y], [r.x + 8, y], [r.right - 8, y], [x, r.y + 8], [x, r.bottom - 8]].every(([a, b]) => document.elementFromPoint(a, b) === e), inside: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, big: r.width >= 44 && r.height >= 44 }; }));
    const wrong = btns.filter((b) => !b.free || !b.inside || !b.big);
    ok(`trajet ${level} : ${btns.length} boutons libres, entiers, assez grands`, btns.length >= 5 && !wrong.length, wrong.map((b) => b.n).join(", "));
    const state = () => page.evaluate(() => { const s = window.OctoPlay.current.sim, p = s.player; return { x: p.x, y: p.y, jz: p.jz || 0, atk: (p.swing || 0) + (p.atk ? 1 : 0), dog: s.dog.state, bark: s.bark || 0, shots: (s.shots || s.shurikens || []).length }; });
    const acts = { Droite: (a, z) => z.x > a.x + 1, Gauche: (a, z) => z.x < a.x - 1, Haut: (a, z) => z.y < a.y - 1, Bas: (a, z) => z.y > a.y + 1, Sauter: (a, z) => z.y < a.y - 3 || z.jz !== 0, Attaquer: (a, z) => z.atk > 0, "Appeler Laita": (a, z) => z.dog !== "follow" || z.bark > a.bark };
    // sans monstre à portée, Laïta aboie seulement : on compte ses aboiements
    await page.evaluate(() => { const M = window.OctoMusic, f = M.sfx, s = window.OctoPlay.current.sim; M.sfx = function (n) { if (n === "bark") s.bark = (s.bark || 0) + 1; return f.apply(M, arguments); }; });
    const dead = [];
    for (const n of ["Droite", "Gauche", "Haut", "Bas", "Sauter", "Attaquer", "Appeler Laita"]) {
      const b = btns.find((q) => q.n === n); if (!b) continue;
      const a = await state(); let hit = false;
      await down(b.x, b.y);
      for (let i = 0; i < 75 && !hit; i++) { await page.waitForTimeout(40); hit = acts[n](a, await state()); }
      await up(); if (!hit) dead.push(n);
      await page.waitForTimeout(n === "Sauter" ? 900 : 120);
    }
    ok(`trajet ${level} : chaque bouton agit`, !dead.length, dead.join(", "));
  }
  if (name === "telephone-couche" && !process.env.LIVE) {
    await page.goto("about:blank"); failOnce = true;
    await page.goto(URL_BASE, { waitUntil: "commit" });
    ok("un raté « 503 » du serveur est rattrapé tout seul", await page.waitForSelector('html[data-octo-scene="hub"]', { timeout: 20000 }).then(() => true, () => false));
  }
  ok("aucune erreur", !errors.length, errors.slice(0, 2).join(" | "));
  await ctx.close();
  console.log(lines.join("\n"));
}
const todo = names.length ? names : Object.keys(DEVICES);
const worker = async () => { for (let n; (n = todo.shift()); ) await check(n).catch((e) => { bad.push(`${n} : ${e.message.slice(0, 300)}`); }); };
await Promise.all([worker(), worker()]); // deux à la fois : plus, le jeu rame et le test devient aléatoire
await browser.close(); server.close();
if (bad.length) { console.error("\nÀ corriger :\n" + bad.join("\n")); process.exit(1); }
console.log("\nLe jeu se joue au doigt sur tous les appareils.");
