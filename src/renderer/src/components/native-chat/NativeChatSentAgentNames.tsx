import { useContext, useMemo, type ReactNode } from 'react'
import { agentReferenceNoteLabels } from '../../../../shared/orchestration/mailbox/orchestration-agent-reference'
import {
  isTextBlock,
  type NativeChatMessage
} from '../../../../shared/native-chat/native-chat-types'
import { NativeChatMentionNamesContext } from './native-chat-markdown-mentions'

/** Chips the agents a sent message mentions: the words are drawn without the routing lines that
 *  name them, so the names come from the message itself. */
export function NativeChatSentAgentNames({
  message: { blocks },
  children
}: {
  message: Pick<NativeChatMessage, 'blocks'>
  children: ReactNode
}): React.JSX.Element {
  const names = useContext(NativeChatMentionNamesContext)
  const known = useMemo(() => {
    const agents = blocks.flatMap((block) =>
      isTextBlock(block) ? agentReferenceNoteLabels(block.text) : []
    )
    return agents.length > 0 ? [...(names ?? []), ...agents] : names
  }, [names, blocks])
  return <NativeChatMentionNamesContext value={known}>{children}</NativeChatMentionNamesContext>
}
