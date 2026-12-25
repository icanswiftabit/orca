import { useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import {
  Node,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type Editor,
  type NodeViewProps
} from '@tiptap/react'
import { Users } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { useWorkspaceChatPath } from '../../../bots/chats/use-workspace-chat-path'
import {
  NativeChatBotChatPickerContext,
  NativeChatBotMentionTargetContext
} from '../../native-chat-room-context'
import { NativeChatBotChatChooser } from './NativeChatBotChatChooser'
import {
  setNativeChatAgentPillLabel,
  writeNativeChatAgentPillLabels
} from './native-chat-agent-pill-labels'
import { useNativeChatPillChooser } from './use-native-chat-pill-chooser'
import { NativeChatPromptPill } from './NativeChatPromptPill'
import {
  agentReferenceToken,
  type OrchestrationAgentReference
} from '../../../../../../shared/orchestration/mailbox/orchestration-agent-reference'
import { closeHistory } from '@tiptap/pm/history'

/** Between a path's steps, in the label as on the pill. */
const PATH_SEPARATOR = ' › '

function AgentReferencePill({ node, selected, editor, getPos }: NodeViewProps): React.JSX.Element {
  const t = useTranslate()
  const stored = String(node.attrs.label)
  const agentType = String(node.attrs.agentType ?? '')
  const address = String(node.attrs.address)
  const picker = useContext(NativeChatBotChatPickerContext)
  const watchAgent = picker?.watchAgent
  useEffect(() => watchAgent?.(address), [watchAgent, address])
  const place = picker?.agentPlace ? picker.agentPlace(address) : null
  const path = useWorkspaceChatPath(place)
  const label = path?.join(PATH_SEPARATOR) ?? stored
  const reading = path === undefined
  const [pill] = useState(() => ({}))
  // Layout, so an Enter right after the pick already finds the pill.
  useLayoutEffect(
    () => setNativeChatAgentPillLabel(editor, pill, { getPos, label, reading }),
    [label, reading, editor, getPos, pill]
  )
  useLayoutEffect(() => () => setNativeChatAgentPillLabel(editor, pill, null), [editor, pill])
  useEffect(() => {
    // Mid-composition the document is the input method's; the send writes the label then.
    if (label !== stored && editor.isEditable && !editor.view.composing) {
      writeNativeChatAgentPillLabels(editor)
    }
  }, [label, stored, editor])
  const [first = '', ...rest] = path ?? stored.split(PATH_SEPARATOR)
  const last = rest.pop()
  const target = useContext(NativeChatBotMentionTargetContext)(place?.bot?.id ?? '')
  const listId = picker?.agentList?.(address) ?? null
  const chooser = useNativeChatPillChooser({ editor, node, getPos }, picker, listId ?? '')
  const drawPill = (trailing?: ReactNode) => (
    <NativeChatPromptPill
      icon={Users}
      // The agent's logo where it was picked from a list that knows it; older drafts keep the generic icon.
      avatar={
        (place?.bot && target?.avatar) ??
        (agentType ? (
          <AgentTypeIcon agentType={agentType} size={12} className="size-3" />
        ) : undefined)
      }
      label={first}
      middle={rest}
      detail={last}
      title={label}
      spokenLabel={t('components.native-chat.composer.agentPillLabel', 'Agent: {{name}}', {
        name: label
      })}
      selected={selected}
      trailing={trailing}
    />
  )
  return (
    <NodeViewWrapper
      as="span"
      className="inline"
      contentEditable={false}
      data-native-chat-agent-reference={node.attrs.address}
    >
      {picker && listId ? (
        <NativeChatBotChatChooser
          picker={picker}
          botId={listId}
          chatId={address}
          {...chooser}
          label={t('components.native-chat.composer.changeChat', 'Change chat')}
        >
          {drawPill}
        </NativeChatBotChatChooser>
      ) : (
        drawPill()
      )}
    </NodeViewWrapper>
  )
}

export const NativeChatAgentReference = Node.create({
  name: 'nativeChatAgentReference',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({
    label: { default: '' },
    address: { default: '' },
    hostKey: { default: '' },
    agentType: { default: '' }
  }),
  addNodeView: () => ReactNodeViewRenderer(AgentReferencePill),
  renderText: ({ node }) =>
    agentReferenceToken({
      label: String(node.attrs.label),
      address: String(node.attrs.address),
      hostKey: String(node.attrs.hostKey)
    }),
  renderHTML: ({ node }) => [
    'span',
    { 'data-native-chat-agent-reference': node.attrs.address },
    `@${node.attrs.label}`
  ]
})

/** A draft holds each agent once: references already in it, or repeated in the list, are skipped. */
export function insertAgentReferences(
  editor: Editor,
  candidates: OrchestrationAgentReference[]
): void {
  if (!editor.isEditable) {
    return
  }
  const present = new Set<string>()
  editor.state.doc.descendants((node) => {
    if (node.type.name === NativeChatAgentReference.name) {
      present.add(`${node.attrs.hostKey}\0${node.attrs.address}`)
    }
  })
  const references = candidates.filter(({ hostKey, address }) => {
    const key = `${hostKey}\0${address}`
    return !present.has(key) && Boolean(present.add(key))
  })
  if (references.length === 0) {
    return
  }
  const { $to } = editor.state.selection
  const nextNode = $to.nodeAfter
  const endsNonFinalLine =
    !nextNode && $to.depth > 0 && $to.after(1) < editor.state.doc.content.size
  const hasRightSeparator = nextNode?.isText ? /^\s/u.test(nextNode.text ?? '') : endsNonFinalLine
  editor.view.dispatch(closeHistory(editor.state.tr))
  editor.commands.insertContent(
    references.flatMap((attrs, index) => [
      {
        type: NativeChatAgentReference.name,
        attrs: { ...attrs, agentType: attrs.agentType ?? '' }
      },
      ...(index < references.length - 1 || !hasRightSeparator ? [{ type: 'text', text: ' ' }] : [])
    ])
  )
  editor.view.dispatch(closeHistory(editor.state.tr))
}
