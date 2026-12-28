import { useMemo } from 'react'
import { getIndexedAllWorktrees } from '@/store/slices/worktrees/listing/worktree-catalog-index'
import { useAppStoreFieldsWhen } from '@/store/use-app-store-keys'
import {
  selectFolderWorkspaces,
  selectWorktreesByRepo
} from '@/store/workspaces/catalog/workspace-record-fields'
import type { Bot } from '../../../../../shared/bot-types'
import { getBotWorkerWorktrees, isBotHome } from '../../../../../shared/bots/workspaces/bot-homes'
import {
  LOCAL_EXECUTION_HOST_ID,
  type ExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import type { FolderWorkspace } from '../../../../../shared/folder-workspaces/folder-workspace-types'
import { getFolderWorkspaceWorktree } from '../../../../../shared/folder-workspaces/folder-workspace-worktree'
import { getWorktreeHostIdentity } from '../../../../../shared/worktree/host-qualified-identity'
import type { WorktreeLineage } from '../../../../../shared/worktree/lineage-types'
import { getProjectedWorktreeLineage } from '../../../../../shared/worktree/lineage/workspace-lineage-graph'
import type { Worktree } from '../../../../../shared/worktree/types'
import {
  useBotLineageChildren,
  useBotStoreInstallations,
  useStampedBotWorktrees,
  workerStampsFor
} from '../work/use-bot-worker-statuses'

const NO_REPOS: Record<string, Worktree[]> = {}
const NO_FOLDERS: readonly FolderWorkspace[] = []
const NO_LINEAGE: Record<string, WorktreeLineage> = {}
const hostOf = (bot: Bot): Bot['hostId'] => bot.hostId

/** A workspace after the ones it is nested under, outermost first. */
export type WorkspacePath = readonly Worktree[]

/** `cut`: a workspace above `path` isn't loaded in this window. */
export type SidebarWorkspacePath = { path: WorkspacePath; cut: boolean }

/** A bot's top workspaces, and by workspace id the path to each it holds at any depth. */
export type BotNestedWorkspaces = {
  roots: readonly Worktree[]
  paths: ReadonlyMap<string, WorkspacePath>
}

const NOTHING_NESTED: BotNestedWorkspaces = { roots: [], paths: new Map() }

/** By bot: the workspaces the sidebar nests under each of `bots`. */
export function useBotNestedWorkspaces(
  bots: readonly Bot[]
): ReadonlyMap<string, BotNestedWorkspaces> {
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
              ? nestedWorkspaces(
                  getBotWorkerWorktrees(home, children, workerStampsFor(stamped, owner)),
                  bot.hostId
                )
              : NOTHING_NESTED
          ]
        })
      ),
    [bots, folders, children, stamped, installations]
  )
}

function nestedWorkspaces(
  { childWorktrees, lineageChildrenByParentIdentity }: ReturnType<typeof getBotWorkerWorktrees>,
  hostId: Bot['hostId']
): BotNestedWorkspaces {
  const seen = new Set<string>()
  const paths = new Map<string, WorkspacePath>()
  const queue = childWorktrees.map((row) => ({ row, path: [row] }))
  for (const { row, path } of queue) {
    const identity = getWorktreeHostIdentity(row)
    if (seen.has(identity)) {
      continue
    }
    seen.add(identity)
    if ((row.hostId ?? LOCAL_EXECUTION_HOST_ID) === hostId) {
      paths.set(row.id, path)
    }
    queue.push(
      ...(lineageChildrenByParentIdentity.get(identity) ?? []).map((child) => ({
        row: child,
        path: [...path, child]
      }))
    )
  }
  return { roots: childWorktrees, paths }
}

/** Each workspace on `hostId` under the parents the sidebar draws it beneath, whoever owns them. */
export function useSidebarWorkspacePath(
  enabled: boolean,
  hostId: ExecutionHostId | null
): (worktreeId: string) => SidebarWorkspacePath {
  const children = useBotLineageChildren(enabled)
  const byRepo = useAppStoreFieldsWhen(
    enabled,
    ['worktreesByRepo'],
    selectWorktreesByRepo,
    NO_REPOS
  )
  const folders = useAppStoreFieldsWhen(
    enabled,
    ['folderWorkspaces'],
    selectFolderWorkspaces,
    NO_FOLDERS
  )
  const lineage = useAppStoreFieldsWhen(
    enabled,
    ['worktreeLineageById'],
    (state) => state.worktreeLineageById,
    NO_LINEAGE
  )
  return useMemo(() => {
    const rows = [
      ...getIndexedAllWorktrees(byRepo),
      ...folders.map((folder) => getFolderWorkspaceWorktree(folder))
    ]
    const byIdentity = new Map(rows.map((row) => [String(getWorktreeHostIdentity(row)), row]))
    const parents = new Map(
      [...children].flatMap(([parent, kids]) =>
        kids.map((kid) => [String(getWorktreeHostIdentity(kid)), byIdentity.get(parent)] as const)
      )
    )
    return (worktreeId) => {
      const path: Worktree[] = []
      let row = rows.find(
        (entry) => entry.id === worktreeId && (entry.hostId ?? LOCAL_EXECUTION_HOST_ID) === hostId
      )
      while (row && !path.includes(row)) {
        path.unshift(row)
        row = parents.get(getWorktreeHostIdentity(row))
      }
      const parentId = path[0] && getProjectedWorktreeLineage(path[0], lineage)?.parentWorktreeId
      return {
        path,
        cut: parentId !== undefined && !rows.some((entry) => entry.id === parentId)
      }
    }
  }, [children, byRepo, folders, lineage, hostId])
}
