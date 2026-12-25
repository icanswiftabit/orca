import { splitAgentReferenceNotes } from '../../../orchestration/mailbox/orchestration-agent-reference'
import { isTextBlock, type NativeChatMessage } from '../../native-chat-types'

const PATH_SEPARATOR = ' › '

/** For each answer, the paths of the agents the person mentioned before it, one per line: an agent
 *  mentioned twice keeps its latest path, two agents with one path keep a line each. */
export function nativeChatAnswerAgents(
  messages: readonly NativeChatMessage[]
): ReadonlyMap<string, string> {
  const paths = new Map<string, string>()
  const answers = new Map<string, string>()
  let known = ''
  for (const { id, role, blocks, from, asker } of messages) {
    if (role === 'assistant' && known) {
      answers.set(id, known)
    }
    if (role !== 'user' || from || asker) {
      continue
    }
    for (const block of blocks) {
      for (const { label, address } of isTextBlock(block)
        ? splitAgentReferenceNotes(block.text).notes
        : []) {
        paths.set(address, label.replace(/\\(.)/g, '$1'))
      }
    }
    known = [...paths.values()].join('\n')
  }
  return answers
}

// Hyphenated words that are plain English, such as follow-up, client-side, end-to-end or re-run.
const ORDINARY_COMPOUND =
  /^\p{L}+-(?:up|in|out|on|off|by|end|only|time|level|side|based|wide|term|free|like)$|-(?:to|of|and)-|^(?:re|pre|non|co|e|un|sub|multi|self|auto)-/iu

/** Whether a bare name can't be mistaken for ordinary words: one word joined by `-` or `_`. */
function readsAsName(name: string): boolean {
  return (
    /[\p{L}\p{N}][-_][\p{L}\p{N}]/u.test(name) &&
    /\p{L}/u.test(name) &&
    !/[\s/\\]/.test(name) &&
    !ORDINARY_COMPOUND.test(name)
  )
}

// The name as a branch or folder: "merged it into <name>", "git checkout <name>", "<name> branch".
const NAMES_A_BRANCH_BEFORE =
  /(?<!\p{L})(?:branch(?:es)?|check(?:ed|ing)?[ -]?out|switch(?:ed|ing)? to|(?:merg|push|rebas|pull|fetch)\p{L}*(?:(?: [^\s.,;:!?]+){0,2} (?:into|to|onto|on|from))?|worktree|folder|directory|path|file|cd|git(?: [^\s.,;:!?]+){1,3})[:\s]+["'“‘(]?$/iu
const NAMES_A_BRANCH_AFTER = /^["'”’)]?\s+(?:branch(?:es)?|worktree|folder|directory)(?!\p{L})/iu

const escaped = (text: string): string => text.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')

/** An answer's words that name a mentioned agent; `before` is what its path has ahead of them. */
export type NativeChatAnswerMention = { start: number; end: number; before: string }

/** Finds the agents of `nativeChatAnswerAgents` in an answer's text. A full path or `@name` counts
 *  for any name, a bare name only when it reads as one; whatever could mean something else is left. */
export function nativeChatAnswerMentionFinder(
  agents: string
): (text: string) => NativeChatAnswerMention[] {
  const paths = agents.split('\n').filter(Boolean)
  const names = paths.map((path) => path.split(PATH_SEPARATOR).at(-1) ?? path)
  const pathsByWords = new Map<string, string>()
  names.forEach((name, index) => {
    if (names.indexOf(name) === names.lastIndexOf(name)) {
      pathsByWords.set(name, paths[index])
    }
  })
  paths.forEach((path) => pathsByWords.set(path, path))
  // Shared names stay in the pattern so a shorter one can't match inside them.
  const words = [...new Set([...paths, ...names])]
    .filter(Boolean)
    .toSorted((a, b) => b.length - a.length)
  if (words.length === 0) {
    return () => []
  }
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}_@/\\\\.~#$:=+-])@?(${words.map(escaped).join('|')})(?![\\p{L}\\p{N}_/\\\\=@#~+-]|[.:][\\p{L}\\p{N}_/\\\\])`,
    'gu'
  )
  return (text) =>
    [...text.matchAll(pattern)].flatMap((match) => {
      const [found, word] = match
      const start = match.index
      const end = start + found.length
      const path = pathsByWords.get(word)
      const before = text.slice(0, start)
      const after = text.slice(end)
      if (path === undefined || /›\s*$/.test(before) || /^\s*›/.test(after)) {
        return []
      }
      const sure = found !== word || (word === path && path.includes(PATH_SEPARATOR))
      const bare =
        readsAsName(word) &&
        !NAMES_A_BRANCH_BEFORE.test(before.slice(-120)) &&
        !NAMES_A_BRANCH_AFTER.test(after.slice(0, 20))
      return sure || bare ? [{ start, end, before: path.slice(0, -word.length) }] : []
    })
}
