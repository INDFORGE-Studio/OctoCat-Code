// Plein écran par défaut : le premier geste le lance (clic, touche, toucher), « Quitter » est retenu, iPad et iPhone exclus ; ni rechargement ni écran noir, le canvas garde son format. `node dev/fullscreen-check.mjs`
// Un bot (celui des tests) pilote l'OctoCat avec les mêmes entrées que le clavier ; on attend l'ouverture de l'énigme.
// Écrit dev/shots/run-<n>-run.png (en pleine action) et run-<n>-brief.png (arrivée à l'énigme). Échoue sur toute erreur de page.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = path.join(ROOT, "site"), OUT = path.join(ROOT, "dev", "shots"), BASE = "/OctoCat-Code/", PORT = 4175;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json" };
fs.mkdirSync(OUT, { recursive: true });
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (!p.startsWith(BASE)) { res.writeHead(404).end(); return; }
  let f = path.join(SITE, p.slice(BASE.length));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!fs.existsSync(f)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 620 }, screen: { width: 1280, height: 720 } })).newPage();
const errs = [], out = [];
page.on("pageerror", (e) => errs.push(e.message));
const ok = (n, c, x) => { out.push(`${c ? "✓" : "✗"} ${n}${x ? " — " + x : ""}`); if (!c) process.exitCode = 1; };
await page.goto(`http://127.0.0.1:${PORT}${BASE}`, { waitUntil: "load" });
await page.waitForTimeout(1500);
await page.evaluate(() => { window.__marker = 1; });
ok("au chargement : pas encore de plein écran (il faut un geste)", await page.evaluate(() => !document.fullscreenElement));
await page.locator(".octo-gear").click();
await page.waitForTimeout(500);
await page.locator(".octo-set__tab", { hasText: "Affichage" }).click();
ok("le menu propose « Quitter »", await page.locator(".octo-set__btn", { hasText: "Quitter" }).count() === 1);
ok("premier clic : plein écran actif", await page.evaluate(() => !!document.fullscreenElement));
// le plein écran change le format de la fenêtre (barres du navigateur masquées) : on l'émule
const cdp = await page.context().newCDPSession(page);
const metrics = (h) => cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: h, screenWidth: 1280, screenHeight: 720, deviceScaleFactor: 1, mobile: false });
await metrics(720);
await page.waitForTimeout(1500);
ok("pas de rechargement", await page.evaluate(() => window.__marker === 1));
ok("toujours en plein écran", await page.evaluate(() => !!document.fullscreenElement));
const r = await page.evaluate(() => { const c = document.querySelector(".octo-canvas").getBoundingClientRect(); return { w: Math.round(c.width), h: Math.round(c.height), a: document.documentElement.className }; });
const wantA = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".octo-hero")).getPropertyValue("--octo-aspect")));
ok("format du canvas conservé", Math.abs(r.w / r.h - wantA) < 0.02, `${r.w}×${r.h} vs ${wantA}`);
const cursorOf = () => page.evaluate(() => getComputedStyle(document.querySelector("canvas")).cursor);
ok("menu ouvert : souris visible", (await cursorOf()) !== "none");
await page.keyboard.press("Escape"); // ferme le menu
await page.waitForTimeout(300);
ok("accueil en plein écran : souris visible (on y clique la grange et les boutons)", (await cursorOf()) !== "none");
await page.screenshot({ path: path.join(OUT, "_fs.png") });
await page.evaluate(() => document.exitFullscreen());
await metrics(620);
await page.waitForTimeout(1800);
ok("retour à la fenêtre sans rechargement", await page.evaluate(() => window.__marker === 1 && !document.fullscreenElement));

// fenêtre d'explication (briefing) en plein écran : souris visible dessus, pas de menu du navigateur au clic droit
await page.evaluate(() => localStorage.setItem("octocat-code:settings:v1", JSON.stringify({ skipAlways: true })));
await page.goto(`http://127.0.0.1:${PORT}${BASE}?unlock=all#level1`, { waitUntil: "load" });
await page.waitForFunction(() => window.OctoPlay && window.OctoPlay.current, null, { timeout: 15000 });
await page.waitForTimeout(1200);
await page.keyboard.press("ArrowRight"); // une touche suffit aussi
await page.waitForTimeout(500);
ok("en jeu : première touche, plein écran actif", await page.evaluate(() => !!document.fullscreenElement));
// en plein trajet, la souris gêne : cachée, avec un message ; clic molette pour la montrer
const toastText = () => page.evaluate(() => document.body.innerText);
ok("en jeu, plein écran : souris cachée", (await cursorOf()) === "none");
ok("en jeu : le message explique comment la montrer", /Souris cachée/.test(await toastText()));
await page.mouse.click(640, 300, { button: "middle" });
await page.waitForTimeout(200);
ok("clic molette : souris visible", (await cursorOf()) !== "none");
await page.mouse.click(640, 300, { button: "middle" });
await page.waitForTimeout(200);
ok("clic molette encore : souris cachée", (await cursorOf()) === "none");
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
ok("menu ouvert en jeu : souris visible", (await cursorOf()) !== "none");
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
await page.locator(".octo-skip").click();
await page.waitForSelector(".octo-dialog.is-open", { timeout: 20000 });
await page.waitForTimeout(400);
ok("briefing : plein écran actif", await page.evaluate(() => !!document.fullscreenElement));
ok("briefing : souris visible sur la fenêtre", await page.evaluate(() => getComputedStyle(document.querySelector(".octo-dialog__card")).cursor !== "none" && getComputedStyle(document.querySelector(".octo-dialog")).cursor !== "none"));
ok("briefing : bouton cliquable avec souris visible", await page.evaluate(() => getComputedStyle(document.querySelector(".octo-dialog .octo-btn")).cursor !== "none"));
ok("énigme : souris visible aussi sur le décor", await page.evaluate(() => getComputedStyle(document.querySelector("canvas")).cursor !== "none"));
await page.locator(".octo-dialog .octo-btn--primary").click();
await page.waitForTimeout(300);
ok("éditeur ouvert : souris visible partout", await page.evaluate(() => getComputedStyle(document.querySelector("canvas")).cursor !== "none" && getComputedStyle(document.querySelector(".octo-actions .octo-btn")).cursor !== "none"));
const goalTxt = await page.locator(".octo-panel__goal").innerText();
ok("consigne sans signes ** ni `", !/\*\*|`/.test(goalTxt), goalTxt.slice(0, 60));
await page.screenshot({ path: path.join(OUT, "_fs-editor.png") });
await page.locator(".octo-btn", { hasText: "Menu" }).click();
await page.waitForTimeout(1200);
await page.waitForFunction(() => document.documentElement.getAttribute("data-octo-scene") === "hub", null, { timeout: 8000 }).catch(() => {});
ok("retour à l'accueil : souris visible", (await cursorOf()) !== "none");
const menuBlocked = await page.evaluate(() => ["octo-dialog__card", "octo-canvas"].map((c) => { const e = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }); document.querySelector("." + c).dispatchEvent(e); return e.defaultPrevented; }));
ok("clic droit : menu du navigateur bloqué en plein écran", menuBlocked.every(Boolean), JSON.stringify(menuBlocked));
await page.screenshot({ path: path.join(OUT, "_fs-brief.png") });

// quitté par le navigateur (Échap, bouton retour) : le changement de scène suivant le remet au premier geste, sans rechargement entre-temps
const isFull = (p) => p.evaluate(() => !!document.fullscreenElement);
await page.evaluate(() => { window.__marker = 2; return document.exitFullscreen(); });
await page.waitForTimeout(1500);
ok("quitté : le jeu reste en place", await page.evaluate(() => window.__marker === 2 && !document.fullscreenElement));
await page.keyboard.press("Space"); // l'accueil lance la partie : nouvelle scène
await page.waitForFunction(() => window.OctoPlay && window.OctoPlay.current, null, { timeout: 25000 });
await page.waitForTimeout(400);
await page.keyboard.press("ArrowRight");
await page.waitForTimeout(500);
ok("scène suivante : le plein écran revient", await isFull(page));
await page.locator(".octo-gear").click();
await page.locator(".octo-set__tab", { hasText: "Affichage" }).click();
await page.locator(".octo-set__btn", { hasText: "Quitter" }).click();
await page.waitForTimeout(1800);
ok("« Quitter » : retour à la fenêtre", !(await isFull(page)));
await page.reload({ waitUntil: "load" });
await page.waitForSelector("html[data-octo-scene]", { timeout: 25000 });
await page.waitForTimeout(800);
await page.keyboard.press("ArrowRight");
await page.waitForTimeout(500);
ok("« Quitter » retenu à la visite suivante", !(await isFull(page)));
await page.locator(".octo-gear").click();
await page.locator(".octo-set__tab", { hasText: "Affichage" }).click();
await page.locator(".octo-set__btn", { hasText: "Activer" }).click();
await page.waitForTimeout(1200);
ok("« Activer » : plein écran, sans rechargement", await isFull(page) && await page.locator(".octo-set__btn", { hasText: "Quitter" }).count() === 1);

// au doigt : l'écran est plus haut que la fenêtre (barres du navigateur) ; le jeu est composé pour l'écran, le premier toucher le met en plein écran
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
for (const [name, ua, want] of [["téléphone Android", undefined, true], ["iPad", IPAD, false]]) {
  const ctx = await browser.newContext({ viewport: { width: 760, height: 300 }, screen: { width: 760, height: 360 }, isMobile: true, hasTouch: true, userAgent: ua });
  if (!want) await ctx.addInitScript(() => Object.defineProperty(navigator, "maxTouchPoints", { get: () => 5 })); // un vrai iPad en annonce 5, l'imitation 1
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(name + " : " + e.message));
  await p.goto(`http://127.0.0.1:${PORT}${BASE}`, { waitUntil: "load" });
  await p.waitForSelector('html[data-octo-scene="hub"]', { timeout: 25000 });
  const a = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".octo-hero")).getPropertyValue("--octo-aspect")));
  ok(`${name} : composé pour ${want ? "l'écran" : "la fenêtre"}`, Math.abs(a - 760 / (want ? 360 : 300)) < 0.03, String(a));
  await p.waitForTimeout(700);
  await p.touchscreen.tap(380, 108);
  await p.waitForFunction(() => window.OctoPlay && window.OctoPlay.current, null, { timeout: 25000 });
  ok(`${name} : ${want ? "premier toucher, plein écran" : "pas de plein écran automatique"}, et la partie commence`, (await isFull(p)) === want);
  await ctx.close();
}

// téléphone tenu droit : toucher l'invite met en plein écran, coucher l'appareil lance le jeu, composé pour l'écran couché, toujours en plein écran ;
// « Jouer quand même » puis coucher l'appareil : le jeu est recomposé pour ce sens
for (const stay of [false, true]) {
  const name = stay ? "« Jouer quand même » puis couché" : "tenu droit puis couché";
  const ctx = await browser.newContext({ viewport: { width: 360, height: 700 }, screen: { width: 360, height: 760 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(), c = await ctx.newCDPSession(p);
  p.on("pageerror", (e) => errs.push(name + " : " + e.message));
  await p.goto(`http://127.0.0.1:${PORT}${BASE}`, { waitUntil: "load" });
  await p.waitForSelector(".octo-rotate__stay", { timeout: 25000 });
  if (stay) { await p.locator(".octo-rotate__stay").tap(); await p.waitForSelector('html[data-octo-scene="hub"]', { timeout: 25000 }); } else await p.touchscreen.tap(180, 60);
  await p.waitForTimeout(700);
  ok(`${name} : plein écran dès le toucher`, await isFull(p));
  await c.send("Emulation.setDeviceMetricsOverride", { width: 760, height: 360, screenWidth: 760, screenHeight: 360, deviceScaleFactor: 1, mobile: true, screenOrientation: { type: "landscapePrimary", angle: 90 } });
  await p.waitForTimeout(1500);
  await p.waitForSelector('html[data-octo-scene="hub"]', { timeout: 25000 });
  const g = await p.evaluate(() => { const r = document.querySelector(".octo-canvas").getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), innerWidth, innerHeight]; });
  ok(`${name} : le jeu remplit l'écran`, Math.abs(g[0] - g[2]) < 12 && Math.abs(g[1] - g[3]) < 12, g.join("×"));
  if (stay) { await p.touchscreen.tap(380, 130); await p.waitForTimeout(700); }
  ok(`${name} : en plein écran`, await isFull(p));
  await ctx.close();
}
console.log(out.join("\n"), "\nerreurs :", errs.length ? errs : "aucune");
await browser.close(); server.close();
