// Les dessinateurs, dans l'ordre où ils se chargent, et leur empreinte (dev/atlas.mjs l'écrit dans atlas.js, dev/tests/atlas.test.js la compare).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const sources = ["dev/sprites/sprites.js", "dev/sprites/sprites-run.js", "dev/sprites/sprites-worlds.js", "dev/sprites/sprites-space.js", "dev/sprites/sprites-grange-deco.js", "dev/sprites/sprites-grange.js", "docs/javascripts/logo.js"];
export function sourcesHash() {
  const h = crypto.createHash("sha256");
  for (const f of sources) h.update(fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n/g, "\n"));
  return h.digest("hex").slice(0, 16);
}
