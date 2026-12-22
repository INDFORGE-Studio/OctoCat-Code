// Prépare tous les dessins du jeu : `node dev/atlas.mjs` — exécute les dessinateurs (dev/sprites/*.js et docs/javascripts/logo.js) dans un navigateur
// caché et range le résultat dans UNE image de 1024 × 1024, écrite avec son plan dans docs/javascripts/atlas.js (fichier produit : ne pas le modifier).
// Avant, chaque téléphone redessinait tout au démarrage et envoyait 27 fois une image de 16 Mo à sa puce graphique : un vieux téléphone s'y figeait.
// À relancer après toute modification d'un dessin (dev/tests/atlas.test.js échoue sinon). `node dev/atlas.mjs --png` écrit aussi dev/shots/atlas.png.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { sources, sourcesHash } from "./atlas-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SIZE = 1024, GAP = 1; // 1024 : toutes les puces graphiques l'acceptent ; GAP : jamais deux dessins collés
const browser = await chromium.launch();
const page = await browser.newPage();
for (const f of sources) await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, f), "utf8") });
const out = await page.evaluate(({ SIZE, GAP }) => {
  const S = window.OctoSprites, list = new Map();
  const k = { loadSprite: (name, canvas, opt) => { list.delete(name); list.set(name, { canvas, opt: opt || {} }); } }; // même nom deux fois (« moon ») : le dernier gagne, comme dans KAPLAY
  S.registerAll(k); S.registerRun(k); S.registerWorlds(k); S.registerSpace(k); S.registerGrange(k); window.OctoLogo.register(k);

  // un petit carré blanc : KAPLAY y puise la couleur unie de ses rectangles, qui partent ainsi avec les dessins en un seul envoi (dev/kaplay-rapide.cjs)
  const blank = document.createElement("canvas"); blank.width = blank.height = 4; blank.getContext("2d").fillStyle = "#fff"; blank.getContext("2d").fillRect(0, 0, 4, 4);
  list.set("(blanc)", { canvas: blank, opt: {} });

  // rangement « ligne d'horizon » : chaque dessin (du plus haut au plus bas) se pose à l'endroit le plus haut possible
  const atlas = document.createElement("canvas"); atlas.width = SIZE; atlas.height = SIZE;
  const ctx = atlas.getContext("2d"), skyline = new Array(SIZE).fill(0), sprites = {};
  const order = [...list].sort((a, b) => b[1].canvas.height - a[1].canvas.height || b[1].canvas.width - a[1].canvas.width || (a[0] < b[0] ? -1 : 1));
  for (const [name, s] of order) {
    const w = s.canvas.width, h = s.canvas.height; let best = null;
    for (let x = 0; x + w <= SIZE; x++) {
      let y = 0; for (let i = x; i < Math.min(SIZE, x + w + GAP); i++) if (skyline[i] > y) y = skyline[i];
      if (y + h <= SIZE && (!best || y < best.y)) best = { x, y };
    }
    if (!best) throw new Error("atlas plein : " + name);
    for (let i = best.x; i < Math.min(SIZE, best.x + w + GAP); i++) skyline[i] = best.y + h + GAP;
    ctx.drawImage(s.canvas, best.x, best.y);
    const extra = Object.keys(s.opt).filter((o) => o !== "sliceX" && o !== "anims");
    if (extra.length) throw new Error("option de sprite inconnue : " + name + " " + extra);
    sprites[name] = [best.x, best.y, w, h, s.opt.sliceX || 1].concat(s.opt.anims ? [s.opt.anims] : []);
  }
  const white = sprites["(blanc)"]; delete sprites["(blanc)"];
  return {
    white: [(white[0] + 2) / SIZE, (white[1] + 2) / SIZE],
    pixels: (() => { const d = ctx.getImageData(0, 0, SIZE, SIZE).data; let s = ""; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode.apply(null, d.subarray(i, i + 32768)); return btoa(s); })(), sprites,
    data: { palette: S.palette, cities: S.cities, cityMeta: S.cityMeta, worldSprites: S.worldSprites, grange: { treeBulbs: S.grange.treeBulbs, treeFrom: S.grange.treeFrom, signBulbs: S.grange.signBulbs, swagBulbs: S.grange.swagBulbs } }, // ce que le jeu lit encore des dessinateurs
    used: Math.max(...skyline)
  };
}, { SIZE, GAP });
await browser.close();

/** PNG sans filtre, compression maximale : pour du pixel art, bien plus léger que celui du navigateur. */
function png(rgba, size) {
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), crc = Buffer.alloc(4); len.writeUInt32BE(data.length); crc.writeUInt32BE(zlib.crc32(b)); return Buffer.concat([len, b, crc]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 6, 0, 0, 0], 8);
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(rows, { level: 9, memLevel: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
const image = png(Buffer.from(out.pixels, "base64"), SIZE);

const names = Object.keys(out.sprites).sort();
fs.writeFileSync(path.join(ROOT, "docs/javascripts/atlas.js"),
  `/* Fichier produit par dev/atlas.mjs : ne pas modifier à la main. Tous les dessins du jeu dans une image ; sprites : nom -> [x, y, largeur, hauteur, nombre d'images, animations]. */\n` +
  `window.OctoAtlas = {\n  from: "${sourcesHash()}",\n  size: ${SIZE},\n  white: ${JSON.stringify(out.white)},\n  data: ${JSON.stringify(out.data)},\n  sprites: {\n` +
  names.map((n) => `    ${JSON.stringify(n)}: ${JSON.stringify(out.sprites[n])}`).join(",\n") + `\n  },\n  src: "data:image/png;base64,${image.toString("base64")}"\n};\n`);
if (process.argv.includes("--png")) { fs.mkdirSync(path.join(ROOT, "dev/shots"), { recursive: true }); fs.writeFileSync(path.join(ROOT, "dev/shots/atlas.png"), image); }
console.log(`${names.length} dessins, rempli jusqu'à ${out.used} / ${SIZE}, image de ${Math.round(image.length / 1024)} Ko`);
