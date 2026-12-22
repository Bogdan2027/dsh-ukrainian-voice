// Integration test of the plugin's provider code without starting the DSH UI.
// Uses the real Host plugin (index.js), real Python worker and real model.
// Usage: node scripts/test-provider.mjs [canonical-wav ...]
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const files = process.argv.slice(2);
if (files.length === 0) files = [join(root, 'data', 'tests', 'ostap-phrase.wav')];

const mod = await import('../index.js');
let provider;
const disposers = [];
const fakeCtx = {
  speechToText: {
    register(candidate) {
      provider = candidate;
      return async () => {};
    },
    snapshot() {
      return { selection: { mode: 'explicit', providerId: 'whisper-uk-local', language: 'uk' } };
    },
    async configure() {
      throw new Error('not needed in this test');
    },
  },
  effect(fn) {
    const disposer = fn();
    if (typeof disposer === 'function') disposers.push(disposer);
  },
};

mod.apply(fakeCtx, { selectOnStart: false });
if (!provider) throw new Error('provider was not registered');
console.log('registered:', provider.info);
console.log('preparation:', provider.preparation.snapshot());

let failed = false;
try {
  for (const file of files) {
    const audio = await readFile(resolve(file));
    const started = performance.now();
    const result = await provider.transcribe({ audio, language: 'uk' }, AbortSignal.timeout(240000));
    const elapsed = Math.round(performance.now() - started) / 1000;
    console.log(JSON.stringify({ file, wallSeconds: elapsed, ...result }, null, 2));
    if (!result.text) failed = true;
  }
} finally {
  for (const dispose of disposers.reverse()) await dispose();
}
if (failed) process.exitCode = 1;
