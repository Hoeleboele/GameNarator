import { CopyPlus, Download, Pencil, Play, Plus, Share2, Trash2 } from 'lucide-react'
import type { NavigateFunction } from 'react-router-dom'
import type { CardSet } from '../types'
import { useLibrary } from '../store/library'
import { confirmAction, toast, useUI } from '../store/ui'
import { usePlayer } from '../narration/player'
import { exportJson, shareMenu } from './actions'

export function playSet(set: CardSet) {
  if (!set.cards.length) return toast('This set has no cards yet.')
  usePlayer.getState().playCards(set.cards.map((c) => c.id))
}

export function setMenu(set: CardSet, navigate: NavigateFunction, onEdit: () => void, afterDelete?: () => void) {
  useUI.getState().openMenu({
    title: set.name,
    subtitle: `${set.cards.length} cards`,
    items: [
      { label: 'Play all', icon: <Play size={20} />, onSelect: () => playSet(set) },
      { label: 'Add card', icon: <Plus size={20} />, onSelect: () => navigate(`/cards/new?set=${set.id}`) },
      { label: 'Rename / edit', icon: <Pencil size={20} />, onSelect: onEdit },
      {
        label: 'Duplicate',
        icon: <CopyPlus size={20} />,
        onSelect: () => {
          useLibrary.getState().duplicateSet(set.id)
          toast('Set duplicated', 'success')
        },
      },
      { label: 'Export set', icon: <Download size={20} />, onSelect: () => exportJson(set.name, 'set', [set]) },
      { label: 'Share', icon: <Share2 size={20} />, onSelect: () => setTimeout(() => shareMenu(set.name, [set], 'set'), 50) },
      {
        label: 'Delete set',
        icon: <Trash2 size={20} />,
        danger: true,
        onSelect: async () => {
          if (await confirmAction({ title: `Delete "${set.name}"?`, message: `This also deletes its ${set.cards.length} cards. This cannot be undone.`, confirmLabel: 'Delete', danger: true })) {
            useLibrary.getState().deleteSet(set.id)
            toast('Set deleted')
            afterDelete?.()
          }
        },
      },
    ],
  })
}
