import type { Worktree } from '../../../../../shared/worktree/types'

/** Between a path's steps, in the label as on the pill. */
export const PATH_SEPARATOR = ' › '

type Place = {
  bot: object | null
  sidebar: { path: readonly Pick<Worktree, 'isArchived' | 'botOwner'>[]; cut: boolean }
}

/** What a pill saved as `stored` says now that its chat's place reads as `path`. A workspace really
 *  renamed or moved changes it; a place only partly loaded never cuts a fuller path down. */
export function workspaceChatLabel(
  stored: string,
  path: readonly string[] | null | undefined,
  place: Place | null | undefined
): string {
  if (!path || !place) {
    return stored
  }
  const steps = stored.split(PATH_SEPARATOR).length
  return steps === 1 || path.length > steps || isWholePlace(place)
    ? path.join(PATH_SEPARATOR)
    : stored
}

function isWholePlace({ bot, sidebar: { path, cut } }: Place): boolean {
  return (
    path.length > 0 &&
    !cut &&
    path.every(
      (row) =>
        !row.isArchived &&
        // Moving out of a bot clears the stamp and deleting the bot releases it.
        (bot !== null || !row.botOwner || row.botOwner.released === true)
    )
  )
}
