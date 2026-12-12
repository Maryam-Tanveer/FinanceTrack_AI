/** Pre-commit checks for the web app. Runs from frontend/ so its own ESLint and Prettier setup apply. */
const SKIPPED = /(src\/routeTree\.gen\.ts|src\/lib\/api-schema\.d\.ts|openapi\.json|package-lock\.json)$/;

const quote = (files) => files.map((file) => JSON.stringify(file)).join(' ');
const run = (command) => (files) => {
  const targets = files.filter((file) => !SKIPPED.test(file));
  return targets.length ? [`${command} ${quote(targets)}`] : [];
};

export default {
  '*.{ts,tsx}': run('eslint --fix'),
  '*.{ts,tsx,js,mjs,json,md,css,html}': run('prettier --write --ignore-unknown'),
};
