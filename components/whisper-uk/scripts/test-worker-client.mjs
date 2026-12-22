// Smoke-test the Node -> Python worker protocol without loading DSH.
// Usage: node scripts/test-worker-client.mjs [audio files...]
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WhisperWorker } from '../lib/whisper-worker-client.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const files = process.argv.slice(2);
if (files.length === 0) files.push(join(root, 'data', 'tests', 'ostap-phrase.mp3'));

const worker = new WhisperWorker({
  pythonPath: join(root, 'runtime', 'venv', 'Scripts', 'python.exe'),
  workerPath: join(root, 'runtime', 'worker.py'),
  modelDir: join(root, 'data', 'models', 'whisper-large-v3-turbo'),
  device: process.env.WHISPER_DEVICE ?? 'cuda',
  computeType: process.env.WHISPER_COMPUTE ?? 'float16',
  cpuThreads: 8,
  beamSize: 5,
  vad: true,
  idleTimeoutMs: 600000,
  startupTimeoutMs: 180000,
  debug: false,
});

try {
  for (const file of files) {
    const started = performance.now();
    const result = await worker.transcribeFile(resolve(file), 'uk');
    console.log(JSON.stringify({
      file,
      wallSeconds: Math.round((performance.now() - started) / 100) / 10,
      duration: result.duration,
      inferenceSeconds: result.elapsedSeconds,
      language: result.language,
      languageProbability: result.languageProbability,
      text: result.text,
    }, null, 2));
  }
} finally {
  worker.dispose();
}
