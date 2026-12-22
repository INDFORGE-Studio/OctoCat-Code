// L'image unique des dessins (atlas.js, produite par dev/atlas.mjs) : à jour, et complète.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { sourcesHash } from "../atlas-sources.mjs";

const JS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/javascripts");
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(JS, "atlas.js"), "utf8"), ctx, { filename: "atlas.js" });
const A = ctx.window.OctoAtlas;

test("atlas : fabriqué à partir des dessins actuels (sinon : node dev/atlas.mjs)", () => {
  assert.equal(A.from, sourcesHash());
});

test("atlas : chaque dessin tient dans l'image, sans en recouvrir un autre", () => {
  const seen = new Uint8Array(A.size * A.size);
  for (const [name, [x, y, w, h]] of Object.entries(A.sprites)) {
    assert.ok(x >= 0 && y >= 0 && x + w <= A.size && y + h <= A.size, `${name} dépasse`);
    for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) { assert.equal(seen[r * A.size + c], 0, `${name} recouvre un autre dessin`); seen[r * A.size + c] = 1; }
  }
});

test("atlas : chaque dessin demandé par le jeu existe", () => {
  const missing = [];
  for (const f of fs.readdirSync(JS).filter((n) => n.endsWith(".js") && n !== "atlas.js")) {
    for (const m of fs.readFileSync(path.join(JS, f), "utf8").matchAll(/\bk\.sprite\("([^"]+)"\s*[,)]/g)) if (!A.sprites[m[1]]) missing.push(`${f} : ${m[1]}`);
  }
  assert.deepEqual(missing, []);
});
