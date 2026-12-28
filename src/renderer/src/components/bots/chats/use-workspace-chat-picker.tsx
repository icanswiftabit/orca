// Mail reaches a chat only on the host that runs it, so only the composing chat's host is listed.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FolderGit2 } from 'lucide-react'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiShortTimeAgo } from '@/i18n/short-time-ago'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { agentStateLabel } from '@/components/agent/status/AgentStateDot'
import { branchDisplayName } from '@/components/sidebar/workspace-card/identity/worktree-branch-display'
import { useBotHostVerified } from '@/lib/bot-host-status'
import { callBotRpc } from '@/lib/bot-hosts'
import { RuntimeRpcCallError } from '@/runtime/rpc/calls/runtime-rpc-result'
import type {
  AgentConversationRow,
  AgentListResult
} from '../../../../../shared/agent-conversations/agent-conversation-contracts'
import {
  formatOrcaSessionAddress,
  isOrcaSessionId
} from '../../../../../shared/agent-session/identity/orca-session-address'
import { chatPaneKeySessionId } from '../../../../../shared/agent-session/view/chat-pane-address'
import type { Bot } from '../../../../../shared/bot-types'
import { botChatIdLabel } from '../../../../../shared/bots/turns/bot-mention-context'
import { ellipsizeCodeUnits } from '../../../../../shared/text/surrogate-safe-text-slice'
import { isBotGroupMemberSession } from '../../../../../shared/bots/bot-group'
import {
  LOCAL_EXECUTION_HOST_ID,
  type ExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import { folderWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'
import {
  WORKSPACE_CHATS_ID,
  type NativeChatBotChatPicker,
  type NativeChatMentionChat,
  type NativeChatMentionChatsView
} from '../../native-chat/native-chat-mention-chats'
import { useBotNestedWorkspaces, useSidebarWorkspacePath } from './use-bot-nested-workspaces'
import type { WorkspaceChatPlace } from './use-workspace-chat-path'
import { useBotHostLabel } from '../hosts/use-bot-host-label'

const READ_TIMEOUT_MS = 15_000
/** Short enough that the workspace's name stays in view before it. */
const OWN_STEP_TITLE_MAX = 24

type Read = { hostId: ExecutionHostId } & (
  | { status: 'loading' }
  | { status: 'error'; tooOld: boolean }
  | { status: 'ready'; agents: readonly AgentConversationRow[] }
)

function useWorkspaceChatsRead(hostId: ExecutionHostId | null) {
  const [latest, setLatest] = useState<Read | null>(null)
  const inFlight = useRef<ExecutionHostId | null>(null)
  const request = useCallback(() => {
    if (hostId === null || inFlight.current === hostId) {
      return
    }
    inFlight.current = hostId
    setLatest((read) =>
      read?.hostId === hostId && read.status === 'ready' ? read : { hostId, status: 'loading' }
    )
    const settle = (read: Read): void => {
      if (inFlight.current === hostId) {
        inFlight.current = null
        setLatest(read)
      }
    }
    void callBotRpc<AgentListResult>(
      { hostId },
      'agent.list',
      { includeUnstarted: true },
      { timeoutMs: READ_TIMEOUT_MS }
    )
      .then(({ agents }) => settle({ hostId, status: 'ready', agents }))
      .catch((error: unknown) =>
        settle({
          hostId,
          status: 'error',
          tooOld: error instanceof RuntimeRpcCallError && error.code === 'method_not_found'
        })
      )
  }, [hostId])
  return { read: latest?.hostId === hostId ? latest : null, request }
}

/** The drafts' agent pills; the chats are read when one appears and when the host connects. */
function useWatchedAgents(hostId: ExecutionHostId | null, request: () => void) {
  const [watched, setWatched] = useState<readonly string[]>([])
  const connected = useBotHostVerified(hostId ?? LOCAL_EXECUTION_HOST_ID)
  const watchAgent = useCallback((address: string) => {
    setWatched((current) => [...current, address])
    return () => setWatched((current) => current.toSpliced(current.lastIndexOf(address), 1))
  }, [])
  useEffect(() => {
    if (watched.length > 0 && connected) {
      request()
    }
  }, [watched, connected, request])
  return { watched, watchAgent }
}

export function useWorkspaceChatPicker(
  bots: NativeChatBotChatPicker,
  hostId: ExecutionHostId | null,
  hostBots: readonly Bot[],
  caller: string | null
): NativeChatBotChatPicker {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const hostLabel = useBotHostLabel(hostId ?? LOCAL_EXECUTION_HOST_ID)
  const [viewing, setViewing] = useState<string | null>(null)
  const { read, request } = useWorkspaceChatsRead(hostId)
  useEffect(() => {
    if (viewing !== null) {
      request()
    }
  }, [viewing, request])
  const { view: viewBot } = bots
  // Stable, as an open list's effect depends on it.
  const view = useCallback(
    (id: string | null) => {
      setViewing(id)
      viewBot(isWorkspaces(id) ? null : id)
    },
    [viewBot]
  )
  const name = t('components.native-chat.composer.workspaces', 'Workspaces')

  const { watched, watchAgent } = useWatchedAgents(hostId, request)
  const nesting = useMemo(
    () =>
      hostId === null
        ? []
        : watched.length > 0
          ? hostBots
          : hostBots.filter((bot) => bot.id === viewing),
    [hostId, watched, hostBots, viewing]
  )
  const nested = useBotNestedWorkspaces(nesting)
  const sidebarPath = useSidebarWorkspacePath(watched.length > 0, hostId)
  const offered = useMemo(() => {
    const homes = new Set(
      hostBots.flatMap(({ folderWorkspaceId: id }) => (id ? [folderWorkspaceKey(id)] : []))
    )
    return read?.status === 'ready' ? offeredChats(read.agents, homes, caller) : []
  }, [read, hostBots, caller])

  const chats = useMemo((): NativeChatMentionChatsView | null => {
    if (!isWorkspaces(viewing) || hostId === null) {
      return null
    }
    if (read === null || read.status === 'loading') {
      return { status: 'loading' }
    }
    if (read.status === 'error') {
      return { status: 'error', message: loadFailedText(read.tooOld, hostLabel, t) }
    }
    return {
      status: 'ready',
      chats: offered.map((chat) => workspaceChat(chat, hostId, t, intlLocale))
    }
  }, [viewing, hostId, read, hostLabel, offered, t, intlLocale])

  const botShown = useMemo((): NativeChatBotChatPicker['shown'] => {
    const { shown } = bots
    if (hostId === null || shown?.chats.status !== 'ready' || shown.botId !== viewing) {
      return shown
    }
    const under = offered
      .filter(({ row }) => nested.get(shown.botId)?.paths.has(row.worktreeId))
      .map((chat) => nestedChat(workspaceChat(chat, hostId, t, intlLocale), chat.row))
    return under.length === 0
      ? shown
      : { ...shown, chats: { status: 'ready', chats: [...shown.chats.chats, ...under] } }
  }, [bots, hostId, viewing, offered, nested, t, intlLocale])

  const { offers } = bots
  const places = useMemo(
    () =>
      new Map(
        offered
          .filter(({ address }) => watched.includes(address))
          .map((chat): [string, WorkspaceChatPlace] => {
            const { worktreeId } = chat.row
            const bot = hostBots.find(({ id }) => nested.get(id)?.paths.has(worktreeId)) ?? null
            const under = bot && nested.get(bot.id)
            const sidebar = sidebarPath(worktreeId)
            return [
              chat.address,
              {
                bot,
                roots: under?.roots ?? [],
                workspaces: under?.paths.get(worktreeId) ?? sidebar.path,
                sidebar,
                own: ownStep(chat, offered)
              }
            ]
          })
      ),
    [offered, watched, hostBots, nested, sidebarPath]
  )
  const reading = read === null || read.status === 'loading'
  const agentPlace = useCallback(
    (address: string) =>
      places.get(address) ?? (reading || !watched.includes(address) ? undefined : null),
    [places, reading, watched]
  )
  const agentList = useCallback(
    (address: string): string | null => {
      const place = places.get(address)
      return place ? (place.bot && offers(place.bot.id) ? place.bot.id : WORKSPACE_CHATS_ID) : null
    },
    [places, offers]
  )

  return useMemo(() => {
    if (hostId === null) {
      return bots
    }
    return {
      ...bots,
      workspaces: {
        name,
        key: WORKSPACE_CHATS_ID,
        id: WORKSPACE_CHATS_ID,
        icon: <FolderGit2 aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      },
      offers: (id) => isWorkspaces(id) || bots.offers(id),
      opensOnPick: (id) => isWorkspaces(id) || bots.opensOnPick(id),
      prefetch: (id) => {
        if (isWorkspaces(id) || read === null) {
          request()
        }
        if (!isWorkspaces(id)) {
          bots.prefetch(id)
        }
      },
      view,
      agentList,
      agentPlace,
      watchAgent,
      shown: chats
        ? {
            botId: WORKSPACE_CHATS_ID,
            name,
            avatar: <FolderGit2 className="size-4 text-muted-foreground" />,
            chats
          }
        : botShown,
      retry: () => {
        request()
        if (!isWorkspaces(viewing)) {
          bots.retry()
        }
      }
    }
  }, [
    bots,
    hostId,
    name,
    chats,
    botShown,
    viewing,
    read,
    request,
    view,
    agentList,
    agentPlace,
    watchAgent
  ])
}

const isWorkspaces = (id: string | null): boolean => id === WORKSPACE_CHATS_ID

type Translate = ReturnType<typeof useTranslate>
type OfferedChat = { row: AgentConversationRow; address: string }
type WorkspaceChat = NativeChatMentionChat & { line: string }

const titleOf = (row: AgentConversationRow): string => row.title?.replace(/\s+/g, ' ').trim() ?? ''

/** The workspace's name; the chat's title, or its id where that is shared too, only when the
 *  workspace has another chat. */
function ownStep({ row, address }: OfferedChat, offered: readonly OfferedChat[]): string {
  const others = offered.filter(
    (chat) => chat.row.worktreeId === row.worktreeId && chat.address !== address
  )
  if (others.length === 0) {
    return row.workspace
  }
  const title = titleOf(row)
  const told =
    title && title !== row.workspace && others.every((chat) => titleOf(chat.row) !== title)
      ? ellipsizeCodeUnits(title, OWN_STEP_TITLE_MAX)
      : botChatIdLabel(row.orcaSessionId ?? address)
  return `${row.workspace} · ${told}`
}

function workspaceChat(
  { row, address }: OfferedChat,
  hostId: ExecutionHostId,
  t: Translate,
  intlLocale: string
): WorkspaceChat {
  const title = titleOf(row) || t('bots.chats.untitled', 'New chat')
  const branch = row.branch ? branchDisplayName(row.branch) : ''
  const detail = [row.repo, branch === row.workspace ? '' : branch].filter(Boolean).join(' · ')
  return {
    id: address,
    title,
    search: [row.workspace, branch, row.repo ?? '', title].join('\n'),
    icon: <AgentTypeIcon agentType={row.agent} size={14} className="size-3.5" />,
    line: row.unstarted
      ? t('bots.chats.noMessages', 'No messages yet')
      : (row.state === 'done' && row.lastAssistantMessage?.trim()) || agentStateLabel(row.state, t),
    time: row.updatedAt > 0 ? formatUiShortTimeAgo(row.updatedAt, intlLocale) : null,
    plain: false,
    reference: {
      // The pill puts the workspace's whole path here once it stands in the draft.
      label: row.workspace,
      address,
      hostKey: hostId,
      agentType: row.agent ?? undefined
    },
    group: { id: row.worktreeId, name: row.workspace, detail }
  }
}

function nestedChat(
  { group: _group, ...chat }: WorkspaceChat,
  { workspace }: AgentConversationRow
): NativeChatMentionChat {
  return {
    ...chat,
    title: workspace,
    line: chat.title === workspace ? chat.line : `${chat.title} · ${chat.line}`
  }
}

function loadFailedText(tooOld: boolean, hostLabel: string | null, t: Translate): string {
  if (tooOld && hostLabel) {
    return t(
      'bots.chat.mentionChatOlderHost',
      "The Orca on {{host}} can't send to a specific chat yet.",
      { host: hostLabel }
    )
  }
  return hostLabel
    ? t('bots.chat.mentionChatsLoadFailedOn', "Couldn't load chats: {{host}} isn't connected", {
        host: hostLabel
      })
    : t('bots.chat.mentionChatsLoadFailed', "Couldn't load chats")
}

// Terminal agents take no mail by session id; a bot's own chats are listed under the bot.
function offeredChats(
  agents: readonly AgentConversationRow[],
  botHomes: ReadonlySet<string>,
  caller: string | null
): OfferedChat[] {
  const byWorkspace = new Map<string, OfferedChat[]>()
  const latestFirst = agents.toSorted((a, b) => b.updatedAt - a.updatedAt)
  const listed = new Set<string>()
  for (const row of latestFirst) {
    const { orcaSessionId } = row
    const sessionId = chatPaneKeySessionId(row.paneKey)
    if (
      row.kind !== 'chat' ||
      !orcaSessionId ||
      !isOrcaSessionId(orcaSessionId) ||
      // The row's session is the one running now; its id is the conversation's, which /clear keeps.
      (caller !== null && (sessionId === caller || orcaSessionId === caller)) ||
      isBotGroupMemberSession(sessionId) ||
      botHomes.has(row.worktreeId) ||
      (row.hostId !== undefined && row.hostId !== LOCAL_EXECUTION_HOST_ID) ||
      listed.has(orcaSessionId)
    ) {
      continue
    }
    listed.add(orcaSessionId)
    const chats = byWorkspace.get(row.worktreeId) ?? []
    chats.push({ row, address: formatOrcaSessionAddress(orcaSessionId) })
    byWorkspace.set(row.worktreeId, chats)
  }
  return [...byWorkspace.values()].flat()
}
