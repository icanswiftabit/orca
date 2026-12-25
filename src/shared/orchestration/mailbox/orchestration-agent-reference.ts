import { parseOrcaSessionAddress } from '../../agent-session/identity/orca-session-address'

export type OrchestrationAgentReference = {
  label: string
  address: string
  hostKey: string
  /** The agent's logo on its composer pill; never part of the sent text. */
  agentType?: string
}

export function isPublicOrchestrationAddress(address: string): boolean {
  return (
    /^(?:term_[a-zA-Z0-9_-]+|(?:dispatch|run):[a-zA-Z0-9_-]+)$/.test(address) ||
    parseOrcaSessionAddress(address) !== null
  )
}

export function printableAgentLabel(label: string): string {
  return [...label.replace(/[\r\n\u2028\u2029]/g, ' ')]
    .filter(
      (char) =>
        char.charCodeAt(0) >= 32 && !(char.charCodeAt(0) >= 127 && char.charCodeAt(0) <= 159)
    )
    .join('')
}

// Every printed reference carries this; a draft without it holds no agent reference.
const AGENT_REFERENCE_MARK = ' (Orca agent '

export function mayHoldAgentReferences(text: string): boolean {
  return text.includes(AGENT_REFERENCE_MARK)
}

export function agentReferenceToken(reference: OrchestrationAgentReference): string {
  return `@${reference.label}${AGENT_REFERENCE_MARK}${reference.address})`
}

/** Each printed reference in `text` with where it sits; a label holding `@` starts at its last one. */
export function agentReferencesAt(text: string): { address: string; start: number; end: number }[] {
  return mayHoldAgentReferences(text)
    ? [...text.matchAll(/@[^@\n]* \(Orca agent ([^\s()]+)\)/g)].map((found) => ({
        address: found[1],
        start: found.index,
        end: found.index + found[0].length
      }))
    : []
}

/** The labels `text`'s routing lines name, as its `@label` mentions read once drawn. */
export function agentReferenceNoteLabels(text: string): string[] {
  return [
    ...text.matchAll(
      /\[Orca agent "((?:\\.|[^"\\\n])+)": \S+ — message it with orca orchestration /g
    )
  ].map(([, label]) => label.replace(/\\(.)/g, '$1'))
}

/** The routing line a sent message ends with, one per mentioned agent. */
export function agentReferenceNote(label: string, address: string): string {
  return `[Orca agent "${label}": ${address} — message it with orca orchestration send --to ${address} --subject '<topic>' --body '<message>']`
}

/** A routing line's agent; `label` as the line and the message's `@label` spell it. */
export type AgentReferenceNote = { label: string; address: string }

/** Each kind of routing line: how it starts, what it names, and the line Orca writes for that. */
const NOTE_FORMATS = [
  {
    opening: '[Orca agent "',
    named: /^\[Orca agent "((?:\\.|[^"\\\n])+)": (\S+) /,
    write: agentReferenceNote
  }
]
const NOTE_END = "'<message>']"

function lastNoteOf(text: string): (AgentReferenceNote & { start: number }) | null {
  if (!text.endsWith(NOTE_END)) {
    return null
  }
  for (const { opening, named, write } of NOTE_FORMATS) {
    const start = text.lastIndexOf(opening)
    const line = start === -1 ? '' : text.slice(start)
    const [, label, address] = named.exec(line) ?? []
    if (label && isPublicOrchestrationAddress(address) && line === write(label, address)) {
      return { label, address, start }
    }
  }
  return null
}

/** A sent message's own words, and the routing lines Orca ended it with. Only a block in the exact
 *  layout Orca writes, naming agents the words mention, counts; anything else stays in the words. */
export function splitAgentReferenceNotes(sent: string): {
  text: string
  notes: AgentReferenceNote[]
} {
  const whole = { text: sent, notes: [] }
  const notes: AgentReferenceNote[] = []
  let rest = sent.trimEnd()
  let between: string | undefined
  for (let note = lastNoteOf(rest); note; note = lastNoteOf(rest)) {
    const before = rest.slice(0, note.start)
    // A blank line, then a line each; a goal, and a preview folded to one line, use spaces.
    const lead = /(?:\n\n|\n| )$/.exec(before)?.[0]
    if (!lead || (between && lead !== between && !(between === '\n' && lead === '\n\n'))) {
      return whole
    }
    notes.unshift({ label: note.label, address: note.address })
    rest = before.slice(0, -lead.length)
    if (lead === '\n\n' || (lead === ' ' && !lastNoteOf(rest))) {
      const laidOut = lead !== ' ' || !rest.includes('\n')
      return laidOut && notes.every(({ label }) => rest.includes(`@${label}`))
        ? { text: rest, notes }
        : whole
    }
    between = lead
  }
  return whole
}

export function withoutAgentReferenceNotes(sent: string): string {
  return splitAgentReferenceNotes(sent).text
}

/** Edited words with the routing lines of the agents they still mention, laid out as a send does. */
export function withAgentReferenceNotes(
  text: string,
  notes: readonly AgentReferenceNote[]
): string {
  const kept = notes.filter(({ label }) => text.includes(`@${label}`))
  return kept.length === 0
    ? text
    : `${text}\n\n${kept.map(({ label, address }) => agentReferenceNote(label, address)).join('\n')}`
}
