import { pipeline, env } from '../vendor/transformers/transformers.min.js';

const baseUrl = new URL('../', import.meta.url).href;
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = baseUrl + 'vendor/models/';
env.useBrowserCache = false;
env.useCustomCache = true;
env.customCache = {
  match: async (key) => {
    const k = String(key || '');
    const m = k.match(/(?:\/|^)(Xenova\/whisper-small\.en\/.+)$/);
    if (!m) return undefined;
    const res = await fetch(baseUrl + 'vendor/models/' + m[1], { cache: 'no-store' });
    return res.ok ? res : undefined;
  },
  put: async () => {}
};
if (env.backends && env.backends.onnx && env.backends.onnx.wasm) {
  env.backends.onnx.wasm.wasmPaths = baseUrl + 'vendor/transformers/';
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.proxy = false;
}

let asr = null;

async function ensureModel() {
  if (asr) return asr;
  self.postMessage({ type: 'status', phase: 'model', pct: 5, label: 'Loading Whisper Small…' });
  const seen = new Map();
  asr = await pipeline('automatic-speech-recognition', 'Xenova/whisper-small.en', {
    dtype: 'q8',
    local_files_only: true,
    device: 'wasm',
    progress_callback: (info) => {
      if (!info) return;
      if (info.status === 'progress' && info.file && typeof info.progress === 'number') {
        seen.set(info.file, info.progress);
        let sum = 0;
        seen.forEach(v => { sum += v; });
        const pct = Math.min(98, Math.round(sum / Math.max(1, seen.size)));
        self.postMessage({ type: 'status', phase: 'model', pct, label: 'Loading Whisper Small…' });
      }
    }
  });
  self.postMessage({ type: 'status', phase: 'model', pct: 100, label: 'Model ready' });
  return asr;
}

self.onmessage = async (e) => {
  const msg = e.data || {};
  try {
    if (msg.type === 'init') {
      await ensureModel();
      self.postMessage({ type: 'ready' });
      return;
    }
    if (msg.type === 'chunk') {
      const pipe = await ensureModel();
      const audio = msg.audio instanceof Float32Array ? msg.audio : new Float32Array(msg.audio);
      const out = await pipe(audio, { return_timestamps: 'word' });
      const off = Number(msg.offsetSec) || 0;
      const chunkDur = audio.length / 16000;
      const words = [];

      if (out && Array.isArray(out.chunks) && out.chunks.length) {
        for (let i = 0; i < out.chunks.length; i++) {
          const c = out.chunks[i];
          const txt = String(c.text || '');
          if (!txt.trim()) continue;
          const ts = Array.isArray(c.timestamp) ? c.timestamp : [0, null];
          const s = Math.max(0, Number(ts[0]) || 0);
          let en = ts[1] != null ? Number(ts[1]) : NaN;
          if (!Number.isFinite(en) || en <= s) {
            const next = out.chunks[i + 1];
            const ns = next && Array.isArray(next.timestamp) ? Number(next.timestamp[0]) : NaN;
            en = (Number.isFinite(ns) && ns > s) ? ns : Math.min(chunkDur, s + 0.35);
          }
          words.push({ raw: txt, start: off + s, end: off + Math.min(chunkDur, en) });
        }
      } else if (out && typeof out.text === 'string' && out.text.trim()) {
        words.push({ raw: ' ' + out.text.trim(), start: off, end: off + chunkDur });
      }

      self.postMessage({ type: 'chunkDone', idx: msg.idx, words });
    }
  } catch (err) {
    self.postMessage({ type: 'error', message: (err && err.message) ? err.message : String(err) });
  }
};
