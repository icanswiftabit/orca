import type { JSONContent } from '@tiptap/react'
import { mayHoldAgentReferences } from '../../../../../../shared/orchestration/mailbox/orchestration-agent-reference'
import { readNativeChatReplyTarget } from '../../composer/reply/native-chat-reply-target'
import type {
  NativeChatComposerDraft,
  NativeChatComposerDraftImage
} from '../../drafts/native-chat-composer-draft-storage'
import { readNativeChatComposerDraft } from '../../drafts/native-chat-composer-draft-store'
import { nativeChatPendingAttachmentSnapshot } from '../../attachments/chips/native-chat-pending-attachment-cache'
import {
  promptDocumentText,
  promptTextContent
} from '../../composer/editor/native-chat-prompt-document-text'
import { nativeChatPastedTextToken } from '../../paste/native-chat-pasted-text-reference'
import { resolveNativeChatPastedText } from '../../paste/native-chat-composer-pasted-text-references'

export function sameQueuedEditImage(
  left: NativeChatComposerDraftImage,
  right: NativeChatComposerDraftImage
): boolean {
  return (
    left.id === right.id &&
    left.path === right.path &&
    left.connectionId === right.connectionId &&
    left.unavailableName === right.unavailableName
  )
}

/** An agent pill renames itself as its workspace's path is read, which is no edit. */
function unlabelled(node: JSONContent): JSONContent {
  return node.type === 'nativeChatAgentReference'
    ? { ...node, attrs: { address: node.attrs?.address } }
    : node.content
      ? { ...node, content: node.content.map(unlabelled) }
      : node
}

/** Compare complete local intent independently of host capability omissions. */
export function nativeChatQueuedEditValueKey(
  scope: string,
  draft: NativeChatComposerDraft = readNativeChatComposerDraft(scope),
  pending = nativeChatPendingAttachmentSnapshot(scope)
): string {
  const document = draft.document && unlabelled(draft.document)
  const text =
    document && mayHoldAgentReferences(draft.text) ? promptDocumentText(document) : draft.text
  return JSON.stringify([
    text,
    document ?? promptTextContent(text),
    draft.images,
    Object.entries(draft.pastedTextFiles ?? {})
      .filter(([id]) => draft.text.includes(nativeChatPastedTextToken(id)))
      .sort(([a], [b]) => a.localeCompare(b)),
    resolveNativeChatPastedText(scope, text),
    pending,
    // Cancelling the card's reply is an edit too.
    readNativeChatReplyTarget(scope)?.id ?? null
  ])
}
