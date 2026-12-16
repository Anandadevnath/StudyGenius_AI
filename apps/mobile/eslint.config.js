// eslint.config.js — flat config for the StudyGenius AI Expo app.
// Uses eslint-config-expo (SDK-aligned). Extend as the codebase grows.
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'node_modules/*', '.expo/*'],
  },
  {
    // These React Compiler hints flag the standard Animated.Value-in-useRef pattern.
    // The app does not use the React Compiler, so they are switched off.
    rules: {
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/globals': 'off',
    },
  },
  {
    files: ['**/__tests__/**/*.js', '**/*.test.js', 'jest.config.js'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
  },
]);
