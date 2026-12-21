// Convertit KAPLAY (dev/vendor/, fichier d'origine) en JavaScript plus ancien pour les vieux téléphones et tablettes, sans rien changer d'autre.
// À relancer seulement si la version de KAPLAY change : node dev/kaplay-es2017.cjs <chemin de typescript.js> (celui de n'importe quel éditeur de code convient).
// L'original demande iOS 16.4 (« look-behind » : erreur de syntaxe avant, donc aucun jeu) et Chrome 92 ; le résultat vise iOS 12 et Chrome 69.
const fs = require("node:fs"), path = require("node:path");
const ts = require(path.resolve(process.argv[2]));
const IN = path.join(__dirname, "vendor", "kaplay-3001.0.19.js"), OUT = path.join(__dirname, "..", "docs", "javascripts", "vendor", "kaplay-3001.0.19-es2017.js");
let code = fs.readFileSync(IN, "utf8");
for (const [a, b] of [
  ['.replaceAll(/(?<!\\\\)\\[/g,"\\\\[")', '.replace(/(^|[^\\\\])\\[/g,"$1\\\\[")'],
  ["p.at(-1)", "p[p.length-1]"]
]) {
  if (code.split(a).length !== 2) throw new Error("KAPLAY a changé, à revoir : " + a);
  code = code.replace(a, () => b);
}
const out = ts.transpileModule(code, { reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.None, allowJs: true, removeComments: false, useDefineForClassFields: false, alwaysStrict: false, newLine: ts.NewLineKind.LineFeed } });
if (out.diagnostics.length) throw new Error(out.diagnostics.map((d) => d.messageText).join("\n"));
fs.writeFileSync(OUT, out.outputText);
console.log("TypeScript", ts.version, ":", code.length, "->", out.outputText.length, "caractères");
