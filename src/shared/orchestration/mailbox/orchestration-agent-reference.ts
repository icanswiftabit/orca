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
