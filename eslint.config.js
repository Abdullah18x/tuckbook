const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', '.expo/*'] },
  // TypeScript already checks these, and the rule misreads some compiled Expo enums.
  { files: ['**/*.{ts,tsx}'], rules: { 'import/namespace': 'off' } },
]);
