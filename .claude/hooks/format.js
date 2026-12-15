'use strict';
// PostToolUse: run Prettier on the edited file. Failures never block the edit.
const { spawnSync } = require('child_process');
let raw = '';
process.stdin.on('data', (d) => (raw += d));
process.stdin.on('end', () => {
  try {
    const file = JSON.parse(raw).tool_input?.file_path;
    if (!file || /node_modules/.test(file)) return;
    spawnSync('npx', ['--no-install', 'prettier', '--write', '--ignore-unknown', file], {
      cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(),
      stdio: 'ignore',
    });
  } catch {
    /* ignore */
  }
});
