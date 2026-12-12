/**
 * Pre-commit checks. Each project is linted and formatted with its own tooling.
 * Generated code is skipped. frontend/ has its own lint-staged.config.mjs, which runs from there.
 */
const BACKEND_SKIPPED = /\/backend\/(src\/legacy|src\/generated|scripts)\/|package-lock\.json$/;

const quote = (files) => files.map((file) => JSON.stringify(file)).join(' ');
const backendFiles = (files) => files.filter((file) => !BACKEND_SKIPPED.test(file));

const inBackend = (command) => (files) => {
  const targets = backendFiles(files);
  return targets.length ? [`npm --prefix backend exec -- ${command} ${quote(targets)}`] : [];
};

export default {
  'backend/**/*.ts': inBackend('eslint --fix'),
  'backend/**/*.{ts,js,mjs,json,md}': inBackend('prettier --write --ignore-unknown'),
};
