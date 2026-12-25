import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { NativeChatMessage } from '../../../../shared/native-chat/native-chat-types'
import {
  nativeChatAnswerAgents,
  type nativeChatAnswerMentionFinder
} from '../../../../shared/native-chat/transcript/messages/native-chat-answer-mentions'
import type { MarkdownNode } from './native-chat-markdown-mentions'

const AnswerAgentsByMessageContext = createContext<ReadonlyMap<string, string> | null>(null)

/** The agents a drawn answer may name, as `nativeChatAnswerAgents` gives them; empty elsewhere. */
export const NativeChatAnswerAgentsContext = createContext('')

/** Lets the answers in `messages` draw the agents mentioned before them as mentions. */
export function NativeChatAnswerAgentsScope({
  messages,
  children
}: {
  messages: readonly NativeChatMessage[]
  children: ReactNode
}): React.JSX.Element {
  const agents = useMemo(() => nativeChatAnswerAgents(messages), [messages])
  return <AnswerAgentsByMessageContext value={agents}>{children}</AnswerAgentsByMessageContext>
}

export function NativeChatAnswerAgents({
  messageId,
  children
}: {
  messageId: string
  children: ReactNode
}): React.JSX.Element {
  // A string, so an answer re-renders only when its own agents change.
  const agents = useContext(AnswerAgentsByMessageContext)?.get(messageId) ?? ''
  return <NativeChatAnswerAgentsContext value={agents}>{children}</NativeChatAnswerAgentsContext>
}

const TEXT_CONTAINERS = new Set(['paragraph', 'heading', 'tableCell'])
const STYLES = new Set(['strong', 'emphasis', 'delete'])
const RAW_CODE_OR_LINK = /<(?:a|code|kbd|pre|samp)\b/i

type TextRow = { text: string; pieces: { node: MarkdownNode; start: number; end: number }[] }

/** The words a reader sees in a row, with the text nodes a mention may be drawn in; code and links
 *  are read, so a name glued to one isn't whole, but never drawn in. */
function readText(node: MarkdownNode, row: TextRow, open = true): void {
  if (node.type === 'break') {
    row.text += '\n'
  }
  if (node.value !== undefined && node.type !== 'html') {
    const start = row.text.length
    row.text += node.value
    if (open && node.type === 'text' && !node.data) {
      row.pieces.push({ node, start, end: row.text.length })
    }
  }
  for (const child of node.children ?? []) {
    readText(child, row, open && (child.type === 'text' || STYLES.has(child.type)))
  }
}

/** Draws the mentions `find` gives in every paragraph, heading and table cell under `tree`. */
export function drawAnswerMentions(
  tree: MarkdownNode,
  source: string,
  find: ReturnType<typeof nativeChatAnswerMentionFinder>,
  mention: (text: string, before: string, unfinished: boolean) => MarkdownNode
): void {
  if (!TEXT_CONTAINERS.has(tree.type)) {
    for (const child of tree.children ?? []) {
      drawAnswerMentions(child, source, find, mention)
    }
    return
  }
  if (
    tree.children?.some(({ type, value }) => type === 'html' && RAW_CODE_OR_LINK.test(value ?? ''))
  ) {
    return
  }
  const row: TextRow = { text: '', pieces: [] }
  readText(tree, row)
  const mentions = find(row.text)
  if (mentions.length === 0) {
    return
  }
  const drawn = new Map<MarkdownNode, MarkdownNode[]>()
  for (const { node, start, end } of row.pieces) {
    const inside = mentions.filter((at) => at.start >= start && at.end <= end)
    if (inside.length === 0) {
      continue
    }
    const parts: MarkdownNode[] = []
    let from = start
    const plain = (to: number): void => {
      if (to > from) {
        parts.push({ type: 'text', value: row.text.slice(from, to) })
      }
    }
    // Text still arriving may go on: "scout-1" can become "scout-12".
    const last = /^[*_~]*$/.test(source.slice(node.position?.end?.offset ?? 0))
    for (const at of inside) {
      plain(at.start)
      parts.push(mention(row.text.slice(at.start, at.end), at.before, last && at.end === end))
      from = at.end
    }
    plain(end)
    drawn.set(node, parts)
  }
  replaceDrawn(tree, drawn)
}

function replaceDrawn(node: MarkdownNode, drawn: ReadonlyMap<MarkdownNode, MarkdownNode[]>): void {
  node.children = node.children?.flatMap((child) => {
    replaceDrawn(child, drawn)
    return drawn.get(child) ?? [child]
  })
}
