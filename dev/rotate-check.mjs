// Tourner l'appareil : `npm run build && node dev/rotate-check.mjs`. Page ouverte téléphone droit : l'invite seule, le jeu n'est pas construit ; couché : il démarre sans
// recharger la page ; droit un instant en pleine partie : la partie attend, puis reprend au même endroit ; « Jouer quand même » : jouable debout, choix retenu.
// Et l'image d'attente : là dès le début, retirée seulement une fois la première scène dessinée.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "site"), BASE = "/OctoCat-Code/";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let f = p.startsWith(BASE) ? path.join(SITE, p.slice(BASE.length)) : "";
  if (f && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!f || !fs.existsSync(f)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const URL_BASE = `http://127.0.0.1:${server.address().port}${BASE}`, UP = { width: 390, height: 844 }, FLAT = { width: 844, height: 390 };
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const out = [], ok = (n, c, x = "") => { out.push(`${c ? "✓" : "✗"} ${n} ${x}`); if (!c) process.exitCode = 1; };
async function open(size, hash = "") {
  const ctx = await browser.newContext({ viewport: size, isMobile: true, hasTouch: true, serviceWorkers: "block" }), page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL_BASE + hash, { waitUntil: "load" });
  await page.waitForSelector(".octo-rotate", { state: "attached" });
  await page.evaluate(() => { window.__same = true; }); // disparaît si la page se recharge
  return { page, errors, close: () => ctx.close() };
}
const prompt = (p) => p.locator(".octo-rotate").isVisible(), same = (p) => p.evaluate(() => window.__same === true);
const scene = (p) => p.waitForSelector("html[data-octo-scene]", { state: "attached", timeout: 20000 }).then(() => true, () => false);
const booted = (p) => p.waitForSelector(".octo-boot", { state: "detached", timeout: 20000 }).then(() => true, () => false);
const ratio = (p) => p.evaluate(() => { const c = document.querySelector(".octo-canvas"); return c.width / c.height; });

await Promise.all([
  (async () => {
    const { page, errors, close } = await open(UP);
    await page.waitForTimeout(1200);
    ok("ouvert droit : l'invite seule, jeu pas encore construit", await prompt(page) && (await page.locator("canvas").count()) === 0);
    await page.setViewportSize(FLAT);
    ok("couché : le jeu démarre", await scene(page) && await booted(page));
    ok("sans recharger la page, au bon format", await same(page) && (await ratio(page)) > 1.9, (await ratio(page)).toFixed(2));
    ok("console propre (droit puis couché)", !errors.length, errors.join(" ; ")); await close();
  })(),
  (async () => {
    const { page, errors, close } = await open(FLAT, "?unlock=all#level1");
    ok("adresse d'un niveau : pas d'image de l'accueil", !(await page.evaluate(() => /octo-boot--/.test((document.querySelector(".octo-boot") || {}).className || ""))));
    await page.waitForFunction(() => window.OctoPlay && window.OctoPlay.current, null, { timeout: 25000 });
    const clock = () => page.evaluate(() => { const s = window.OctoPlay.current.sim; return s.time !== undefined ? s.time : s.t; });
    await page.waitForTimeout(800); const t0 = await clock();
    await page.setViewportSize(UP); await page.waitForTimeout(300); const t1 = await clock(); await page.waitForTimeout(1500); const t2 = await clock();
    ok("droit en pleine partie : invite, page gardée, partie en pause", await prompt(page) && await same(page) && t0 > 0 && t2 === t1, `${t0} ${t1} ${t2}`);
    await page.setViewportSize(FLAT); await page.waitForTimeout(1500);
    ok("couché à nouveau : la partie reprend", !(await prompt(page)) && await same(page) && (await clock()) > t2);
    await page.setViewportSize(UP); await page.waitForTimeout(300); await page.tap(".octo-rotate__stay"); await page.waitForTimeout(1500);
    await scene(page);
    ok("« Jouer quand même » en pleine partie : recomposé debout, plus d'invite", !(await prompt(page)) && (await ratio(page)) < 1, (await ratio(page)).toFixed(2));
    ok("console propre (en partie)", !errors.length, errors.join(" ; ")); await close();
  })(),
  (async () => {
    const { page, errors, close } = await open(UP);
    await page.tap(".octo-rotate__stay");
    ok("« Jouer quand même » : le jeu démarre debout", await scene(page) && await booted(page) && (await ratio(page)) < 1);
    await page.reload(); await page.waitForSelector(".octo-rotate", { state: "attached" });
    ok("choix retenu après un rechargement", !(await prompt(page)) && await scene(page));
    ok("console propre (debout)", !errors.length, errors.join(" ; ")); await close();
  })(),
  (async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: "block" }), page = await ctx.newPage();
    await page.addInitScript(() => { // à chaque image : l'écran d'attente est-il parti avant que le jeu ait dessiné la scène ?
      const Z = window.__boot = { early: 0, drawn: 0 }, G = WebGLRenderingContext.prototype, d = G.drawElements;
      G.drawElements = function (m, n) { if (document.documentElement.dataset.octoScene && n > 300) Z.drawn++; return d.apply(this, arguments); };
      const f = () => { if (document.body && document.querySelector(".octo-hero") && !document.querySelector(".octo-boot") && !Z.drawn) Z.early++; requestAnimationFrame(f); }; requestAnimationFrame(f);
    });
    await page.goto(URL_BASE, { waitUntil: "commit" });
    const cls = await page.waitForSelector(".octo-boot").then((b) => b.getAttribute("class"));
    ok("image d'attente du monde en cours", /octo-boot--0/.test(cls), cls);
    ok("elle s'en va", await booted(page));
    const z = await page.evaluate(() => window.__boot); ok("jamais d'écran vide entre l'image et le jeu", z.early === 0 && z.drawn > 0, JSON.stringify(z));
    await ctx.close();
  })()
]);
console.log(out.join("\n"));
await browser.close(); server.close();
