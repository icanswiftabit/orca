import { useMemo } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { Bot } from '../../../../../shared/bot-types'
import { createWorkspaceOriginChatResolver } from '../../../../../shared/bots/sidebar/bot-sidebar-chat-groups'
import { useBotOwnChatTree } from '../chat-tree/use-bot-chat-tree'
import type { WorkspacePath } from './use-bot-nested-workspaces'

/** Where a workspace's chat sits: the bot it is under, if any, the workspaces above its own, and
 *  what its own step says. */
export type WorkspaceChatPlace = { bot: Bot | null; workspaces: WorkspacePath; own: string }

/** The place as the sidebar nests it, outermost first; null until its bot's chats are read. The bot
 *  chat that started the workspace is left out when nothing recorded one. */
export function useWorkspaceChatPath(place: WorkspaceChatPlace | null): readonly string[] | null {
  const t = useTranslate()
  const { chats, workspaceChats, workspaceChatsByHost, state } = useBotOwnChatTree(
    place?.bot ?? null
  )
  return useMemo(() => {
    if (!place) {
      return null
    }
    const { bot, workspaces, own } = place
    const steps = [...workspaces.slice(0, -1).map((row) => row.displayName), own]
    if (!bot) {
      return steps.map(oneLine)
    }
    if (state !== 'ready') {
      return null
    }
    const home = chats.find((chat) => chat.origin === 'home' && !chat.closed)?.chatId
    // Home Chat here is also where the host puts a workspace no chat is known to have started.
    const placed = Object.fromEntries(
      Object.entries(workspaceChats).filter(([, chatId]) => chatId !== home)
    )
    const originOf = createWorkspaceOriginChatResolver(
      chats,
      workspaces,
      placed,
      workspaceChatsByHost,
      bot.hostId
    )
    const originId = originOf(workspaces[0])
    const origin = chats.find((chat) => chat.chatId === originId)
    const title =
      origin?.origin === 'home'
        ? t('bots.chats.home', 'Home Chat')
        : origin && (origin.title || t('bots.chats.untitled', 'New chat'))
    return [bot.name, ...(title ? [title] : []), ...steps].map(oneLine)
  }, [place, chats, workspaceChats, workspaceChatsByHost, state, t])
}

const oneLine = (name: string): string => name.replace(/\s+/g, ' ').trim()
