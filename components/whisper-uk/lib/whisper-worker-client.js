/**
 * Node-side client for the long-lived local Whisper worker.
 *
 * One Python process is started on first use, loads the CTranslate2 model once,
 * and answers newline-delimited JSON requests. Cancelling a transcription kills
 * the worker so CPU inference stops immediately; the next recording starts a
 * fresh worker. Any unexpected exit rejects the current request and is recovered
 * by the following call.
 */
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

const LOG_TAG = '[whisper-uk]';
const STDERR_TAIL_LIMIT = 4096;

function abortError() {
  const error = new Error('Whisper transcription was cancelled');
  error.name = 'AbortError';
  return error;
}

export class WhisperWorker {
  constructor(options) {
    this.options = options;
    this.child = null;
    this.lineReader = null;
    this.ready = false;
    this.starting = null;
    this.startSettled = false;
    this.resolveStart = null;
    this.rejectStart = null;
    this.startTimer = null;
    this.idleTimer = null;
    this.pending = new Map();
    this.nextId = 1;
    this.stderrTail = '';
    this.disposed = false;
  }

  /**
   * @param {string} file absolute path of a readable audio file
   * @param {string} language ISO language hint or "auto"
   * @param {AbortSignal} [signal] caller cancellation
   * @returns {Promise<{text:string,duration:number,language:string,languageProbability:number,elapsedSeconds:number}>}
   */
  async transcribeFile(file, language, signal) {
    if (signal?.aborted) throw abortError();
    // Cancelling while the model is still loading must stop the worker too,
    // not just abandon the caller while Python keeps loading in the background.
    const onAbortDuringStart = () => {
      if (this.child) this.stopChild(this.child, abortError());
    };
    if (signal) {
      signal.addEventListener('abort', onAbortDuringStart, { once: true });
      if (signal.aborted) {
        onAbortDuringStart();
        throw abortError();
      }
    }
    try {
      await this.ensureStarted();
    } finally {
      signal?.removeEventListener('abort', onAbortDuringStart);
    }
    if (signal?.aborted) throw abortError();
    if (!this.child || !this.ready) throw new Error('Whisper worker is not running');

    this.clearIdleTimer();
    const id = this.nextId++;
    return await new Promise((resolve, reject) => {
      const entry = { resolve, reject, cleanup: () => {} };
      this.pending.set(id, entry);

      if (signal) {
        const onAbort = () => {
          if (this.pending.get(id) !== entry) return;
          this.pending.delete(id);
          entry.cleanup();
          reject(abortError());
          if (this.pending.size === 0) {
            this.stopChild(this.child, new Error('Whisper worker stopped after cancellation'));
          }
        };
        signal.addEventListener('abort', onAbort, { once: true });
        entry.cleanup = () => signal.removeEventListener('abort', onAbort);
      }

      const line = JSON.stringify({ type: 'transcribe', id, file, language }) + '\n';
      try {
        this.child.stdin.write(line, (error) => {
          if (!error || this.pending.get(id) !== entry) return;
          this.pending.delete(id);
          entry.cleanup();
          reject(new Error(`Could not send recording to Whisper: ${error.message}`));
        });
      } catch (error) {
        if (this.pending.get(id) === entry) {
          this.pending.delete(id);
          entry.cleanup();
          reject(new Error(`Could not send recording to Whisper: ${error.message}`));
        }
      }
    });
  }

  async ensureStarted() {
    if (this.disposed) throw new Error('Whisper worker has been disposed');
    if (this.child && this.ready) return;
    if (this.starting) return await this.starting;
    const started = this.spawnWorker();
    this.starting = started;
    try {
      await started;
    } finally {
      // spawnWorker can fail synchronously; clear the cached rejected promise so
      // that a later attempt can start a fresh worker.
      if (this.starting === started) this.starting = null;
    }
  }

  spawnWorker() {
    const { pythonPath, workerPath, modelDir, device, computeType, cpuThreads, beamSize, vad, startupTimeoutMs } = this.options;
    const args = [
      '-B', '-X', 'utf8', '-u', workerPath,
      '--model-dir', modelDir,
      '--device', device,
      '--compute-type', computeType,
      '--cpu-threads', String(cpuThreads),
      '--beam-size', String(beamSize),
      '--allow-cpu-fallback',
    ];
    if (!vad) args.push('--no-vad');

    return new Promise((resolve, reject) => {
      this.startSettled = false;
      this.ready = false;
      this.stderrTail = '';
      this.resolveStart = resolve;
      this.rejectStart = reject;

      let child;
      try {
        child = spawn(pythonPath, args, {
          windowsHide: true,
          stdio: ['pipe', 'pipe', 'pipe'],
          env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONDONTWRITEBYTECODE: '1' },
        });
      } catch (error) {
        this.starting = null;
        this.settleStart(new Error(`Could not start local Whisper: ${error.message}`));
        return;
      }

      this.child = child;
      child.stdin.on('error', () => {});

      this.lineReader = createInterface({ input: child.stdout, crlfDelay: Infinity });
      this.lineReader.on('line', (line) => {
        if (this.child === child) this.handleLine(line);
      });
      child.stderr.on('data', (chunk) => {
        if (this.child !== child) return;
        this.stderrTail = (this.stderrTail + chunk.toString('utf8')).slice(-STDERR_TAIL_LIMIT);
        if (this.options.debug) process.stderr.write(`${LOG_TAG} ${chunk.toString('utf8')}`);
      });
      child.on('error', (error) => {
        if (this.child !== child) return;
        this.stopChild(child, new Error(`Local Whisper process error: ${error.message}${this.tailSuffix()}`));
      });
      child.on('exit', (code, signal) => {
        if (this.child !== child) return;
        const detail = code !== null ? `code ${code}` : `signal ${signal}`;
        this.stopChild(child, new Error(`Local Whisper worker exited (${detail})${this.tailSuffix()}`));
      });

      this.startTimer = setTimeout(() => {
        if (this.child !== child || this.startSettled) return;
        this.stopChild(child, new Error(`Local Whisper did not become ready within ${startupTimeoutMs} ms${this.tailSuffix()}`));
      }, startupTimeoutMs);
      this.startTimer.unref?.();
    });
  }

  /** @returns true when the startup promise was settled by this call. */
  settleStart(error) {
    if (this.startSettled) return false;
    this.startSettled = true;
    this.starting = null;
    if (this.startTimer) {
      clearTimeout(this.startTimer);
      this.startTimer = null;
    }
    const resolve = this.resolveStart;
    const reject = this.rejectStart;
    this.resolveStart = null;
    this.rejectStart = null;
    if (error) {
      this.ready = false;
      reject(error);
    } else {
      this.ready = true;
      resolve();
      this.scheduleIdle();
    }
    return true;
  }

  handleLine(line) {
    if (!line) return;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      // Never print a whole line blindly: stdout is reserved for the protocol,
      // but diagnostics are useful when a native library writes something there.
      this.stderrTail = (this.stderrTail + '\n[stdout] ' + line).slice(-STDERR_TAIL_LIMIT);
      return;
    }
    if (message.type === 'ready') {
      this.stderrTail = '';
      this.settleStart(null);
      return;
    }
    if (message.type === 'fatal') {
      this.stopChild(this.child, new Error(String(message.error ?? 'Local Whisper failed to start')));
      return;
    }
    if (message.type === 'pong') return;
    if (message.id === undefined) return;

    const entry = this.pending.get(message.id);
    if (!entry) return;
    this.pending.delete(message.id);
    entry.cleanup();
    if (message.ok) {
      entry.resolve(message);
    } else {
      entry.reject(new Error(String(message.error ?? 'Local Whisper failed to transcribe the recording')));
    }
    this.scheduleIdle();
  }

  tailSuffix() {
    const tail = this.stderrTail.trim();
    return tail ? `: ${tail.slice(-900)}` : '';
  }

  /** Stop the worker represented by child. Rejects its pending requests. */
  stopChild(child, error) {
    if (!child || this.child !== child) return;
    this.child = null;
    this.ready = false;
    this.clearIdleTimer();
    if (this.startTimer) {
      clearTimeout(this.startTimer);
      this.startTimer = null;
    }
    try {
      this.lineReader?.close();
    } catch {}
    this.lineReader = null;

    // Settle the startup promise first when the worker died while loading.
    this.settleStart(error);

    for (const [id, entry] of this.pending) {
      this.pending.delete(id);
      try {
        entry.cleanup();
      } catch {}
      entry.reject(error);
    }

    try {
      child.stdin.end();
    } catch {}
    try {
      child.kill();
    } catch {}
  }

  scheduleIdle() {
    this.clearIdleTimer();
    if (!(this.options.idleTimeoutMs > 0) || !this.ready || this.pending.size > 0) return;
    const child = this.child;
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      if (this.child === child && this.pending.size === 0) {
        this.stopChild(child, new Error('Whisper worker stopped after being idle'));
      }
    }, this.options.idleTimeoutMs);
    this.idleTimer.unref?.();
  }

  clearIdleTimer() {
    if (!this.idleTimer) return;
    clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  /** Permanently release the worker; used when the DSH plugin unloads. */
  dispose() {
    this.disposed = true;
    this.clearIdleTimer();
    if (this.child) {
      this.stopChild(this.child, new Error('Whisper plugin unloaded'));
    } else {
      this.settleStart(new Error('Whisper plugin unloaded'));
    }
  }
}
