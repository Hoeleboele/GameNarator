import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Download, FileJson, Upload } from 'lucide-react'
import { useDocumentTitle } from '../hooks'
import { importFromFile, offerImport } from '../lib/actions'
import { readShareLink, type ParsedImport } from '../lib/share'
import { PageHeader } from '../components/ui'

export function ImportPage() {
  useDocumentTitle('Import')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const payload = params.get('d')
  const [parsed, setParsed] = useState<ParsedImport | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!payload) return
    readShareLink(payload).then(setParsed, (e) => setError(e instanceof Error ? e.message : 'This share link is not valid.'))
  }, [payload])

  return (
    <>
      <PageHeader title="Import" subtitle="Bring in cards or sets from a file or a share link." />
      {payload && (
        <div className="panel mb-5 flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2 font-display text-lg font-bold">
            <Download size={20} className="text-gold" /> Shared with you
          </div>
          {error && <p className="text-danger">{error}</p>}
          {!parsed && !error && <p className="text-muted">Reading link…</p>}
          {parsed && (
            <>
              <ul className="text-sm">
                {parsed.sets.map((s, i) => (
                  <li key={i} className="py-0.5">
                    <strong>{s.name}</strong> - {s.cards.length} card{s.cards.length === 1 ? '' : 's'}
                    {s.cards.length > 0 && <span className="text-muted"> ({s.cards.slice(0, 3).map((c) => c.name).join(', ')}{s.cards.length > 3 ? '…' : ''})</span>}
                  </li>
                ))}
              </ul>
              <button className="btn-gold" onClick={async () => (await offerImport(parsed)) && navigate('/sets', { replace: true })}>
                Add to my library
              </button>
            </>
          )}
        </div>
      )}
      <div className="panel flex flex-col items-start gap-3 p-5">
        <div className="flex items-center gap-2 font-display text-lg font-bold">
          <FileJson size={20} className="text-gold" /> From a file
        </div>
        <p className="text-sm text-muted">Supports exported collections, sets, single cards and backups. Imported data is added as new sets.</p>
        <button className="btn-primary" onClick={async () => (await importFromFile()) && navigate('/sets')}>
          <Upload size={18} /> Choose JSON file
        </button>
      </div>
    </>
  )
}

export function NotFound() {
  useDocumentTitle('Not found')
  return (
    <div className="panel mx-auto mt-10 flex max-w-md flex-col items-center gap-3 p-8 text-center">
      <h1 className="h-display gold-text text-3xl">Lost in the dungeon</h1>
      <p className="text-muted">That page does not exist.</p>
      <Link to="/dashboard" className="btn-primary">
        Back to the dashboard
      </Link>
    </div>
  )
}
