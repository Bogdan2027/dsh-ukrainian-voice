// Checks that cancelling stops the worker promptly and that a later recording
// can still start a fresh worker. Uses a long synthetic sample.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WhisperWorker } from '../lib/whisper-worker-client.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const worker = new WhisperWorker({
  pythonPath: join(root, 'runtime', 'venv', 'Scripts', 'python.exe'),
  workerPath: join(root, 'runtime', 'worker.py'),
  modelDir: join(root, 'data', 'models', 'whisper-large-v3-turbo'),
  device: 'cuda',
  computeType: 'float16',
  cpuThreads: 8,
  beamSize: 5,
  vad: true,
  idleTimeoutMs: 600000,
  startupTimeoutMs: 180000,
  debug: false,
});
const file = join(root, 'data', 'tests', 'ostap-phrase.wav');
try {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 50);
  const started = performance.now();
  let aborted = false;
  try {
    await worker.transcribeFile(file, 'uk', controller.signal);
  } catch (error) {
    aborted = error?.name === 'AbortError';
    console.log(JSON.stringify({ stage: 'cancel during startup', aborted, ms: Math.round(performance.now() - started), message: error.message }));
  }
  if (!aborted) throw new Error('cancellation did not reject with AbortError');
  await new Promise((resolveWait) => setTimeout(resolveWait, 800));
  console.log(JSON.stringify({ workerReleased: worker.child === null }));

  const result = await worker.transcribeFile(file, 'uk');
  console.log(JSON.stringify({ stage: 'fresh worker after cancel', ok: result.text.length > 20, ms: result.elapsedSeconds, text: result.text }));
} finally {
  worker.dispose();
}
