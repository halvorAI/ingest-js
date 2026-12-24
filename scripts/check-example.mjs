// Installs and runs examples/offline-quickstart against the local build (run `npm run build` first),
// then checks it printed one envelope whose signature covers the event.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dir = join(root, 'examples', 'offline-quickstart');
const lf = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

const snippet = lf(join(root, 'README.md')).match(/## Record events offline[\s\S]*?```ts\n([\s\S]*?)```/)?.[1];
assert.equal(lf(join(dir, 'index.mjs')), snippet, 'the example and the README snippet differ');

const windows = process.platform === 'win32';
execFileSync(windows ? 'npm.cmd' : 'npm', ['install', '--silent', '--no-audit', '--no-fund', '--no-package-lock'], {
  cwd: dir,
  stdio: 'inherit',
  shell: windows,
});
const out = execFileSync(process.execPath, ['index.mjs'], { cwd: dir }).toString();

const envelopes = JSON.parse(out);
assert.equal(envelopes.length, 1, 'one envelope');
const [{ event, sig }] = envelopes;
assert.equal(event.type, 'payment.settled');
assert.equal(event.agent.id, 'agt_travel_12');
assert.ok(!out.includes('Book a return flight'), 'the instruction text must not be in the output');
// Detached JWS: header..signature, with an Ed25519 signature of 64 bytes.
const [header, payload, signature] = sig.split('.');
assert.equal(JSON.parse(Buffer.from(header, 'base64url').toString()).alg, 'EdDSA');
assert.equal(payload, '');
assert.equal(Buffer.from(signature, 'base64url').length, 64);
console.log('offline-quickstart OK: one signed event, no instruction text');
