import type { JSONContent } from '@tiptap/react'
import type {
  AgentReferenceNote,
  OrchestrationAgentReference
} from '../../../../../../shared/orchestration/mailbox/orchestration-agent-reference'

/** Turns the `@label`s of a sent message's routing lines back into the pills they were sent from. */
export function seedPromptAgentReferences(
  document: JSONContent,
  notes: readonly AgentReferenceNote[]
): JSONContent {
  return seedPromptMentions(
    document,
    new Map(
      notes.map(({ label, address }) => [
        `@${label}`,
        { label: label.replace(/\\(.)/g, '$1'), address, hostKey: '' }
      ])
    )
  )
}

/** Puts a pill in place of each text `byMention` spells. */
export function seedPromptMentions(
  document: JSONContent,
  byMention: ReadonlyMap<string, OrchestrationAgentReference>
): JSONContent {
  const pattern = new RegExp(
    `(${[...byMention.keys()]
      .sort((a, b) => b.length - a.length)
      .map((mention) => mention.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|')})`,
    'u'
  )
  const seed = (node: JSONContent): JSONContent => ({
    ...node,
    content: node.content?.flatMap((child) =>
      child.type === 'text'
        ? (child.text ?? '').split(pattern).flatMap((piece): JSONContent[] => {
            const reference = byMention.get(piece)
            if (reference) {
              const attrs = { ...reference, agentType: reference.agentType ?? '' }
              return [{ type: 'nativeChatAgentReference', attrs }]
            }
            return piece ? [{ ...child, text: piece }] : []
          })
        : [seed(child)]
    )
  })
  return byMention.size > 0 ? seed(document) : document
}
