import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["config.js", "treinos/app-config.js"] },
  {
    files: ["**/*.js"],
    languageOptions: { globals: globals.browser },
    rules: { "no-undef": "error", "no-unreachable": "error", "no-dupe-keys": "error" },
  },
  {
    files: [
      "tests/**/*.js",
      "prototypes/**/*.js",
      "modules/**/*.js",
      "shared/**/*.js",
      "**/*.example.js",
      "eslint.config.js",
    ],
    rules: js.configs.recommended.rules,
  },
];
