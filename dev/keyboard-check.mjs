// Le clavier du téléphone pendant une énigme : `npm run build && node dev/keyboard-check.mjs`. Il ne s'ouvre pas tout seul après l'explication ; quand on touche le code,
// l'éditeur occupe la place qui reste, la ligne à compléter est visible et sélectionnée ; ⚡ Compiler le referme sans recharger la page. (Clavier simulé : la fenêtre rétrécit.)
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
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const out = [];
await Promise.all([["telephone-couche", 720, 320, 130], ["telephone-debout", 390, 844, 480], ["tablette", 1024, 768, 400]].map(async ([name, W, H, K]) => { // K : hauteur restante, clavier ouvert
  const ok = (n, c, x = "") => { out.push(`${c ? "✓" : "✗"} ${name} : ${n} ${x}`); if (!c) process.exitCode = 1; };
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, serviceWorkers: "block" })).newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // l'écran garde sa taille, seule la fenêtre change (setViewportSize est refusé en plein écran)
  const cdp = await page.context().newCDPSession(page), height = (h) => cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: h, screenWidth: W, screenHeight: H, deviceScaleFactor: 1, mobile: true, screenOrientation: W > H ? { type: "landscapePrimary", angle: 90 } : { type: "portraitPrimary", angle: 0 } });
  await page.addInitScript(() => { localStorage.setItem("octocat-code:settings:v1", JSON.stringify({ skipAlways: true })); sessionStorage.setItem("octocat-code:droit", "1"); });
  await page.goto(`http://127.0.0.1:${server.address().port}${BASE}?unlock=all#level2`);
  await page.waitForSelector(".octo-skip", { timeout: 30000 }); await page.click(".octo-skip");
  await page.waitForSelector(".octo-dialog.is-open", { timeout: 15000 }); await page.waitForTimeout(500);
  await page.tap(".octo-dialog.is-open .octo-btn--primary"); await page.waitForTimeout(600);
  const focus = () => page.evaluate(() => document.activeElement.tagName);
  ok("le clavier ne s'ouvre pas tout seul", (await focus()) !== "TEXTAREA");
  await page.evaluate(() => { window.__same = 1; });
  await page.tap("textarea.octo-editor"); await height(K); await page.waitForTimeout(900);
  const t = await page.evaluate(() => {
    const e = document.querySelector("textarea.octo-editor"), r = e.getBoundingClientRect();
    return { w: r.width / innerWidth, top: r.top, bottom: r.bottom - innerHeight, free: [[r.x + 20, r.y + 8], [r.right - 20, r.y + 8], [r.x + 20, r.bottom - 8], [r.right - 20, r.bottom - 8]].every(([x, y]) => document.elementFromPoint(x, y) === e), sel: e.value.slice(e.selectionStart, e.selectionEnd) };
  });
  ok("clavier ouvert : éditeur entier et libre, ??? prêt à être remplacé", t.top >= 0 && t.bottom <= 0 && t.free && t.sel === "???", JSON.stringify(t));
  await page.tap(".octo-panel .octo-btn--primary"); await page.waitForTimeout(300); await height(H); await page.waitForTimeout(1600);
  ok("⚡ Compiler referme le clavier, sans recharger", (await focus()) !== "TEXTAREA" && await page.evaluate(() => window.__same === 1 && /octo-compile/.test(document.querySelector(".octo-console").textContent)));
  ok("console propre", !errors.length, errors.join(" ; "));
}));
console.log(out.join("\n")); await browser.close(); server.close();
