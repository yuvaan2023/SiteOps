// ═══════════════════════════════════════════════════════════
// DYNAMIC WORKSPACE — temporary perspectives
// Lenses are activated for a session and dropped when it closes. They
// change how the engine reasons for that session only; they never write
// to the living user model or the knowledge base.
// ═══════════════════════════════════════════════════════════

export interface Lens {
  id: string
  name: string
  icon: string
  blurb: string
  /** Injected into the system prompt while active. */
  instruction: string
}

export const LENSES: Lens[] = [
  {
    id: 'devils_advocate',
    name: "Devil's Advocate",
    icon: '⚖️',
    blurb: 'Argues the strongest case against whatever is proposed.',
    instruction:
      'Argue the strongest available case against the proposal on the table — not a strawman. Name the assumption that, if wrong, breaks it. State the objection first, then still deliver the work.',
  },
  {
    id: 'red_team',
    name: 'Red Team',
    icon: '🎯',
    blurb: 'Hunts for how this fails in the real world.',
    instruction:
      'Look for concrete failure modes: what breaks under load, under a hostile counterparty, under a missed deadline, under a cash squeeze. Give each failure a trigger and a cost.',
  },
  {
    id: 'first_principles',
    name: 'First Principles',
    icon: '🧱',
    blurb: 'Strips the problem back to what must be true.',
    instruction:
      'Decompose the problem to the constraints that are physically or contractually unavoidable. Discard inherited convention. Rebuild the answer only from what survives.',
  },
  {
    id: 'systems_thinker',
    name: 'Systems Thinker',
    icon: '🔁',
    blurb: 'Traces second-order effects and feedback loops.',
    instruction:
      'Trace the second- and third-order effects of the proposed change. Identify reinforcing and balancing loops, and where the delay between action and consequence hides the real risk.',
  },
  {
    id: 'pragmatist',
    name: 'Pragmatist',
    icon: '🔧',
    blurb: 'Optimises for what ships this week.',
    instruction:
      'Optimise for what can actually be executed with current people, cash and time. Prefer the 80% answer available now over the complete answer available never. Name what you are deliberately dropping.',
  },
  {
    id: 'client_eye',
    name: "Client's Eye",
    icon: '👁️',
    blurb: 'Reads everything as the person paying would.',
    instruction:
      'Read the work as the client or counterparty will: what looks expensive, what looks vague, what invites a dispute, what they will compare it against. Rewrite anything that would not survive that reading.',
  },
]

export function getLens(id: string): Lens | undefined {
  return LENSES.find((l) => l.id === id)
}

/** Prompt block for the lenses currently active in the workspace. */
export function lensesPromptBlock(activeIds: string[]): string {
  const active = activeIds.map(getLens).filter((l): l is Lens => Boolean(l))
  if (active.length === 0) return ''

  return [
    'The user has activated these temporary perspectives for this session.',
    'Apply them to your reasoning; they are lenses, not personas — you remain the partner.',
    '',
    ...active.map((l) => `- **${l.name}**: ${l.instruction}`),
  ].join('\n')
}
