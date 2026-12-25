import { expect, it } from 'vitest'
import { agentReferenceNote } from '../../../orchestration/mailbox/orchestration-agent-reference'
import type { NativeChatMessage } from '../../native-chat-types'
import {
  nativeChatAnswerAgents,
  nativeChatAnswerMentionFinder
} from './native-chat-answer-mentions'

const RELAY = 'Relay › Home Chat › '

/** The answer with each mention drawn as `[path]`. */
function drawn(answer: string, ...agents: string[]): string {
  let text = answer
  for (const { start, end, before } of nativeChatAnswerMentionFinder(agents.join('\n'))(
    answer
  ).toReversed()) {
    text = `${text.slice(0, start)}[${before}${text.slice(start, end)}]${text.slice(end)}`
  }
  return text
}

it('draws a mentioned agent only where its answer surely names it', () => {
  const scout = `${RELAY}mention-test`
  const second = `${RELAY}mention-test2`
  for (const [answer, expected] of [
    ['mention-test2 replied: "Hello"', `[${second}] replied: "Hello"`],
    ['Ask mention-test, then (mention-test2).', `Ask [${scout}], then ([${second}]).`],
    [`${second} and @${scout}`, `[${second}] and [@${scout}]`],
    ["mention-test's answer to @mention-test2", `[${scout}]'s answer to [${RELAY}@mention-test2]`]
  ]) {
    expect(drawn(answer, scout, second)).toBe(expected)
  }
  for (const answer of [
    'mention-test3, my-mention-test, mention-test-2, Mention-Test',
    'src/mention-test/a.ts, mention-test.ts, origin/mention-test, me@mention-test',
    'Merged it into mention-test and pushed to mention-test2',
    'git checkout mention-test',
    'The mention-test branch, or branch "mention-test2"',
    'Other › Home Chat › mention-test'
  ]) {
    expect(drawn(answer, scout, second)).toBe(answer)
  }
})

it('leaves ordinary words and shared names plain unless the answer writes the mention out', () => {
  expect(drawn('I merged to main and ran the test', `${RELAY}main`, `${RELAY}test`)).toBe(
    'I merged to main and ran the test'
  )
  expect(drawn('A follow-up for @main', `${RELAY}main`, `${RELAY}follow-up`)).toBe(
    `A follow-up for [${RELAY}@main]`
  )
  expect(drawn('api-fix or B › api-fix', 'A › api-fix', 'B › api-fix')).toBe(
    'api-fix or [B › api-fix]'
  )
})

it('knows for each answer only the agents mentioned before it', () => {
  const said = (id: string, role: 'user' | 'assistant', text: string): NativeChatMessage => ({
    id,
    role,
    blocks: [{ type: 'text', text }],
    timestamp: null,
    source: 'transcript'
  })
  const mention = (label: string, address: string): string =>
    `ask @${label}\n\n${agentReferenceNote(label, address)}`
  const answers = nativeChatAnswerAgents([
    said('a0', 'assistant', 'scout-one'),
    said('u1', 'user', mention('scout-one', 'term_1')),
    said('a1', 'assistant', 'scout-one'),
    said('u2', 'user', mention('Relay › scout-one', 'term_1')),
    said('u3', 'user', mention('Relay › scout-two', 'term_2')),
    said('a2', 'assistant', 'scout-two')
  ])
  expect([...answers]).toEqual([
    ['a1', 'scout-one'],
    ['a2', 'Relay › scout-one\nRelay › scout-two']
  ])
})
