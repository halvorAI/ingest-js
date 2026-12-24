// Keeps the copied ape-schema fixtures in step with https://github.com/halvorAI/ape-schema.
//   npm run sync-conformance                     downloads them from ape-schema main
//   npm run sync-conformance -- --check          only compares; exits 1 if any file differs
//   npm run sync-conformance -- --ref <commit>   uses that commit, tag or branch
// Not part of `npm test`, which stays offline.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: { check: { type: 'boolean', default: false }, ref: { type: 'string', default: 'main' } },
});
const files = {
  'events.json': 'conformance/events.json',
  'jcs-vectors.json': 'conformance/jcs-vectors.json',
  'sign-vector.json': 'sign-vector.json',
};
const lf = (text) => text.replace(/\r\n/g, '\n');

// Download everything first, so a failed download never leaves half the files updated.
const upstream = await Promise.all(
  Object.keys(files).map(async (name) => {
    const url = `https://raw.githubusercontent.com/halvorAI/ape-schema/${values.ref}/conformance/${name}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const text = lf(await res.text());
    JSON.parse(text);
    return [files[name], text];
  }),
);

let different = 0;
for (const [path, text] of upstream) {
  const local = new URL(`../test/fixtures/${path}`, import.meta.url);
  if (lf(readFileSync(local, 'utf8')) === text) {
    console.log(`${path}: up to date`);
    continue;
  }
  different++;
  if (values.check) console.error(`${path}: differs from ape-schema ${values.ref}`);
  else {
    writeFileSync(local, text);
    console.log(`${path}: updated from ape-schema ${values.ref}`);
  }
}
if (values.check && different > 0) {
  console.error('Run `npm run sync-conformance`, then `npm test`.');
  process.exitCode = 1;
}
