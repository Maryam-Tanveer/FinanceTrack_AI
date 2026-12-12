// Downloads the backend's OpenAPI spec into openapi.json (the frontend's copy of the API contract).
// Usage: npm run api:fetch [-- <url>]   then   npm run api:generate
import { writeFile } from 'node:fs/promises';

const url = process.argv[2] ?? process.env.OPENAPI_URL ?? 'http://localhost:8787/api/openapi.json';
const response = await fetch(url);
if (!response.ok) throw new Error(`GET ${url} failed: ${response.status}`);
const spec = await response.json();
await writeFile(new URL('../openapi.json', import.meta.url), `${JSON.stringify(spec, null, 2)}\n`);
console.log(`Saved openapi.json from ${url}`);
