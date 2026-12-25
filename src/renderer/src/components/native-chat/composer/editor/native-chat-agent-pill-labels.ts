import type { Editor } from '@tiptap/core'

/** What an agent pill shows. `reading`: its workspace's path is still being read. */
export type NativeChatAgentPillLabel = {
  getPos: () => number | undefined
  label: string
  reading: boolean
}

type EditorPills = { shown: Map<object, NativeChatAgentPillLabel>; listeners: Set<() => void> }

const pills = new WeakMap<Editor, EditorPills>()

function pillsOf(editor: Editor): EditorPills {
  const found = pills.get(editor) ?? { shown: new Map(), listeners: new Set() }
  pills.set(editor, found)
  return found
}

/** Records what the pill `key` shows now; null once it is gone. */
export function setNativeChatAgentPillLabel(
  editor: Editor,
  key: object,
  pill: NativeChatAgentPillLabel | null
): void {
  const { shown, listeners } = pillsOf(editor)
  if (pill) {
    shown.set(key, pill)
  } else {
    shown.delete(key)
  }
  listeners.forEach((listener) => listener())
}

/** Puts the labels the pills show into the document, which the sent text and later restores read. */
export function writeNativeChatAgentPillLabels(editor: Editor): void {
  const { doc, tr } = editor.state
  for (const { getPos, label } of pillsOf(editor).shown.values()) {
    const pos = getPos() ?? -1
    const node = pos < 0 ? null : doc.nodeAt(pos)
    if (node?.type.name === 'nativeChatAgentReference' && node.attrs.label !== label) {
      tr.setNodeAttribute(pos, 'label', label)
    }
  }
  if (tr.docChanged) {
    // Not an edit, so undo skips it.
    editor.view.dispatch(tr.setMeta('addToHistory', false))
  }
}

const readingPath = (editor: Editor): boolean =>
  [...pillsOf(editor).shown.values()].some(({ reading }) => reading)

/** Calls `done` once every pill's path is read, or after `limitMs`; null when none is being read. */
export function waitForNativeChatAgentPillPaths(
  editor: Editor,
  limitMs: number,
  done: (read: boolean) => void
): (() => void) | null {
  if (!readingPath(editor)) {
    return null
  }
  const { listeners } = pillsOf(editor)
  const stop = (): void => {
    clearTimeout(timer)
    listeners.delete(check)
  }
  const check = (): void => {
    if (!readingPath(editor)) {
      stop()
      // A pill reports from inside React's commit, where the send couldn't flush the new text.
      queueMicrotask(() => done(true))
    }
  }
  const timer = setTimeout(() => {
    stop()
    done(false)
  }, limitMs)
  listeners.add(check)
  return stop
}
