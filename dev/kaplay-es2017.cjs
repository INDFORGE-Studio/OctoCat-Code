// Convertit KAPLAY (dev/vendor/, fichier d'origine) en JavaScript plus ancien pour les vieux téléphones et tablettes, et l'allège pour leur puce graphique.
// À relancer seulement si la version de KAPLAY change : node dev/kaplay-es2017.cjs <chemin de typescript.js> (celui de n'importe quel éditeur de code convient).
// L'original demande iOS 16.4 (« look-behind » : erreur de syntaxe avant, donc aucun jeu) et Chrome 92 ; le résultat vise iOS 12 et Chrome 69.
const fs = require("node:fs"), path = require("node:path");
const ts = require(path.resolve(process.argv[2]));
const IN = path.join(__dirname, "vendor", "kaplay-3001.0.19.js"), OUT = path.join(__dirname, "..", "docs", "javascripts", "vendor", "kaplay-3001.0.19-es2017.js");
let code = fs.readFileSync(IN, "utf8");
for (const [a, b] of [
  ['.replaceAll(/(?<!\\\\)\\[/g,"\\\\[")', '.replace(/(^|[^\\\\])\\[/g,"$1\\\\[")'],
  ["p.at(-1)", "p[p.length-1]"],
  // Mémoire graphique : nos dessins ont leur propre image (sprites.js) ; le rangeur de KAPLAY ne garde que ses deux petits dessins, et les lettres tiennent dans 1024.
  ["packer:new Nn(t,2048,2048,e)", "packer:new Nn(t,256,256,e)"],
  ["new Ve(a.gfx.ggl,2048,2048,{filter:R.filter})", "new Ve(a.gfx.ggl,1024,1024,{filter:R.filter})"],
  ["V.cursor.x+G>2048&&(", "V.cursor.x+G>1024&&("],
  ["V.cursor.y>2048))throw", "V.cursor.y+M>1024))throw"],
  // KAPLAY dessine dans son propre tampon puis le recopie : l'écran lui-même n'a besoin ni de lissage, ni de profondeur, ni de transparence, ni d'être conservé.
  ["{antialias:!0,depth:!0,stencil:!0,alpha:!0,preserveDrawingBuffer:!0}", "{antialias:!1,depth:!1,stencil:!1,alpha:!1,preserveDrawingBuffer:!1}"],
  // Sur PowerVR (Huawei Y6, vieux iPad…), « mediump » n'a que 10 bits : au-delà de 512, on lit le pixel d'à côté. Seule la position dans l'image a besoin de plus.
  ["precision mediump float;\n\nvarying vec2 v_pos;\nvarying vec2 v_uv;", "precision mediump float;\n\nvarying vec2 v_pos;\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nvarying highp vec2 v_uv;\n#else\nvarying vec2 v_uv;\n#endif"]
]) {
  if (code.split(a).length !== 2) throw new Error("KAPLAY a changé, à revoir : " + a);
  code = code.replace(a, () => b);
}
const out = ts.transpileModule(code, { reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.None, allowJs: true, removeComments: false, useDefineForClassFields: false, alwaysStrict: false, newLine: ts.NewLineKind.LineFeed } });
if (out.diagnostics.length) throw new Error(out.diagnostics.map((d) => d.messageText).join("\n"));
fs.writeFileSync(OUT, out.outputText);
console.log("TypeScript", ts.version, ":", code.length, "->", out.outputText.length, "caractères");
