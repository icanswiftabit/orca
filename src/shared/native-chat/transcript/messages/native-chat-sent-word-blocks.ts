import { withoutAgentReferenceNotes } from '../../../orchestration/mailbox/orchestration-agent-reference'
import { isTextBlock, type NativeChatBlock, type NativeChatMessage } from '../../native-chat-types'
import { withoutSentImagePromptMarkers } from '../images/native-chat-sent-image-prompt-markers'

// Keyed by block array so downstream row-content caches keep hitting across renders.
const wordBlocks = new WeakMap<readonly NativeChatBlock[], NativeChatBlock[]>()

/** A user message's blocks without what its send wrote for the agent: `[Image #k]` markers, and the
 *  routing lines of mentioned agents. Another agent's or a connector's words keep such lines. */
export function nativeChatSentWordBlocks(
  message: Pick<NativeChatMessage, 'role' | 'blocks'> &
    Partial<Pick<NativeChatMessage, 'from' | 'asker'>>
): NativeChatBlock[] {
  const unmarked = withoutSentImagePromptMarkers(message)
  if (message.role !== 'user' || message.from || message.asker) {
    return unmarked
  }
  const cached = wordBlocks.get(message.blocks)
  if (cached) {
    return cached
  }
  let changed = false
  const blocks = unmarked.map((block) => {
    const text = isTextBlock(block) ? withoutAgentReferenceNotes(block.text) : null
    if (!isTextBlock(block) || text === null || text === block.text) {
      return block
    }
    changed = true
    return { ...block, text }
  })
  const result = changed ? blocks : unmarked
  wordBlocks.set(message.blocks, result)
  return result
}
