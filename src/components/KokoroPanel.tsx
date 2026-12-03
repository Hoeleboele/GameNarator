import { Download, Loader2, Sparkles, TriangleAlert, CheckCircle2 } from 'lucide-react'
import { useKokoro } from '../hooks'
import { kokoro } from '../narration/kokoro'
import { toast } from '../store/ui'
import { ProgressBar } from './ui'

export async function downloadKokoro() {
  try {
    await kokoro.init()
    toast('AI voice ready - it now works offline.', 'success')
  } catch (e) {
    toast(e instanceof Error ? `Could not load AI voice: ${e.message}` : 'Could not load AI voice', 'error')
  }
}

/** Status card for the on-device Kokoro AI voice model. */
export function KokoroPanel() {
  const k = useKokoro()
  const loading = k.status === 'loading'
  const ready = k.status === 'ready' || (k.downloaded && k.status !== 'error')

  return (
    <div className="panel flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 text-gold">{ready ? <CheckCircle2 size={24} /> : k.status === 'error' ? <TriangleAlert size={24} className="text-danger" /> : <Sparkles size={24} />}</div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display font-bold">Natural AI voices (Kokoro)</h3>
          <p className="text-sm text-muted">
            {ready
              ? 'Installed on this device. Runs fully offline with no account or API key.'
              : k.supported
                ? 'Free, open-source text-to-speech that runs in your browser. One-time download of about 90 MB, then it works offline.'
                : 'This browser cannot run the AI voice model. The browser voice is used instead.'}
          </p>
          {k.status === 'error' && <p className="mt-1 text-sm text-danger">Last attempt failed: {k.error}</p>}
        </div>
      </div>
      {loading && <ProgressBar value={k.progress} label="AI voice download progress" />}
      {!ready && k.supported && (
        <button className="btn-primary" disabled={loading} onClick={() => void downloadKokoro()}>
          {loading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
          {loading ? `Downloading… ${Math.round(k.progress * 100)}%` : k.status === 'error' ? 'Try again' : 'Download AI voice'}
        </button>
      )}
      {ready && k.status !== 'ready' && (
        <button className="btn-ghost" disabled={loading} onClick={() => void downloadKokoro()}>
          {loading ? <Loader2 size={18} className="animate-spin" /> : null}
          {loading ? 'Loading model…' : 'Preload now'}
        </button>
      )}
    </div>
  )
}
