// ESLint: catches mistakes (unknown names, unused code). Formatting is Prettier's job, so
// eslint-config-prettier switches off every rule that would argue with it.
import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default [
  { ignores: ['dist/', '.wrangler/'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      // The game runs in the browser; __BUILD__ is the build stamp vite.config.js puts in.
      globals: { ...globals.browser, __BUILD__: 'readonly' },
    },
    rules: {
      // `const { dropped, ...rest } = x` leaves out a key on purpose.
      'no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },
  {
    // Tests, the play-through, the simulation and the build config run in Node.
    files: ['test/**', 'e2e/**', 'scripts/**', 'src/stages/test/**', '*.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['public/sw.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.serviceworker } },
  },
  prettier,
];
