/// <reference lib="webworker" />
import { KokoroTTS } from 'kokoro-js'

export interface WorkerSegment {
  text: string
  voice: string
  speed: number
  pauseAfter: number
}

export type WorkerRequest =
  | { type: 'init' }
  | { type: 'generate'; id: number; segments: WorkerSegment[] }

export type WorkerResponse =
  | { type: 'progress'; file: string; loaded: number; total: number }
  | { type: 'ready' }
  | { type: 'init-error'; message: string }
  | { type: 'result'; id: number; audio: Float32Array; sampleRate: number }
  | { type: 'error'; id: number; message: string }

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX'
let ttsPromise: Promise<KokoroTTS> | null = null

const post = (msg: WorkerResponse, transfer: Transferable[] = []) => (self as DedicatedWorkerGlobalScope).postMessage(msg, transfer)

function load() {
  ttsPromise ??= KokoroTTS.from_pretrained(MODEL_ID, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p: { status?: string; file?: string; loaded?: number; total?: number }) => {
      if (p.status === 'progress' && p.file) post({ type: 'progress', file: p.file, loaded: p.loaded ?? 0, total: p.total ?? 0 })
    },
  })
  return ttsPromise
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data
  if (msg.type === 'init') {
    try {
      await load()
      post({ type: 'ready' })
    } catch (err) {
      ttsPromise = null
      post({ type: 'init-error', message: err instanceof Error ? err.message : String(err) })
    }
    return
  }

  try {
    const tts = await load()
    const parts: Float32Array[] = []
    let sampleRate = 24000
    let total = 0
    for (const seg of msg.segments) {
      const audio = await tts.generate(seg.text, { voice: seg.voice as never, speed: seg.speed })
      sampleRate = audio.sampling_rate
      parts.push(audio.audio)
      total += audio.audio.length
      if (seg.pauseAfter > 0) {
        const silence = new Float32Array(Math.round((seg.pauseAfter / 1000) * sampleRate))
        parts.push(silence)
        total += silence.length
      }
    }
    const out = new Float32Array(total)
    let offset = 0
    for (const p of parts) {
      out.set(p, offset)
      offset += p.length
    }
    post({ type: 'result', id: msg.id, audio: out, sampleRate }, [out.buffer])
  } catch (err) {
    post({ type: 'error', id: msg.id, message: err instanceof Error ? err.message : String(err) })
  }
}
