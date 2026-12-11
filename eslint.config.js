import js from '@eslint/js';
import globals from 'globals';

export default [
  {ignores: ['dist/**', 'dist-artifact/**', 'dist-pwa/**', 'legacy/**', 'node_modules/**']},
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: {ecmaVersion: 'latest', sourceType: 'module', globals: {...globals.browser}},
    rules: {'no-unused-vars': 'warn', 'no-empty': 'off', 'no-control-regex': 'off', 'no-useless-escape': 'off', 'no-cond-assign': 'off'},
  },
  {files: ['*.config.js'], languageOptions: {sourceType: 'module', globals: {...globals.node}}},
];
