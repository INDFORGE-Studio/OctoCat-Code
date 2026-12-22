// Le jeu sur une télé, avec la télécommande : `node dev/tv-check.mjs` (après `npm run build`), environ une minute.
//  - fleches  : tout aux flèches et OK, touches envoyées SANS nom (ni `code` ni `key`, seulement un numéro, comme beaucoup de télés) ;
//  - pointeur : tout au pointeur (télécommande LG), sans une seule touche ;
//  - favori   : adresse #grange ouverte directement, télé Samsung et LG reconnues à leur navigateur, touche Retour de chaque marque ;
//  - clavier  : un ordinateur ordinaire (non reconnu comme télé) garde ses habitudes, et les flèches y choisissent aussi les boutons.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = path.join(ROOT, "site"), OUT = path.join(ROOT, "dev", "shots"), BASE = "/OctoCat-Code/";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json" };
fs.mkdirSync(OUT, { recursive: true });
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let f = p.startsWith(BASE) ? path.join(SITE, p.slice(BASE.length)) : "";
  if (f && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!f || !fs.existsSync(f)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const URL_BASE = `http://127.0.0.1:${server.address().port}${BASE}`;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [], fails = [];
const LEFT = 37, UP = 38, RIGHT = 39, DOWN = 40, OK = 13, BACK_SAMSUNG = 10009, BACK_LG = 461;
const TIZEN = "Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 76.0.3809.146/6.0 TV Safari/537.36";
const WEBOS = "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.3945.79 Safari/537.36 WebAppManager";

async function open(label, address, userAgent) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, userAgent });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  page.on("pageerror", (e) => errors.push(label + " : " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(label + " console : " + m.text()); });
  await page.addInitScript(() => window.addEventListener("keydown", (e) => { (window.__raw = window.__raw || []).push(e.keyCode + "|" + e.code + "|" + e.key); }, true)); // avant compat.js : la touche telle qu'elle arrive
  await page.goto(URL_BASE + address, { waitUntil: "load" });
  await page.waitForSelector("html[data-octo-scene]", { timeout: 25000 });
  await page.waitForTimeout(1300);
  const T = {
    page, ctx, label,
    check(ok, msg, more) { if (!ok) fails.push(label + " : " + msg); console.log((ok ? "ok    " : "ECHEC ") + label + " : " + msg + (more !== undefined && !ok ? " — " + more : "")); },
    wait: (ms) => page.waitForTimeout(ms),
    scene: () => page.evaluate(() => document.documentElement.getAttribute("data-octo-scene")),
    pts: () => page.evaluate(() => window.OctoGrange.points && window.OctoGrange.points()),
    focus: () => page.evaluate(() => { const a = document.activeElement; return a ? (a.tagName === "CANVAS" ? "CANVAS" : (a.textContent || a.getAttribute("aria-label") || a.tagName).trim()) : ""; }),
    shot: (n) => page.screenshot({ path: path.join(OUT, `tv-${label}-${n}.png`) }),
    down: (vk) => cdp.send("Input.dispatchKeyEvent", { type: vk === OK ? "keyDown" : "rawKeyDown", windowsVirtualKeyCode: vk, ...(vk === OK ? { text: "\r" } : {}) }), // sans `code` ni `key`
    up: (vk) => cdp.send("Input.dispatchKeyEvent", { type: "keyUp", windowsVirtualKeyCode: vk }),
    async press(vk, after = 250) { await T.down(vk); await T.wait(60); await T.up(vk); await T.wait(after); },
    async until(fn, ms = 12000) { const end = Date.now() + ms; let v; while (!(v = await fn()) && Date.now() < end) await T.wait(80); return v; },
    /** Tient une flèche jusqu'à ce qu'OctoCat soit à la hauteur voulue. */
    async walkTo(x, near = 14) {
      const at = (await T.pts()).octo.x; if (Math.abs(at - x) < near) return;
      const vk = at < x ? RIGHT : LEFT; await T.down(vk);
      await T.until(async () => { const o = (await T.pts()).octo.x; return vk === RIGHT ? o > x - near : o < x + near; }, 9000);
      await T.up(vk); await T.wait(150);
    }
  };
  return T;
}
const inGrange = (T) => T.until(async () => (await T.scene()) === "grange" && (await T.pts()), 9000);
const inHub = (T) => T.until(async () => (await T.scene()) === "hub", 9000);

async function arrows() {
  const T = await open("fleches", "?tv=1"), { check, press, pts } = T;
  const url = T.page.url();
  check(await T.page.evaluate(() => window.OctoTV && document.documentElement.classList.contains("octo-tv")), "?tv=1 : le jeu se sait sur une télé");
  check(/GRANGE/.test(await T.focus()), "à l'accueil, LA GRANGE est déjà choisie", await T.focus());
  await T.shot("1-accueil");
  await press(LEFT); const other = await T.focus();
  check(!/GRANGE/.test(other) && other !== "CANVAS", "les flèches passent à un autre bouton", other);
  const raw = await T.page.evaluate(() => window.__raw[0]);
  check(/^37\|\|(Unidentified)?$/.test(raw), "la touche arrive bien sans nom", raw);
  // depuis n'importe quel bouton, on retrouve la grange
  for (let i = 0; i < 6 && !/GRANGE/.test(await T.focus()); i++) await press(i % 2 ? DOWN : RIGHT);
  check(/GRANGE/.test(await T.focus()), "et reviennent à LA GRANGE", await T.focus());
  // ⚙ et « ? » : ouvrir, parcourir, fermer
  const reach = async (sel) => { // tous les boutons s'atteignent aux flèches : on va vers celui-ci pas à pas
    const seen = new Set();
    for (let i = 0; i < 14; i++) {
      const d = await T.page.evaluate((s) => { const a = document.activeElement.getBoundingClientRect(), n = document.querySelector(s), b = n.getBoundingClientRect(); return document.activeElement === n ? null : [(b.left + b.right - a.left - a.right) / 2, (b.top + b.bottom - a.top - a.bottom) / 2]; }, sel);
      if (!d) return true;
      const order = Math.abs(d[0]) > Math.abs(d[1]) ? [d[0] < 0 ? LEFT : RIGHT, d[1] < 0 ? UP : DOWN] : [d[1] < 0 ? UP : DOWN, d[0] < 0 ? LEFT : RIGHT], here = await T.page.evaluate(() => [...document.querySelectorAll("button, a, input")].indexOf(document.activeElement)); // pas le texte : tous les ✕ se ressemblent
      await press(seen.has(here) ? order[1] : order[0], 90); seen.add(here);
    }
    return false;
  };
  check(await reach(".octo-gear"), "le bouton ⚙ s'atteint aux flèches", await T.focus());
  await press(OK, 500);
  check(await T.page.evaluate(() => window.OctoSettings.isOpen()), "OK ouvre ⚙");
  await press(DOWN); await press(RIGHT); await press(DOWN);
  check(await T.page.evaluate(() => !!document.activeElement.closest(".octo-set.is-open")), "les flèches restent dans le menu ⚙", await T.focus());
  await T.shot("2-reglages");
  await press(BACK_SAMSUNG, 400);
  check(!(await T.page.evaluate(() => window.OctoSettings.isOpen())) && (await T.scene()) === "hub", "Retour ferme ⚙ et reste à l'accueil");
  await press(RIGHT); check(await reach(".octo-luciole-btn, [aria-label='Aide de LUCIOLE']"), "le bouton « ? » s'atteint aux flèches", await T.focus());
  await press(OK, 500);
  check(await T.page.evaluate(() => window.OctoLuciole.isOpen()), "OK ouvre l'aide « ? »");
  await press(DOWN); await press(DOWN); const topic = await T.focus();
  await press(OK, 400);
  check(await T.page.evaluate(() => window.OctoLuciole.isOpen()), "une rubrique s'ouvre avec OK (" + topic + ")");
  await press(BACK_LG, 400);
  check(!(await T.page.evaluate(() => window.OctoLuciole.isOpen())), "Retour ferme l'aide");
  // la grange, d'un seul OK
  await press(DOWN); await reach(".octo-grange-btn");
  await press(OK);
  check(await inGrange(T), "OK entre dans la grange");
  await T.wait(900); await T.shot("3-grange");
  let p = await pts();
  check(p.dressed === 0, "le sapin n'est pas encore décoré");
  // Maman fait décorer le sapin
  await T.walkTo(p.mom.x); await press(OK, 300);
  check(await T.until(async () => (await pts()).decorating, 2000), "OK devant Maman : « AU TRAVAIL ! »");
  check(await T.until(async () => (await pts()).dressed === 3), "le sapin est décoré");
  await T.until(async () => !(await pts()).decorating);
  p = await pts();
  await T.walkTo(p.tree.x, 40); await press(OK, 200); check(!(await pts()).card, "OK devant le sapin : les cadeaux d'abord");
  await T.walkTo(p.cat.x); await press(OK, 60); check(await T.until(async () => (await pts()).frames.hop > 0, 900), "OK devant le chat : il sursaute");
  await press(UP, 200);
  for (let n = 0; n < 3; n++) {
    await T.walkTo(p.gifts[n].x); await press(OK, 500);
    check((await pts()).card, "OK ouvre le cadeau de " + p.gifts[n].id);
    if (!n) await T.shot("4-cadeau");
    await press(OK, 300); check(!(await pts()).card, "OK referme la carte");
  }
  check(await T.until(async () => (await pts()).card), "la lettre du Père Noël arrive");
  await T.shot("5-lettre");
  await T.wait(500); await press(OK, 700); check((await pts()).card, "OK : le mot de tonton");
  await press(OK, 400); check(!(await pts()).card, "OK : la grange");
  // sortir : bas = RETOUR, haut = on retourne jouer, OK = accueil
  await press(DOWN); check(/RETOUR/.test(await T.focus()), "la flèche du bas choisit RETOUR", await T.focus());
  await T.shot("6-retour");
  await press(UP); check((await T.focus()) === "CANVAS", "la flèche du haut rend la main au jeu", await T.focus());
  const x0 = (await pts()).octo.x; await T.down(x0 > 640 ? LEFT : RIGHT); await T.wait(600); await T.up(x0 > 640 ? LEFT : RIGHT);
  check(Math.abs((await pts()).octo.x - x0) > 20, "et OctoCat marche de nouveau");
  await press(DOWN); await press(OK); check(await inHub(T), "OK sur RETOUR ramène à l'accueil");
  await T.wait(1000); check(/GRANGE/.test(await T.focus()), "LA GRANGE est de nouveau choisie", await T.focus());
  // tout remettre à neuf, à la télécommande : ⚙, onglet Jeu, « Recommencer le jeu à zéro »
  check(await reach(".octo-gear"), "⚙ de nouveau"); await press(OK, 500);
  await press(LEFT); check(/Jeu/.test(await T.focus()), "⚙ : du ✕, la flèche gauche va aux onglets", await T.focus());
  check(await reach('.octo-set__tab[data-tab="game"]'), "l'onglet Jeu s'atteint aux flèches", await T.focus()); await press(OK, 400);
  check(await reach(".octo-set__btn--danger"), "« Recommencer le jeu à zéro » s'atteint aux flèches", await T.focus()); await press(OK, 400);
  await T.shot("7-zero");
  check(/tout effacer/.test(await T.page.locator(".octo-set__btn--danger").innerText()) && await reach(".octo-set__btn--danger"), "« Oui, tout effacer » aussi", await T.focus());
  await T.page.evaluate(() => { window.__old = 1; }); await press(OK, 300);
  await T.until(() => T.page.evaluate(() => !window.__old && document.documentElement.getAttribute("data-octo-scene") === "hub").catch(() => false), 20000); await T.wait(1300);
  check(await T.page.evaluate(() => window.OctoTV) && /GRANGE/.test(await T.focus()), "page rechargée : toujours une télé, LA GRANGE choisie d'avance", await T.focus());
  await reach(".octo-grange-btn"); await press(OK); await inGrange(T); await T.wait(600);
  p = await pts(); check(p.dressed === 0 && p.gifts.every((g) => !g.open), "remise à zéro : cadeaux refermés, sapin à décorer");
  await press(DOWN); await press(OK); await inHub(T); await T.wait(1000);
  // les touches Retour des deux marques, et la « page précédente » des télés qui ne transmettent pas la touche
  for (const [name, vk] of [["Samsung", BACK_SAMSUNG], ["LG", BACK_LG]]) {
    await press(OK); await inGrange(T); await T.wait(700); await press(vk);
    check(await inHub(T) && T.page.url().startsWith(url.split("?")[0]), "Retour " + name + " : de la grange à l'accueil"); await T.wait(1000);
  }
  await press(OK); await inGrange(T); await T.wait(500); await T.page.goBack().catch(() => {});
  check(await inHub(T) && T.page.url().startsWith(url.split("?")[0]), "« page précédente » : l'accueil, pas la sortie du jeu", T.page.url());
  await T.ctx.close();
}

async function pointer() {
  const T = await open("pointeur", "", WEBOS), { check, pts } = T, mouse = T.page.mouse;
  const click = async (q) => { await mouse.move(q.x, q.y); await mouse.click(q.x, q.y); await T.wait(200); };
  check(await T.page.evaluate(() => window.OctoTV === true), "télé LG reconnue");
  await click(await T.page.evaluate(() => window.OctoGrange.housePoint()));
  check(await inGrange(T), "un clic sur la maison ouvre la grange");
  await T.wait(800);
  check(await T.page.evaluate(() => getComputedStyle(document.querySelector("canvas")).cursor !== "none"), "le pointeur reste visible");
  let p = await pts();
  await click(p.tree); await T.until(async () => Math.abs((await pts()).octo.x - p.tree.x) < 260);
  check((await pts()).dressed === 0, "un clic sur le sapin : il faut demander à Maman");
  // sans Maman : les trois cadeaux d'abord, elle décore d'elle-même avant la lettre
  for (let n = 0; n < 3; n++) {
    await click(p.gifts[n]);
    check(await T.until(async () => (await pts()).card), "un clic ouvre le cadeau de " + p.gifts[n].id);
    await T.wait(450); await click({ x: 640, y: 360 }); check(!(await pts()).card, "un clic referme la carte");
  }
  check(await T.until(async () => (await pts()).decorating, 4000), "après le 3e cadeau, Maman fait décorer le sapin toute seule");
  check(await T.until(async () => (await pts()).card, 16000), "puis vient la lettre du Père Noël");
  check((await pts()).dressed === 3, "le sapin est décoré avant la lettre");
  await T.wait(450); await click({ x: 640, y: 360 }); await T.wait(500); check((await pts()).card, "un clic : le mot de tonton"); await click({ x: 640, y: 360 });
  p = await pts(); await click(p.cat); check((await pts()).frames.hop > 0, "un clic sur le chat : il sursaute");
  const back = await T.page.getByRole("button", { name: /retourner/i }).boundingBox(); await click({ x: back.x + back.width / 2, y: back.y + back.height / 2 });
  check(await inHub(T), "un clic sur RETOUR : l'accueil");
  await T.ctx.close();
}

async function favourite() {
  const T = await open("favori", "#grange", TIZEN), { check, press } = T;
  check(await T.page.evaluate(() => window.OctoTV === true), "télé Samsung reconnue");
  check(await inGrange(T), "l'adresse #grange ouvre directement la grange");
  const x0 = (await T.pts()).octo.x; await T.down(LEFT); await T.wait(700); await T.up(LEFT);
  check((await T.pts()).octo.x < x0 - 20, "la première flèche fait déjà marcher OctoCat");
  await T.page.reload({ waitUntil: "load" }); check(await inGrange(T), "rechargée, la page reste dans la grange");
  await T.wait(500); await press(BACK_SAMSUNG); check(await inHub(T), "Retour : l'accueil");
  await T.wait(1000); await press(OK); check(await inGrange(T), "OK : la grange");
  await T.ctx.close();
}

async function computer() {
  const T = await open("clavier", ""), { check } = T, key = (k) => T.page.keyboard.press(k).then(() => T.wait(250));
  check(await T.page.evaluate(() => window.OctoTV === false), "un ordinateur n'est pas pris pour une télé");
  check((await T.focus()) === "CANVAS", "le clavier est au jeu, aucun bouton choisi d'avance", await T.focus());
  await key("ArrowRight"); check((await T.focus()) !== "CANVAS", "une flèche choisit un bouton", await T.focus());
  await T.page.evaluate(() => { const c = document.querySelector("canvas"); c.focus(); });
  await key("Space"); check(await T.until(async () => /^(run|level)/.test(await T.scene()), 25000), "Espace lance la partie");
  await T.wait(1200); const f = await T.focus(); await key("ArrowRight"); await key("ArrowDown");
  check((await T.focus()) === f, "en jeu, les flèches ne vont plus aux boutons", f + " -> " + await T.focus());
  await T.ctx.close();
}

const all = { fleches: arrows, pointeur: pointer, favori: favourite, clavier: computer }, pick = process.argv.slice(2);
const run = (names) => names.filter((n) => !pick.length || pick.includes(n)).reduce((p, n) => p.then(() => all[n]()).catch((e) => { fails.push(n + " : " + e.message); console.log("ECHEC " + n + " : " + e.message); }), Promise.resolve());
await Promise.all([run(["fleches"]), run(["pointeur", "favori", "clavier"])]); // deux télés à la fois
if (errors.length) { fails.push("console"); console.log("ECHEC console : " + errors.slice(0, 4).join(" | ")); } else console.log("ok    console propre");
await browser.close(); server.close();
if (fails.length) { console.log("\n" + fails.length + " échec(s)"); process.exit(1); }
console.log("\ntélé : tout est bon");
