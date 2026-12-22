/**
 * @local/dsh-whisper-uk — a Host-only DSH plugin that registers a local
 * Ukrainian speech recognizer (faster-whisper, model already on disk) with the
 * Voice input bundle's speechToText service.
 */
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WhisperWorker } from './lib/whisper-worker-client.js';

const LOG_TAG = '[whisper-uk]';
const PACKAGE_DIR = dirname(fileURLToPath(import.meta.url));
// Never write runtime files inside the linked package: DSH's HMR watches that
// directory. Logs and temporary recordings belong to the OS temp area.
const STATE_DIR = join(tmpdir(), 'dsh-whisper-uk');
const LOG_FILE = join(STATE_DIR, 'plugin.log');

function log(message) {
  const line = `${new Date().toISOString()} ${message}\n`;
  try {
    mkdirSync(dirname(LOG_FILE), { recursive: true });
    appendFileSync(LOG_FILE, line, 'utf8');
  } catch {}
  if (process.env.DSH_WHISPER_DEBUG === '1') process.stderr.write(`${LOG_TAG} ${message}\n`);
}

// A local error type for the same contract. The Host's speech registry uses
// failure codes carried by this class; a third-party bundle cannot import the
// packaged @deepseek-ai/dsh-experimental-speech-to-text module directly from
// inside app.asar, so this mirrors its public shape instead.
class SpeechTranscriptionError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = 'SpeechTranscriptionError';
    this.code = code;
  }
}

export const name = 'speech-to-text-whisper-uk';
export const inject = ['speechToText'];

function positiveInteger(value, fallback) {
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function resolveOptions(config) {
  const input = config ?? {};
  const abs = (value, fallback) => resolve(value ? String(value) : fallback);
  const pythonPath = abs(input.pythonPath, join(PACKAGE_DIR, 'runtime', 'venv', 'Scripts', 'python.exe'));
  const workerPath = abs(input.workerPath, join(PACKAGE_DIR, 'runtime', 'worker.py'));
  const modelDir = abs(input.modelDir, join(PACKAGE_DIR, 'data', 'models', 'whisper-large-v3-turbo'));
  const tempDir = abs(input.tempDir, join(STATE_DIR, 'recordings'));
  const device = typeof input.device === 'string' && input.device ? input.device : 'cuda';
  const computeType = typeof input.computeType === 'string' && input.computeType ? input.computeType : 'float16';
  return {
    providerId: typeof input.providerId === 'string' && input.providerId ? input.providerId : 'whisper-uk-local',
    pythonPath,
    workerPath,
    modelDir,
    tempDir,
    device,
    computeType,
    cpuThreads: positiveInteger(input.cpuThreads, 8),
    beamSize: positiveInteger(input.beamSize, 5),
    vad: input.vadFilter !== false,
    idleTimeoutMs: Number.isFinite(input.idleTimeoutMs) ? Math.max(0, input.idleTimeoutMs) : 10 * 60 * 1000,
    startupTimeoutMs: positiveInteger(input.startupTimeoutMs, 180000),
    selectOnStart: input.selectOnStart !== false,
    language: typeof input.language === 'string' && input.language ? input.language : 'uk',
    debug: input.debug === true,
  };
}

function checkReadiness(options) {
  const pythonDir = dirname(options.pythonPath);
  const sitePackages = resolve(pythonDir, '..', 'Lib', 'site-packages');
  const required = [
    ['Python runtime', options.pythonPath],
    ['faster-whisper package', join(sitePackages, 'faster_whisper', '__init__.py')],
    ['Whisper worker script', options.workerPath],
    ['Whisper model config', join(options.modelDir, 'config.json')],
    ['Whisper model weights', join(options.modelDir, 'model.bin')],
  ];
  const missing = required.filter(([, path]) => !existsSync(path)).map(([label]) => label);
  if (missing.length > 0) {
    return {
      phase: 'failed',
      message: `Local Whisper is not prepared: missing ${missing.join(', ')}. Expected files are under ${PACKAGE_DIR}.`,
    };
  }
  return { phase: 'ready' };
}

/** Minimal provider-owned readiness state; all expensive work stays lazy. */
class LocalReadiness {
  constructor(inspect) {
    this.inspect = inspect;
    this.listeners = new Set();
    this.closed = false;
    this.state = inspect();
  }

  snapshot() {
    return this.state;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  refresh() {
    if (this.closed) return;
    const next = this.inspect();
    if (JSON.stringify(next) === JSON.stringify(this.state)) return;
    this.state = next;
    for (const listener of this.listeners) listener();
  }

  prepare() {
    this.refresh();
  }

  async cancel() {}

  dispose() {
    this.closed = true;
    this.listeners.clear();
  }
}

function abortError() {
  const error = new Error('Whisper transcription was cancelled');
  error.name = 'AbortError';
  return error;
}

function audioSeconds(audio) {
  // Canonical input is 16 kHz mono PCM16, but parse the header rather than
  // assuming a fixed rate. Used only as a fallback for Transcript.audioSeconds.
  try {
    const view = new DataView(audio.buffer, audio.byteOffset, audio.byteLength);
    const byteRate = view.getUint32(28, true);
    if (view.byteLength >= 44 && byteRate > 0) return Math.max(0, (view.byteLength - 44) / byteRate);
  } catch {}
  return 0;
}

function detail(error) {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Register the local recognizer. The voice input bundle owns recording, the
 * microphone UI and the draft; this plugin only turns the finished WAV into text.
 */
export function apply(ctx, config) {
  const options = resolveOptions(config);
  const readiness = new LocalReadiness(() => checkReadiness(options));
  const worker = new WhisperWorker({
    pythonPath: options.pythonPath,
    workerPath: options.workerPath,
    modelDir: options.modelDir,
    device: options.device,
    computeType: options.computeType,
    cpuThreads: options.cpuThreads,
    beamSize: options.beamSize,
    vad: options.vad,
    idleTimeoutMs: options.idleTimeoutMs,
    startupTimeoutMs: options.startupTimeoutMs,
    debug: options.debug,
  });

  ctx.effect(() => () => {
    readiness.dispose();
    worker.dispose();
  }, 'whisper-uk: resources');

  const provider = {
    info: {
      id: options.providerId,
      name: 'Whisper Ukrainian (local)',
      location: 'host-local',
      languages: ['auto', 'uk'],
    },
    preparation: readiness,
    transcribe: async (input, signal) => {
      const started = performance.now();
      if (signal?.aborted) throw abortError();

      readiness.refresh();
      if (readiness.snapshot().phase !== 'ready') {
        throw new SpeechTranscriptionError('service-unavailable', readiness.snapshot().message);
      }

      mkdirSync(options.tempDir, { recursive: true });
      const tempFile = join(options.tempDir, `recording-${randomUUID()}.wav`);
      try {
        try {
          await writeFile(tempFile, input.audio, signal ? { signal } : undefined);
        } catch (error) {
          if (signal?.aborted || error?.name === 'AbortError') throw abortError();
          throw new SpeechTranscriptionError('invalid-audio', `Could not save the recording for Whisper: ${detail(error)}`, { cause: error });
        }

        let result;
        try {
          result = await worker.transcribeFile(tempFile, input.language, signal);
        } catch (error) {
          if (signal?.aborted || error?.name === 'AbortError') throw abortError();
          log(`recognition failed: ${detail(error)}`);
          throw new SpeechTranscriptionError('service-error', `Local Whisper failed: ${detail(error)}`, { cause: error });
        }

        if (typeof result.text !== 'string') {
          throw new SpeechTranscriptionError('service-error', 'Local Whisper returned no text field');
        }
        const text = result.text.trim();
        const seconds = Number.isFinite(result.duration) ? result.duration : audioSeconds(input.audio);
        log(`transcribed ${seconds.toFixed(1)}s in ${((performance.now() - started) / 1000).toFixed(1)}s language=${result.language ?? input.language} model=${options.modelDir}`);
        return {
          text,
          audioSeconds: seconds,
          inferenceSeconds: (performance.now() - started) / 1000,
        };
      } finally {
        await rm(tempFile, { force: true }).catch(() => {});
      }
    },
  };

  ctx.effect(() => ctx.speechToText.register(provider), 'whisper-uk: provider');
  log(`registered provider "${options.providerId}" (${options.device}/${options.computeType})`);

  if (options.selectOnStart) {
    // Persist the choice through the same Settings service the Voice input
    // details page uses, so the recording toolbar also uses Whisper next time.
    // A normal application start is outside an HMR transaction, so this write
    // succeeds and survives restarts. Right after hot-installing the bundle the
    // activation itself runs inside an HMR transaction, where Settings refuses
    // nested writes; in that case choose the provider in Voice input settings.
    void (async () => {
      try {
        const selection = ctx.speechToText.snapshot().selection;
        log(`selection at activation: mode=${selection.mode} provider=${selection.providerId} language=${selection.language}`);
        if (selection.mode === 'explicit' && selection.providerId === options.providerId && selection.language === options.language) return;
        await ctx.speechToText.configure({ providerId: options.providerId, language: options.language });
        log(`selected provider "${options.providerId}" with language "${options.language}"`);
      } catch (error) {
        log(`could not select provider automatically: ${detail(error)}. Select Whisper Ukrainian (local) in Voice input settings or restart DSH.`);
      }
    })();
  }
}
