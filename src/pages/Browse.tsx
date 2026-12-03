import { useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../hooks'
import { CardBrowser } from '../components/CardBrowser'
import { PageHeader } from '../components/ui'

export function Cards() {
  useDocumentTitle('Cards')
  const [params] = useSearchParams()
  return (
    <>
      <PageHeader
        title="All Cards"
        subtitle="Filter and sort your whole collection."
        actions={
          <Link to="/cards/new" className="btn-primary">
            <Plus size={18} /> New card
          </Link>
        }
      />
      <CardBrowser initialSetId={params.get('set') ?? ''} />
    </>
  )
}

export function SearchPage() {
  useDocumentTitle('Search')
  const [params, setParams] = useSearchParams()
  return (
    <>
      <PageHeader title="Search" subtitle="Card names, flavor text, sets and tags." />
      <CardBrowser withSearch initialQuery={params.get('q') ?? ''} onQueryChange={(q) => setParams(q ? { q } : {}, { replace: true })} />
    </>
  )
}
