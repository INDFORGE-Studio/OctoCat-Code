// Vieux téléphones et tablettes : tout le code publié doit pouvoir être LU par un navigateur de 2018-2019 (une seule écriture trop récente = aucun jeu).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "acorn";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/javascripts");
const files = [...fs.readdirSync(ROOT), ...fs.readdirSync(path.join(ROOT, "vendor")).map((f) => "vendor/" + f)].filter((f) => f.endsWith(".js"));
test("le code du jeu se lit sur un vieux navigateur (ES2019)", () => {
  assert.ok(files.length > 40);
  files.forEach((f) => assert.doesNotThrow(() => parse(fs.readFileSync(path.join(ROOT, f), "utf8"), { ecmaVersion: 2019 }), f));
});
