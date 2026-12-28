import type { AgentConversationRow } from '../../../shared/agent-conversations/agent-conversation-contracts'
import { isOrcaSessionId } from '../../../shared/agent-session/identity/orca-session-address'
import { chatPaneKey } from '../../../shared/agent-session/view/structured-agent-session-projection'
import { LOCAL_EXECUTION_HOST_ID } from '../../../shared/execution-host/execution-host'
import type { RuntimeWorktreePsResult } from '../../../shared/worktree/catalog/runtime-worktree-contracts'
import { createChatOrcaSessionIdResolver } from '../orchestration/addressing/session-lineage/canonical-orca-session-id'
import type { AgentSessionRecordReader } from '../orchestration/addressing/session-lineage/structured-session-lineage'
import type { SessionPartyReader } from '../orchestration/addressing/session-party-reader'
import {
  createStructuredSessionReachContext,
  structuredSessionMailReachWith
} from '../orchestration/mailbox/routing/structured-session-mail-address'
import { agentConversationWorkspace } from './agent-conversation-list'

/** The open chats of `ps`'s workspaces that take mail but have had no turn, newly opened or just
 *  cleared: only a turn gives a chat the status row `agent list` reads. */
export function unstartedAgentConversations(
  ps: RuntimeWorktreePsResult,
  store: AgentSessionRecordReader,
  db: SessionPartyReader | null | undefined
): AgentConversationRow[] {
  const reach = createStructuredSessionReachContext(store, db)
  const rootOf = createChatOrcaSessionIdResolver(store)
  return ps.worktrees.flatMap((worktree) => {
    const listed = new Set(worktree.agents.map(({ paneKey }) => paneKey))
    const records =
      store.listRecordsInWorkspace?.(worktree.worktreeId) ??
      store.listRecords().filter(({ location }) => location.workspaceId === worktree.worktreeId)
    return records.flatMap((record): AgentConversationRow[] => {
      const { sessionId, location } = record
      const paneKey = chatPaneKey(sessionId)
      if (
        record.lastTurn ||
        listed.has(paneKey) ||
        !isOrcaSessionId(sessionId) ||
        location.executionHostId !== (worktree.hostId ?? LOCAL_EXECUTION_HOST_ID)
      ) {
        return []
      }
      const live = structuredSessionMailReachWith(reach, store, record)
      if (live.kind !== 'reachable' || live.session.sessionId !== sessionId) {
        return []
      }
      return [
        {
          orcaSessionId: rootOf(sessionId),
          kind: 'chat',
          agent: record.provider,
          state: 'done',
          unstarted: true,
          ...agentConversationWorkspace(worktree),
          paneKey,
          title: record.conversationName ?? null,
          lastAssistantMessage: null,
          updatedAt: record.updatedAt
        }
      ]
    })
  })
}
