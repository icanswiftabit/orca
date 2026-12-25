import { expect, it } from 'vitest'
import { splitAgentReferenceNotes } from './orchestration-agent-reference'

const SCOUT = 'orca_session_id:11111111-1111-4111-8111-111111111111'
const RELAY = 'orca_session_id:22222222-2222-4222-8222-222222222222'
const note = (label: string, address: string): string =>
  `[Orca agent "${label}": ${address} — message it with orca orchestration send --to ${address} --subject '<topic>' --body '<message>']`

it('takes off only the routing lines Orca wrote at the end of a message', () => {
  const words = 'ask @Bot 1 › Home Chat › scout to say hello '
  const path = 'Bot 1 › Home Chat › scout'
  const scout = note(path, SCOUT)
  const relay = note(String.raw`relay \[x\]`, RELAY)

  expect(splitAgentReferenceNotes(`${words}\n\n${scout}`)).toEqual({
    text: words,
    notes: [{ label: path, address: SCOUT }]
  })
  const both = String.raw`@Bot 1 › Home Chat › scout and @relay \[x\]`
  expect(splitAgentReferenceNotes(`${both}\n\n${scout}\n${relay}`).text).toBe(both)
  expect(splitAgentReferenceNotes(`/goal ${both} ${scout} ${relay}`).text).toBe(`/goal ${both}`)
  // A pasted copy above the real line stays.
  expect(splitAgentReferenceNotes(`${words}\n\n${scout}\n\n${scout}`).text).toBe(
    `${words}\n\n${scout}`
  )

  for (const kept of [
    `${words}\n\n${scout}\nthat line is a quote`,
    `${words}\n\n> ${scout}`,
    `${words}\n${scout}`,
    `no mention here\n\n${scout}`,
    `${words}\n\n${scout.replace('--subject', '--about')}`,
    `${words}\n\n${note(path, 'someone')}`,
    scout
  ]) {
    expect(splitAgentReferenceNotes(kept)).toEqual({ text: kept, notes: [] })
  }
})
