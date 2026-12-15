'use strict';
// PreToolUse: block edits to secrets, the lockfile and Firestore/Storage rules.
let raw = '';
process.stdin.on('data', (d) => (raw += d));
process.stdin.on('end', () => {
  let file = '';
  try {
    file = JSON.parse(raw).tool_input?.file_path || '';
  } catch {
    return;
  }
  const isEnvTemplate = /\.env\.example$/.test(file);
  const blocked =
    (/(^|\/)\.env(\.|$)/.test(file) && !isEnvTemplate) ||
    /(^|\/)package-lock\.json$/.test(file) ||
    /(^|\/)(firestore|storage)\.rules$/.test(file);
  if (blocked) {
    process.stderr.write(
      `Blocked: ${file} is protected (secrets, lockfile or security rules). Ask the user to edit it or approve.\n`,
    );
    process.exit(2);
  }
});
