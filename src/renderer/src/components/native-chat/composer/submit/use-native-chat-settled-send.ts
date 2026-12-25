import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { mayHoldAgentReferences } from '../../../../../../shared/orchestration/mailbox/orchestration-agent-reference'
import type { NativeChatComposerInput } from '../editor/native-chat-composer-input'

/** Long enough for a chat list read just after the app starts, short enough to pass as sending. */
export const AGENT_PATH_WAIT_MS = 2000

/** Runs a send once the draft holds what its agent pills show. A pill picked moments ago may still be
 *  reading its workspace's path; the send waits for it briefly, then goes with the plain name. */
export function useNativeChatSettledSend(
  inputRef: RefObject<NativeChatComposerInput | null>,
  draftScopeKey: string
): (send: () => void) => void {
  const finishWaiting = useRef<(() => void) | null>(null)
  // Leaving the draft sends it as it stands: Enter was already pressed.
  useLayoutEffect(() => () => finishWaiting.current?.(), [draftScopeKey])
  return useCallback(
    (send) => {
      // Enter again while the first one waits is the same send.
      if (finishWaiting.current) {
        return
      }
      const input = inputRef.current
      const sendNow = (): void => {
        if (input && mayHoldAgentReferences(input.value)) {
          flushSync(() => input.writeAgentLabels?.())
        }
        send()
      }
      const release = (): void => {
        stopWaiting?.()
        finishWaiting.current = null
        for (const type of EDITS) {
          document.removeEventListener(type, onEdit, true)
        }
      }
      const onEdit = (event: Event): void => {
        const typing = event.target instanceof Node && input?.contains?.(event.target)
        if (typing && !(event instanceof KeyboardEvent && KEEPS_WAITING.has(event.key))) {
          release()
          sendNow()
        }
      }
      const stopWaiting = input?.waitForAgentLabels?.(AGENT_PATH_WAIT_MS, (read) => {
        release()
        if (!read) {
          console.warn('Sent an agent mention without its path: reading it took too long.')
        }
        sendNow()
      })
      if (!stopWaiting) {
        sendNow()
        return
      }
      finishWaiting.current = () => {
        release()
        send()
      }
      // What is typed after Enter belongs to the next message.
      for (const type of EDITS) {
        document.addEventListener(type, onEdit, true)
      }
    },
    [inputRef]
  )
}

const EDITS = ['keydown', 'beforeinput', 'compositionstart', 'paste', 'drop'] as const
const KEEPS_WAITING = new Set(['Enter', 'Shift', 'Control', 'Alt', 'Meta'])
