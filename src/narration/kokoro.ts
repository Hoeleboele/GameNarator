import type { WorkerRequest, WorkerResponse, WorkerSegment } from './kokoro.worker'

const READY_KEY = 'cfn.kokoroReady'

export type KokoroStatus = 'idle' | 'loading' | 'ready' | 'error'

type Listener = () => void

/** Main-thread client for the Kokoro web worker (loads the model lazily). */
class KokoroClient {
  private worker: Worker | null = null
  private initPromise: Promise<void> | null = null
  private pending = new Map<number, { resolve: (v: { audio: Float32Array; sampleRate: number }) => void; reject: (e: Error) => void }>()
  private files = new Map<string, { loaded: number; total: number }>()
  private nextId = 1
  private chain: Promise<unknown> = Promise.resolve()
  private listeners = new Set<Listener>()

  status: KokoroStatus = 'idle'
  progress = 0
  error = ''
  /** Incremented on every state change; used as a snapshot for React. */
  version = 0

  /** True once the model has been downloaded at least once on this device. */
  get downloaded() {
    return localStorage.getItem(READY_KEY) === '1'
  }

  get supported() {
    return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined'
  }

  subscribe = (fn: Listener) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  private emit() {
    this.version++
    this.listeners.forEach((l) => l())
  }

  private setState(patch: Partial<Pick<KokoroClient, 'status' | 'progress' | 'error'>>) {
    Object.assign(this, patch)
    this.emit()
  }

  private ensureWorker() {
    if (this.worker) return this.worker
    const worker = new Worker(new URL('./kokoro.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => this.onMessage(e.data)
    worker.onerror = (e) => this.failInit(e.message || 'Worker crashed')
    this.worker = worker
    return worker
  }

  private onMessage(msg: WorkerResponse) {
    switch (msg.type) {
      case 'progress': {
        this.files.set(msg.file, { loaded: msg.loaded, total: msg.total })
        let loaded = 0
        let total = 0
        this.files.forEach((f) => {
          loaded += f.loaded
          total += f.total
        })
        if (total > 0) this.setState({ progress: Math.min(0.99, loaded / total) })
        break
      }
      case 'ready':
        localStorage.setItem(READY_KEY, '1')
        this.setState({ status: 'ready', progress: 1, error: '' })
        this.resolveInit?.()
        break
      case 'init-error':
        this.failInit(msg.message)
        break
      case 'result':
        this.pending.get(msg.id)?.resolve({ audio: msg.audio, sampleRate: msg.sampleRate })
        this.pending.delete(msg.id)
        break
      case 'error':
        this.pending.get(msg.id)?.reject(new Error(msg.message))
        this.pending.delete(msg.id)
        break
    }
  }

  private resolveInit: (() => void) | null = null
  private rejectInit: ((e: Error) => void) | null = null

  private failInit(message: string) {
    this.worker?.terminate()
    this.worker = null
    this.initPromise = null
    this.setState({ status: 'error', error: message })
    this.rejectInit?.(new Error(message))
    this.pending.forEach((p) => p.reject(new Error(message)))
    this.pending.clear()
  }

  /** Downloads (first time) and loads the model. Safe to call repeatedly. */
  init(): Promise<void> {
    if (this.initPromise) return this.initPromise
    if (!this.supported) return Promise.reject(new Error('This browser cannot run the AI voice model.'))
    this.files.clear()
    this.setState({ status: 'loading', progress: 0, error: '' })
    this.initPromise = new Promise<void>((resolve, reject) => {
      this.resolveInit = resolve
      this.rejectInit = reject
    })
    this.initPromise.catch(() => undefined)
    this.ensureWorker().postMessage({ type: 'init' } satisfies WorkerRequest)
    return this.initPromise
  }

  /** Synthesizes a full narration. Requests are serialized. */
  generate(segments: WorkerSegment[]): Promise<{ audio: Float32Array; sampleRate: number }> {
    const run = async () => {
      await this.init()
      const id = this.nextId++
      return new Promise<{ audio: Float32Array; sampleRate: number }>((resolve, reject) => {
        this.pending.set(id, { resolve, reject })
        this.worker!.postMessage({ type: 'generate', id, segments } satisfies WorkerRequest)
      })
    }
    const result = this.chain.then(run, run)
    this.chain = result.catch(() => undefined)
    return result
  }
}

export const kokoro = new KokoroClient()
