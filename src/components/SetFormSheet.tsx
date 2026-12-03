import { useEffect, useState } from 'react'
import type { CardSet } from '../types'
import { Sheet } from './ui'

interface Props {
  open: boolean
  set?: CardSet
  onClose: () => void
  onSave: (name: string, description: string) => void
}

export function SetFormSheet({ open, set, onClose, onSave }: Props) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  useEffect(() => {
    if (open) {
      setName(set?.name ?? '')
      setDescription(set?.description ?? '')
    }
  }, [open, set])

  const submit = () => {
    if (!name.trim()) return
    onSave(name, description)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={set ? 'Edit set' : 'New set'}
      footer={
        <>
          <button className="btn-ghost flex-1" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary flex-1" disabled={!name.trim()} onClick={submit}>
            {set ? 'Save' : 'Create set'}
          </button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div>
          <label htmlFor="set-name" className="label">
            Set name
          </label>
          <input id="set-name" className="input" value={name} maxLength={80} placeholder="Heroes, Monsters, Artifacts…" onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="set-desc" className="label">
            Description (optional)
          </label>
          <textarea id="set-desc" className="input min-h-24" value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} />
        </div>
      </form>
    </Sheet>
  )
}
