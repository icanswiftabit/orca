// One level under a bot (or Workspaces) in the `@` list: the chats this chat can mail now, and how a
// picked one reads.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { botMentionsAt } from '../../../../shared/bots/turns/bot-mention-context'
import {
  agentReferencesAt,
  type OrchestrationAgentReference
} from '../../../../shared/orchestration/mailbox/orchestration-agent-reference'
import type { WorkspaceChatPlace } from '../bots/chats/use-workspace-chat-path'
import type { NativeChatRoomMention } from './composer/native-chat-composer-types'

/** Workspaces' place among the bot ids chats open under; the colon keeps it from being a bot's. */
export const WORKSPACE_CHATS_ID = 'workspaces:'

/** One of a bot's chats, as its row in the bot's Activity panel shows it. */
export type NativeChatMentionChat = {
  id: string
  title: string
  /** What typing after the bot filters on: the title and the second line. */
  search: string
  icon: ReactNode
  line: ReactNode
  time: string | null
  /** Picking it gives the plain bot pill: another bot's Home Chat, which `bot:` alone reaches. */
  plain: boolean
  /** A workspace's chat: picking it puts this agent's pill in the draft instead of a bot's. */
  reference?: OrchestrationAgentReference
  /** The workspace it is listed under; chats of one workspace are next to each other. */
  group?: { id: string; name: string; detail: string }
}

export type NativeChatMentionChatsView =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; chats: readonly NativeChatMentionChat[] }

/** A picked chat as Send may carry it: still being checked, fine, or not, with why in a sentence. */
export type NativeChatBotChatPick =
  | { state: 'checking' }
  | { state: 'ok' }
  | { state: 'unavailable'; why: ReactNode; retry?: () => void }

/** A chat composer's way into its bots' chats; absent where none can be picked. */
export type NativeChatBotChatPicker = {
  /** The bot's row offers Chats ›: its host takes chat picks and it isn't paused. */
  offers: (botId: string) => boolean
  /** The chat's own bot, listed first. */
  selfId: string | null
  /** Picking the row (Enter, Tab, a click) opens its chats: the chat's own bot, or Workspaces. */
  opensOnPick: (botId: string) => boolean
  workspaces?: NativeChatRoomMention
  /** The bots the draft's chat pills name, so their chats are read and kept current. */
  watch: (botIds: readonly string[]) => void
  /** Starts reading the bot's chats, as a highlighted row does. */
  prefetch: (botId: string) => void
  /** The bot whose chats a list shows now; null closes it. */
  view: (botId: string | null) => void
  shown: {
    botId: string
    name: string
    avatar: ReactNode
    chats: NativeChatMentionChatsView
  } | null
  retry: () => void
  /** The list an agent pill's chat is changed in: the bot its workspace is nested under, else
   *  Workspaces; null when it isn't an open chat here. Answers only for watched pills. */
  agentList?: (address: string) => string | null
  /** Where that chat's workspace is nested, for the pill's path; null as for `agentList`, undefined
   *  while the chats are being read. */
  agentPlace?: (address: string) => WorkspaceChatPlace | null | undefined
  /** Keeps `agentList` and `agentPlace` answering for a pill until the returned release. */
  watchAgent?: (address: string) => () => void
  /** What picking `chat` (null: the bot alone) puts in the draft. */
  token: (botId: string, chat: NativeChatMentionChat | null) => string
  /** Whether Send may carry a picked chat; a host that can't take chat picks never may. */
  pick: (botId: string, chatId: string) => NativeChatBotChatPick
  /** The picked chat's title as it reads now, looked up by id. */
  title: (botId: string, chatId: string) => ReactNode
}

/** The draft's chat pills, kept checked: the first one Send can't carry, and which pill's chat list
 *  is open. Nothing is sent in a picked chat's place, so any doubt holds Send. */
export function useBotChatPillChecks(draft: string, picker: NativeChatBotChatPicker | undefined) {
  const pills = useMemo(() => botMentionsAt(draft), [draft])
  const chatBots = useMemo(
    () => [...new Set(pills.filter((pill) => pill.chatId).map((pill) => pill.id))],
    [pills]
  )
  const watch = picker?.watch
  const watchKey = chatBots.join('|')
  useEffect(() => {
    watch?.(watchKey ? watchKey.split('|') : [])
  }, [watch, watchKey])
  const held = firstHeldPill(pills, picker)
  const [at, setAt] = useState<number | null>(null)
  const chooser = useMemo(
    () => ({ at, open: (end: number) => setAt(end), close: () => setAt(null) }),
    [at]
  )
  return useMemo(() => ({ held, chooser }), [held, chooser])
}

/** Where the pill beside the caret ends, if it has a chat list; the pill before the caret wins. */
export function chatListPillAt(
  draft: string,
  caret: number,
  picker: NativeChatBotChatPicker | undefined
): number | null {
  const pill = [...botMentionsAt(draft), ...agentReferencesAt(draft)]
    .toSorted((a, b) => a.start - b.start)
    .find(({ start, end }) => start <= caret && caret <= end + 1)
  if (!pill || !picker) {
    return null
  }
  const lists =
    'address' in pill
      ? Boolean(picker.agentList?.(pill.address))
      : Boolean(pill.chatId) || picker.offers(pill.id)
  return lists ? pill.end : null
}

/** The first chat pill Send can't carry yet; null when none. */
function firstHeldPill(
  pills: ReturnType<typeof botMentionsAt>,
  picker: NativeChatBotChatPicker | undefined
) {
  for (const pill of pills) {
    if (!pill.chatId) {
      continue
    }
    const pick = picker
      ? picker.pick(pill.id, pill.chatId)
      : // No bots known here: nothing can say the chat takes mail.
        { state: 'checking' as const }
    if (pick.state !== 'ok') {
      return { ...pill, pick }
    }
  }
  return null
}
