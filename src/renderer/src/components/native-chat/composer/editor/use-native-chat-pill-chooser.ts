import { useContext } from 'react'
import type { NodeViewProps } from '@tiptap/react'
import { closeHistory } from '@tiptap/pm/history'
import { TextSelection } from '@tiptap/pm/state'
import { botMentionContent } from '../../../../../../shared/native-chat/input/composer/dom/bot-mention'
import { NativeChatBotChatChooserContext } from '../../native-chat-room-context'
import type {
  NativeChatBotChatPicker,
  NativeChatMentionChat
} from '../../native-chat-mention-chats'
import { promptLeafString } from './native-chat-prompt-document-text'

/** A chat pill's list: whether it is open, and a pick that swaps the pill where it stands, for the
 *  other kind of pill when the picked chat takes one. */
export function useNativeChatPillChooser(
  { editor, node, getPos }: Pick<NodeViewProps, 'editor' | 'node' | 'getPos'>,
  picker: NativeChatBotChatPicker | undefined,
  /** The bot whose chats list, or Workspaces. */
  listId: string
) {
  const chooser = useContext(NativeChatBotChatChooserContext)
  // Where the pill ends in the draft's text, as the composer finds it.
  const end = (): number | null => {
    const pos = getPos()
    return typeof pos === 'number'
      ? editor.state.doc.textBetween(0, pos + node.nodeSize, '\n', (leaf) =>
          promptLeafString(leaf.type.name, leaf.attrs, leaf.text)
        ).length
      : null
  }
  const close = (): void => {
    chooser?.close()
    // The caret goes back to just after the pill.
    const pos = getPos()
    if (typeof pos === 'number') {
      editor
        .chain()
        .focus()
        .setTextSelection(pos + node.nodeSize)
        .run()
    }
  }
  return {
    open: chooser !== null && chooser.at !== null && chooser.at === end(),
    onOpenChange: (next: boolean): void => {
      const at = end()
      if (next && at !== null) {
        chooser?.open(at)
      } else if (!next) {
        close()
      }
    },
    onPick: (chat: NativeChatMentionChat): void => {
      const pos = getPos()
      const [picked] = chat.reference
        ? [
            {
              type: 'nativeChatAgentReference',
              attrs: { ...chat.reference, agentType: chat.reference.agentType ?? '' }
            }
          ]
        : botMentionContent(picker?.token(listId, chat) ?? '')
      if (typeof pos !== 'number' || !picked) {
        close()
        return
      }
      chooser?.close()
      const { state, view } = editor
      const pill = state.schema.nodeFromJSON(picked)
      // Its own undo step, as a pick from the `@` list is.
      const tr = closeHistory(state.tr).replaceWith(pos, pos + node.nodeSize, pill)
      view.dispatch(tr.setSelection(TextSelection.create(tr.doc, pos + pill.nodeSize)))
      view.dispatch(closeHistory(editor.state.tr))
      editor.commands.focus()
    }
  }
}
