import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'node_modules/', 'src/terceiros/', 'tests/saida/'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }] },
  },
  // Código que roda dentro da janela. `nativo` é a ponte criada em src/main/preload.cjs.
  {
    files: ['src/{efeitos,ia,motor,ui}/**/*.js', 'tests/*.js'],
    languageOptions: { globals: { ...globals.browser, nativo: 'readonly' } },
  },
  { files: ['src/ia/trabalhador.js'], languageOptions: { globals: globals.worker } },
  // Código que roda no Node.
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  { files: ['scripts/**', '*.mjs'], languageOptions: { globals: globals.node } },
];
