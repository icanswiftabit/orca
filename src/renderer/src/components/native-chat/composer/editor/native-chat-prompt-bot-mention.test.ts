// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react'
import { Node } from '@tiptap/core'
import { Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { afterEach, expect, it } from 'vitest'
import {
  botMentionSpec,
  botMentionText,
  promptDocument
} from '../../../../../../shared/native-chat/input/composer/dom/bot-mention'
import { createPromptTextMapping } from '../../../../../../shared/native-chat/input/composer/dom/prompt-text'
import {
  openNativeChatEditDraft,
  readNativeChatComposerDraft
} from '../../drafts/native-chat-composer-draft-store'
import {
  writeNativeChatDraftCache,
  writeNativeChatDraftDocument
} from '../../drafts/native-chat-draft-views'
import { useNativeChatPickerCompletion } from '../pickers/use-native-chat-picker-completion'
import { nativeChatPromptExtensions } from './native-chat-prompt-extensions'
import { createNativeChatPromptInput } from './native-chat-prompt-input-adapter'
import { createPromptTextPositionTracking } from './native-chat-prompt-text-position'
import { nativeChatPromptPillKey } from './native-chat-prompt-pill-keys'
import { BOT_MENTION_NODE } from './native-chat-prompt-document-text'

let editor: Editor | undefined
afterEach(() => editor?.destroy())

function mentions(doc: Editor['state']['doc']): Record<string, unknown>[] {
  const found: Record<string, unknown>[] = []
  doc.descendants((node) => {
    if (node.type.name === BOT_MENTION_NODE) {
      found.push(node.attrs)
    }
  })
  return found
}

it('round-trips raw UTF-16 offsets and edits each mention as a single atom', () => {
  const local = '[Bot: Relay Scout](bot:b1)'
  const rest = [
    '[Bot: Relay Scout](bot-chat:b1/c1)',
    '[Bot: Relay Scout](bot:b1@s1)',
    '[Bot: Relay Scout](bot:b1@client:i1)',
    String.raw`[Bot: A\[B\]\\C](bot:b2)`,
    '',
    ''
  ].join('\n')
  const raw = `😀 ${local} @Name\n${rest}`
  editor = new Editor({
    extensions: [StarterKit, Node.create(botMentionSpec)],
    content: promptDocument(raw)
  })
  const { promptText, promptTextOffset, promptTextPosition } = createPromptTextMapping((node) =>
    botMentionText(node.attrs)
  )
  const { doc } = editor.state
  expect(mentions(doc)).toHaveLength(5)
  expect(promptText(doc)).toBe(raw)
  expect(promptTextPosition(doc, 4)).toBe(4)
  expect(promptTextPosition(doc, 4, 'after')).toBe(5)
  expect(promptTextOffset(doc, 5)).toBe(3 + local.length)
  expect(promptTextOffset(doc, promptTextPosition(doc, raw.length))).toBe(raw.length)
  editor.commands.setTextSelection(4)
  expect(nativeChatPromptPillKey(editor.view, 'ArrowRight')).toBe(true)
  expect(nativeChatPromptPillKey(editor.view, 'Backspace')).toBe(true)
  expect(promptText(editor.state.doc)).toBe(`😀  @Name\n${rest}`)
  editor.commands.undo()
  editor.commands.setTextSelection(4)
  expect(nativeChatPromptPillKey(editor.view, 'Delete')).toBe(true)
  expect(promptText(editor.state.doc)).toBe(`😀  @Name\n${rest}`)
})

it('keeps a picked agent and its saved draft when its pill renames itself while going in', () => {
  const scopeKey = 'queued-edit:rename'
  openNativeChatEditDraft(scopeKey, { text: 'ask @sco', images: [] })
  const live = new Editor({
    extensions: nativeChatPromptExtensions(),
    content: promptDocument('ask @sco')
  })
  editor = live
  const input = createNativeChatPromptInput({
    editor: live,
    scopeKey,
    adopted: { current: undefined },
    applyPosition: () => {},
    textPositions: createPromptTextPositionTracking()
  })
  live.on('update', () => {
    writeNativeChatDraftDocument(scopeKey, input.value, live.getJSON())
    live.state.doc.descendants((node, position) => {
      if (node.attrs.label === 'scout') {
        live.view.dispatch(live.state.tr.setNodeAttribute(position, 'label', 'Relay › scout'))
      }
    })
  })
  const { result } = renderHook(() =>
    useNativeChatPickerCompletion({
      agent: 'claude',
      terminalTabId: 'tab',
      draft: 'ask @sco',
      caret: 8,
      autocomplete: { mode: 'none' },
      disabledRef: { current: false },
      skillOriginRef: { current: null },
      textareaRef: { current: input },
      isComposing: () => false,
      setDraft: (text) => writeNativeChatDraftCache(scopeKey, text),
      setCaret: () => {},
      setActiveSuggestion: () => {},
      clearDismissed: () => {}
    })
  )
  input.setSelectionRange(8, 8)
  result.current.completeMention('', { label: 'scout', address: 'a1', hostKey: 'local' }, 4)

  const line = [
    { type: 'text', text: 'ask ' },
    {
      type: 'nativeChatAgentReference',
      attrs: { label: 'Relay › scout', address: 'a1', hostKey: 'local', agentType: '' }
    },
    { type: 'text', text: ' ' }
  ]
  expect(live.getJSON().content?.[0].content).toEqual(line)
  expect(readNativeChatComposerDraft(scopeKey)).toMatchObject({
    text: 'ask @Relay › scout (Orca agent a1) ',
    document: { content: [{ content: line }] }
  })
})
