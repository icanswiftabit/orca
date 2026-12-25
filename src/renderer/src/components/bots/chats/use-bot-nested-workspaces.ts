import { useMemo } from 'react'
import { useAppStoreFields } from '@/store/use-app-store-keys'
import { selectFolderWorkspaces } from '@/store/workspaces/catalog/workspace-record-fields'
import type { Bot } from '../../../../../shared/bot-types'
import { isBotHome } from '../../../../../shared/bots/workspaces/bot-homes'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../../shared/execution-host/execution-host'
import { getWorktreeHostIdentity } from '../../../../../shared/worktree/host-qualified-identity'
import { useBotWorkerWorkspaces } from '../work/use-bot-worker-statuses'

export function useBotNestedWorkspaceIds(bot: Bot | null): ReadonlySet<string> {
  const home = useAppStoreFields(['folderWorkspaces'], (state) =>
    bot
      ? (selectFolderWorkspaces(state).find((workspace) => isBotHome(workspace, bot)) ?? null)
      : null
  )
  const { childWorktrees, lineageChildrenByParentIdentity } = useBotWorkerWorkspaces(bot, home)
  return useMemo(() => {
    const seen = new Set<string>()
    const ids = new Set<string>()
    const queue = [...childWorktrees]
    for (const row of queue) {
      const identity = getWorktreeHostIdentity(row)
      if (seen.has(identity)) {
        continue
      }
      seen.add(identity)
      if ((row.hostId ?? LOCAL_EXECUTION_HOST_ID) === bot?.hostId) {
        ids.add(row.id)
      }
      queue.push(...(lineageChildrenByParentIdentity.get(identity) ?? []))
    }
    return ids
  }, [childWorktrees, lineageChildrenByParentIdentity, bot?.hostId])
}
