import { useMemo } from 'react'
import { useAppStoreFieldsWhen } from '@/store/use-app-store-keys'
import { selectFolderWorkspaces } from '@/store/workspaces/catalog/workspace-record-fields'
import type { Bot } from '../../../../../shared/bot-types'
import { getBotWorkerWorktrees, isBotHome } from '../../../../../shared/bots/workspaces/bot-homes'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../../shared/execution-host/execution-host'
import type { FolderWorkspace } from '../../../../../shared/folder-workspaces/folder-workspace-types'
import { getWorktreeHostIdentity } from '../../../../../shared/worktree/host-qualified-identity'
import {
  useBotLineageChildren,
  useBotStoreInstallations,
  useStampedBotWorktrees,
  workerStampsFor
} from '../work/use-bot-worker-statuses'

const NO_FOLDERS: readonly FolderWorkspace[] = []
const hostOf = (bot: Bot): Bot['hostId'] => bot.hostId

/** By bot id: the workspaces the sidebar nests under each of `bots`, at any depth. */
export function useBotNestedWorkspaceIds(
  bots: readonly Bot[]
): ReadonlyMap<string, ReadonlySet<string>> {
  const enabled = bots.length > 0
  const folders = useAppStoreFieldsWhen(
    enabled,
    ['folderWorkspaces'],
    selectFolderWorkspaces,
    NO_FOLDERS
  )
  const children = useBotLineageChildren(enabled)
  const stamped = useStampedBotWorktrees(enabled)
  const installations = useBotStoreInstallations(bots, hostOf)
  return useMemo(
    () =>
      new Map(
        bots.map((bot) => {
          const home = folders.find((workspace) => isBotHome(workspace, bot))
          const owner = {
            botId: bot.id,
            hostId: bot.hostId,
            installationId: installations.get(bot.hostId)
          }
          return [
            bot.id,
            home
              ? nestedIds(
                  getBotWorkerWorktrees(home, children, workerStampsFor(stamped, owner)),
                  bot.hostId
                )
              : new Set<string>()
          ]
        })
      ),
    [bots, folders, children, stamped, installations]
  )
}

function nestedIds(
  { childWorktrees, lineageChildrenByParentIdentity }: ReturnType<typeof getBotWorkerWorktrees>,
  hostId: Bot['hostId']
): ReadonlySet<string> {
  const seen = new Set<string>()
  const ids = new Set<string>()
  const queue = [...childWorktrees]
  for (const row of queue) {
    const identity = getWorktreeHostIdentity(row)
    if (seen.has(identity)) {
      continue
    }
    seen.add(identity)
    if ((row.hostId ?? LOCAL_EXECUTION_HOST_ID) === hostId) {
      ids.add(row.id)
    }
    queue.push(...(lineageChildrenByParentIdentity.get(identity) ?? []))
  }
  return ids
}
