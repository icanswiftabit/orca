import type { JSONContent } from '@tiptap/react'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { EditorView } from '@tiptap/pm/view'
import { currentClipboardCopy } from '@/lib/clipboard/clipboard-copy-order'
import { toLfPastedText } from '@/lib/clipboard/clipboard-line-endings'
import {
  isTextBlock,
  type NativeChatBlock
} from '../../../../../shared/native-chat/native-chat-types'
import {
  agentReferenceToken,
  splitAgentReferenceNotes,
  type OrchestrationAgentReference
} from '../../../../../shared/orchestration/mailbox/orchestration-agent-reference'
import { PATH_SEPARATOR } from '../../bots/chats/workspace-chat-label'
import { pastePromptContent } from '../composer/editor/native-chat-prompt-document'
import { promptTextContent } from '../composer/editor/native-chat-prompt-document-text'
import { seedPromptMentions } from '../composer/editor/native-chat-prompt-mention-seeds'

/** A mention as copied text spells it, and the chat it names. */
export type CopiedMention = { spelled: string; reference: OrchestrationAgentReference }

const AGENT_REFERENCE_NODE = 'nativeChatAgentReference'
const SENT_BUBBLE = '[data-native-chat-user-bubble]'

// Kept off the DOM: a native copy would put an attribute's address in the clipboard's HTML.
const sentBlocks = new WeakMap<Element, readonly NativeChatBlock[]>()

/** The last copy that held workspace chat mentions: its plain text has only their names. */
let copied: {
  text: string
  mentions: ReadonlyMap<string, OrchestrationAgentReference>
  isLatest: () => boolean
} | null = null

const comparable = (text: string): string => toLfPastedText(text).trim()

export function setSentBubbleBlocks(bubble: Element, blocks: readonly NativeChatBlock[]): void {
  sentBlocks.set(bubble, blocks)
}

export function sentMentions(blocks: readonly NativeChatBlock[]): CopiedMention[] {
  return blocks
    .flatMap((block) => (isTextBlock(block) ? splitAgentReferenceNotes(block.text).notes : []))
    .flatMap(({ label, address }) => {
      const shown = label.replace(/\\(.)/g, '$1')
      const reference = { label: shown, address, hostKey: '' }
      return [...new Set([label, shown])].map((name) => ({ spelled: `@${name}`, reference }))
    })
}

/** The mentions of the sent messages drawn in `root`, or only of those `range` touches. */
export function drawnMentions(root: Element | null | undefined, range?: Range): CopiedMention[] {
  return [...(root?.querySelectorAll(SENT_BUBBLE) ?? [])]
    .filter((bubble) => !range || range.intersectsNode(bubble))
    .flatMap((bubble) => sentMentions(sentBlocks.get(bubble) ?? []))
}

export function selectedMentions(root: Element | null | undefined): CopiedMention[] {
  const selection = window.getSelection()
  return selection && selection.rangeCount > 0 && !selection.isCollapsed
    ? drawnMentions(root, selection.getRangeAt(0))
    : []
}

export function promptMentions(content: Pick<ProseMirrorNode, 'descendants'>): CopiedMention[] {
  const mentions: CopiedMention[] = []
  content.descendants(({ type, attrs }) => {
    if (type.name === AGENT_REFERENCE_NODE) {
      const reference = {
        label: String(attrs.label),
        address: String(attrs.address),
        hostKey: String(attrs.hostKey),
        agentType: String(attrs.agentType)
      }
      mentions.push({ spelled: agentReferenceToken(reference), reference })
    }
  })
  return mentions
}

/** Call once `text` is on the clipboard, so a later copy inside Orca drops these. */
export function rememberCopiedMentions(text: string, mentions: readonly CopiedMention[]): void {
  const chats = new Map<string, OrchestrationAgentReference>()
  const ambiguous = new Set<string>()
  for (const { spelled, reference } of mentions) {
    if (!reference.label.includes(PATH_SEPARATOR)) {
      continue
    }
    if ((chats.get(spelled)?.address ?? reference.address) !== reference.address) {
      ambiguous.add(spelled)
    }
    chats.set(spelled, reference)
  }
  ambiguous.forEach((spelled) => chats.delete(spelled))
  if (chats.size > 0) {
    copied = { text: comparable(text), mentions: chats, isLatest: currentClipboardCopy() }
  }
}

/** Only the very text Orca copied last gets its mentions back:
 *  a name alone can point to another chat. */
function pastedPromptContent(text: string): JSONContent {
  const content = promptTextContent(text)
  if (!copied || comparable(text) !== copied.text || !copied.isLatest()) {
    return content
  }
  return seedPromptMentions(content, copied.mentions)
}

export function pastePromptText(view: EditorView, text: string): void {
  pastePromptContent(view, view.state.schema.nodeFromJSON(pastedPromptContent(text)))
}
