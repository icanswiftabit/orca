import { expect, it } from 'vitest'
import { workspaceChatLabel } from './workspace-chat-label'

const bot = {}
const stamp = { installationId: 'i1', botId: 'b1', how: 'created' } as const
const own = { isArchived: false, botOwner: stamp }
const free = { isArchived: false }
const FULL = 'Relay › Home Chat › scout'

it('never cuts a saved path down to what is left while its place is only partly loaded', () => {
  const label = (path: string[], place: Parameters<typeof workspaceChatLabel>[2]): string =>
    workspaceChatLabel(FULL, path, place)
  // Its row, its bot, its archived row, and the workspace above it.
  expect(label(['scout'], { bot: null, sidebar: { path: [], cut: false } })).toBe(FULL)
  expect(label(['scout'], { bot: null, sidebar: { path: [own], cut: false } })).toBe(FULL)
  expect(
    label(['scout'], { bot: null, sidebar: { path: [{ isArchived: true }], cut: false } })
  ).toBe(FULL)
  expect(label(['Relay', 'scout'], { bot, sidebar: { path: [own], cut: true } })).toBe(FULL)
  expect(workspaceChatLabel(FULL, null, null)).toBe(FULL)
  expect(workspaceChatLabel(FULL, undefined, undefined)).toBe(FULL)
})

it('follows a workspace that was really renamed or moved', () => {
  const inBot = { bot, sidebar: { path: [own], cut: false } }
  expect(workspaceChatLabel(FULL, ['Relay', 'Home Chat', 'ranger'], inBot)).toBe(
    'Relay › Home Chat › ranger'
  )
  // The chat that started it closed, so the bot lists it directly.
  expect(workspaceChatLabel(FULL, ['Relay', 'scout'], inBot)).toBe('Relay › scout')
  // Moved out of the bot, and left behind by a deleted one.
  expect(
    workspaceChatLabel(FULL, ['scout'], { bot: null, sidebar: { path: [free], cut: false } })
  ).toBe('scout')
  expect(
    workspaceChatLabel(FULL, ['scout'], {
      bot: null,
      sidebar: { path: [{ isArchived: false, botOwner: { ...stamp, released: true } }], cut: false }
    })
  ).toBe('scout')
  // A new pill has only the workspace's name to lose.
  expect(
    workspaceChatLabel('scout', ['Relay', 'scout'], { bot, sidebar: { path: [], cut: false } })
  ).toBe('Relay › scout')
})
