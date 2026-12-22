// Génère les images d'attente docs/assets/boot-0|1|2.png (une par monde) : `node dev/boot-image.mjs [dossier du site construit]`. À relancer si le décor de l'accueil change.
//   Le vrai décor de l'accueil, sans ce qui bouge ni ce qui s'écrit (personnages, logo, invite) : la page l'affiche tout de suite, puis le jeu se pose exactement dessus.
//   1000 x 250 : le monde (600 de large) et 200 de plus de chaque côté pour les écrans très allongés. Mise à l'échelle : voir .octo-boot dans overrides/octo-base.html.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), SITE = path.resolve(process.argv[2] || path.join(ROOT, "site")), BASE = "/OctoCat-Code/";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };
const server = http.createServer((req, res) => {
  let f = path.join(SITE, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(BASE, "/"));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
await Promise.all([0, 1, 2].map(async (world) => {
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 250 }, deviceScaleFactor: 1, serviceWorkers: "block" })).newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}${BASE}?world=${world}`, { waitUntil: "load" });
  await page.waitForSelector(".octo-boot", { state: "detached" });
  const kept = await page.evaluate(async () => {
    const k = document.querySelector(".octo-hero").__kaplay, clouds = [40, 330, 470, 200]; let n = 0, c = 0;
    const css = document.createElement("style"); css.textContent = ".octo-hero > :not(.octo-stage) { display: none !important; }"; document.head.appendChild(css);
    k.getTreeRoot().children.forEach((o) => {
      if (o.fixed || o.z === 1.5 || o.z === 4.65 || (o.z >= 7 && o.z < 28)) o.hidden = true; else n++; // interface et vignette, glyphes, fumée, personnages et leurs ombres, grains de lumière
      if (o.z === 0.5) { o.use(k.pos(clouds[c++], o.pos.y)); o.paused = true; } // les nuages à leur place de départ
    });
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))));
    return n;
  });
  const out = path.join(ROOT, `docs/assets/boot-${world}.png`);
  await page.screenshot({ path: out });
  console.log(`boot-${world}.png : ${kept} objets, ${(fs.statSync(out).size / 1024).toFixed(0)} Ko`);
}));
await browser.close(); server.close();
