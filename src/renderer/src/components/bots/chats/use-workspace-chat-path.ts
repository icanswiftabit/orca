import { useMemo } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { Bot } from '../../../../../shared/bot-types'
import { groupBotWorkspacesByChat } from '../../../../../shared/bots/sidebar/bot-sidebar-chat-groups'
import type { Worktree } from '../../../../../shared/worktree/types'
import { useBotOwnChatTree } from '../chat-tree/use-bot-chat-tree'
import { useBotLineLive, useLiveWorkspaceStatuses } from '../work/use-bot-worker-statuses'
import { useBotStatusWorkers } from '@/lib/bot-own-work'
import type { SidebarWorkspacePath, WorkspacePath } from './use-bot-nested-workspaces'

/** Where a workspace's chat sits: the bot it is under, if any, with the bot's top workspaces, the
 *  workspaces above its own, there and in the whole sidebar, and what its own step says. */
export type WorkspaceChatPlace = {
  bot: Bot | null
  roots: readonly Worktree[]
  workspaces: WorkspacePath
  sidebar: SidebarWorkspacePath
  own: string
}

const NO_ROOTS: readonly Worktree[] = []

/** The place as the sidebar nests it, outermost first; undefined while the place or its bot's chats
 *  are being read, null when they can't be. The chat step is the one the sidebar lists the workspace
 *  under, left out when it lists it under none. */
export function useWorkspaceChatPath(
  place: WorkspaceChatPlace | null | undefined
): readonly string[] | null | undefined {
  const t = useTranslate()
  const bot = place?.bot ?? null
  const { chats, workspaceChats, workspaceChatsByHost, state } = useBotOwnChatTree(bot)
  const viewed = useBotStatusWorkers(bot, bot && place ? place.roots : NO_ROOTS)
  const viewedIds = useMemo(() => viewed.map(({ id }) => id), [viewed])
  const lineLive = useBotLineLive(useLiveWorkspaceStatuses(viewedIds))
  return useMemo(() => {
    if (!place) {
      return place
    }
    const { roots, workspaces, own } = place
    const steps = [...workspaces.slice(0, -1).map((row) => row.displayName), own]
    if (!bot) {
      return steps.map(oneLine)
    }
    if (state !== 'ready') {
      return state === 'loading' ? undefined : null
    }
    const chat = groupBotWorkspacesByChat(
      chats,
      roots,
      workspaceChats,
      lineLive,
      workspaceChatsByHost,
      bot.hostId
    ).find((group) => group.workspaces.includes(workspaces[0]))?.chat
    const title =
      chat?.origin === 'home'
        ? t('bots.chats.home', 'Home Chat')
        : chat && (chat.title || t('bots.chats.untitled', 'New chat'))
    return [bot.name, ...(title ? [title] : []), ...steps].map(oneLine)
  }, [place, bot, chats, workspaceChats, workspaceChatsByHost, lineLive, state, t])
}

const oneLine = (name: string): string => name.replace(/\s+/g, ' ').trim()
