import js from "@eslint/js";
import globals from "globals";

// Le code du joueur n'est JAMAIS exécuté : toute forme d'eval est une erreur.
const noEval = { "no-eval": "error", "no-implied-eval": "error", "no-new-func": "error" };

export default [
  { ignores: ["docs/javascripts/vendor/**", "dev/vendor/**", "site/**", "node_modules/**", "dev/shots/**", "dev/tmp_diag/**"] },
  js.configs.recommended,
  {
    files: ["docs/javascripts/**/*.js", "dev/sprites/*.js"],
    languageOptions: {
      sourceType: "script",
      globals: { ...globals.browser, kaplay: "readonly", OctoProgress: "writable", OctoSprites: "writable", OctoAtlas: "readonly", OctoScenery: "writable", OctoPuzzle: "writable", OctoPlay: "writable", OctoSim: "writable", OctoFX: "writable", OctoMusic: "writable", gameEngine: "writable" }
    },
    rules: { ...noEval, "no-unused-vars": ["warn", { args: "none" }] }
  },
  {
    files: ["docs/sw.js"],
    languageOptions: { sourceType: "script", globals: globals.serviceworker },
    rules: noEval
  },
  {
    files: ["dev/**/*.mjs", "dev/**/*.cjs", "dev/**/*.js", "eslint.config.js"],
    ignores: ["dev/sprites/*.js"],
    languageOptions: { sourceType: "module", globals: { ...globals.node, ...globals.browser } },
    rules: noEval
  }
];
