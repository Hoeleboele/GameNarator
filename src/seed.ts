import { useLibrary } from './store/library'
import type { Card } from './types'

const SEED_KEY = 'cfn.seeded'

const sample: { set: string; description: string; cards: Pick<Card, 'name' | 'flavorText' | 'tags' | 'voicePreset'>[] }[] = [
  {
    set: 'Heroes',
    description: 'Champions who stand against the dark.',
    cards: [
      { name: 'The Last Knight', flavorText: 'The light had already faded. He stood anyway.', tags: ['knight', 'legendary'], voicePreset: 'Noble Hero' },
      { name: 'Shield Bearer', flavorText: 'Every wall is only as strong as the one who holds it.', tags: ['defender'], voicePreset: 'Fantasy Narrator' },
    ],
  },
  {
    set: 'Monsters',
    description: 'Things that wake when the sky darkens.',
    cards: [{ name: 'The Ancient Dragon', flavorText: 'When the sky darkened, even kings fell silent.', tags: ['dragon', 'legendary'], voicePreset: 'Ancient Dragon' }],
  },
]

/** Adds a small starter collection the first time the app opens with an empty library. */
export function seedIfFirstRun() {
  if (localStorage.getItem(SEED_KEY)) return
  localStorage.setItem(SEED_KEY, '1')
  const lib = useLibrary.getState()
  if (lib.sets.length) return
  for (const s of sample) {
    const created = lib.addSet(s.set, s.description)
    for (const c of s.cards) lib.addCard(created.id, c)
  }
}
