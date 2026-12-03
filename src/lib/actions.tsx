import { Copy, CopyPlus, Download, FolderInput, Heart, HeartOff, Link2, Pencil, Play, Share2, Trash2 } from 'lucide-react'
import type { NavigateFunction } from 'react-router-dom'
import type { Card, CardSet } from '../types'
import { useLibrary } from '../store/library'
import { useSettings } from '../store/settings'
import { confirmAction, toast, useUI } from '../store/ui'
import { usePlayer } from '../narration/player'
import { kokoro } from '../narration/kokoro'
import { ensureNarration } from '../narration/service'
import { buildExport, createShareLink, parseImport, type ParsedImport } from './share'
import { downloadBlob, safeFilename } from './util'

export function pickJsonFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'application/json,.json'
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.oncancel = () => resolve(null)
    input.click()
  })
}

/** Asks for confirmation and merges the parsed sets into the library as new copies. */
export async function offerImport(parsed: ParsedImport): Promise<boolean> {
  const cards = parsed.sets.reduce((n, s) => n + s.cards.length, 0)
  const names = parsed.sets.slice(0, 5).map((s) => `${s.name} (${s.cards.length})`).join(', ')
  const ok = await confirmAction({
    title: `Import ${cards} card${cards === 1 ? '' : 's'}?`,
    message: `${parsed.sets.length} set${parsed.sets.length === 1 ? '' : 's'}: ${names}${parsed.sets.length > 5 ? '…' : ''}. Existing data is kept - imports are added as new sets.`,
    confirmLabel: 'Import',
  })
  if (!ok) return false
  useLibrary.getState().importSets(parsed.sets)
  toast(`Imported ${cards} card${cards === 1 ? '' : 's'}`, 'success')
  return true
}

export async function importFromFile(): Promise<boolean> {
  const file = await pickJsonFile()
  if (!file) return false
  try {
    return await offerImport(parseImport(await file.text()))
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Import failed', 'error')
    return false
  }
}

export function exportJson(filename: string, type: Parameters<typeof buildExport>[0], sets: CardSet[], withSettings = false) {
  const data = buildExport(type, sets, withSettings ? useSettings.getState().settings : undefined)
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${safeFilename(filename)}.json`)
  toast('Export downloaded', 'success')
}

async function copyText(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast(done, 'success')
  } catch {
    toast('Could not access the clipboard.', 'error')
  }
}

export function shareMenu(title: string, sets: CardSet[], type: 'set' | 'card' | 'collection') {
  const items = [
    {
      label: 'Copy shareable link',
      icon: <Link2 size={20} />,
      onSelect: async () => {
        const link = await createShareLink(sets)
        if (link.length > 8000) toast('This link is very long - exporting JSON is more reliable for big sets.')
        await copyText(link, 'Link copied (artwork is not included)')
      },
    },
    ...(typeof navigator.share === 'function'
      ? [
          {
            label: 'Share via device…',
            icon: <Share2 size={20} />,
            onSelect: async () => {
              try {
                await navigator.share({ title, text: `${title} - Card Flavor Narrator`, url: await createShareLink(sets) })
              } catch {
                /* dismissed */
              }
            },
          },
        ]
      : []),
    { label: 'Download JSON file', icon: <Download size={20} />, onSelect: () => exportJson(title, type, sets) },
    {
      label: 'Copy JSON',
      icon: <Copy size={20} />,
      onSelect: () => copyText(JSON.stringify(buildExport(type, sets), null, 2), 'JSON copied'),
    },
  ]
  useUI.getState().openMenu({ title: `Share ${title}`, items })
}

export async function downloadNarration(card: Card, format: 'wav' | 'mp3' = 'wav') {
  if (!kokoro.supported) return toast('Audio generation needs a browser with WebAssembly and Web Workers.', 'error')
  if (!kokoro.downloaded) {
    const ok = await confirmAction({
      title: 'Download AI voice?',
      message: 'Creating downloadable audio uses the free Kokoro AI voice. It downloads about 90 MB once and then works offline.',
      confirmLabel: 'Download & generate',
    })
    if (!ok) return
  }
  toast('Generating narration…')
  try {
    const record = await ensureNarration(card, useSettings.getState().settings)
    let blob = record.blob
    if (format === 'mp3') {
      const { wavToMp3 } = await import('../narration/mp3')
      blob = await wavToMp3(blob)
    }
    downloadBlob(blob, `${safeFilename(card.name)}.${format}`)
    toast('Narration downloaded', 'success')
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Could not generate the narration', 'error')
  }
}

export function cardMenu(card: Card, set: CardSet, navigate: NavigateFunction) {
  const lib = useLibrary.getState()
  useUI.getState().openMenu({
    title: card.name || 'Untitled card',
    subtitle: set.name,
    items: [
      { label: 'Read card', icon: <Play size={20} />, onSelect: () => usePlayer.getState().playCards([card.id]) },
      { label: card.favorite ? 'Remove from favorites' : 'Add to favorites', icon: card.favorite ? <HeartOff size={20} /> : <Heart size={20} />, onSelect: () => lib.toggleFavorite(card.id) },
      { label: 'Edit card', icon: <Pencil size={20} />, onSelect: () => navigate(`/cards/${card.id}/edit`) },
      {
        label: 'Duplicate',
        icon: <CopyPlus size={20} />,
        onSelect: () => {
          lib.duplicateCard(card.id)
          toast('Card duplicated', 'success')
        },
      },
      {
        label: 'Move to another set',
        icon: <FolderInput size={20} />,
        onSelect: () => {
          const others = useLibrary.getState().sets.filter((s) => s.id !== set.id)
          if (!others.length) return toast('Create another set first.')
          setTimeout(
            () =>
              useUI.getState().openMenu({
                title: 'Move to…',
                items: others.map((s) => ({
                  label: s.name,
                  icon: <FolderInput size={20} />,
                  onSelect: () => {
                    useLibrary.getState().moveCard(card.id, s.id)
                    toast(`Moved to ${s.name}`, 'success')
                  },
                })),
              }),
            50,
          )
        },
      },
      { label: 'Download narration', icon: <Download size={20} />, onSelect: () => void downloadNarration(card) },
      { label: 'Share', icon: <Share2 size={20} />, onSelect: () => setTimeout(() => shareMenu(card.name || 'Card', [{ ...set, cards: [card] }], 'card'), 50) },
      {
        label: 'Delete',
        icon: <Trash2 size={20} />,
        danger: true,
        onSelect: async () => {
          if (await confirmAction({ title: `Delete "${card.name}"?`, message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true })) {
            lib.deleteCard(card.id)
            toast('Card deleted')
          }
        },
      },
    ],
  })
}
