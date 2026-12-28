# Workspace chat mentions: start here

**Paused since 2026-12-28.** There is no upstream issue and no upstream pull request for this work.

## What it does

In an Orca chat, typing `@` lists bots and files. This work adds the agent chats that run inside
workspaces. Pick one and it becomes a pill with its full path, such as `Bot › Home Chat › my-workspace`.
The agent that gets the message also gets a hidden note with the chat's address, so it can message
that chat.

Also included: a drop-down on the pill to change the chat, the same highlighted path in sent messages
and in agents' answers, and pills that come back when a queued, returned or recalled message is edited
or when a copied mention is pasted.

## Branches

Both are on the fork.

|             | `feat/workspace-chat-mentions`                    | `feat/workspace-chat-mentions-handoff`                    |
| ----------- | ------------------------------------------------- | --------------------------------------------------------- |
| Holds       | The feature only. Use this one for pull requests. | The same code, plus this folder                           |
| Last commit | `ca075920c7c`                                     | The commit that adds this folder, on top of `ca075920c7c` |
| Full check  | 50 of 50 passed on `ca075920c7c`                  | Not run: the notes change no code                         |

- Base commit, from upstream `main`: `6e27d51da7c`.
- There is no "wip" commit. The last piece, pasting a copied mention, was finished and checked before
  the pause. The owner has not tested it yet. The commit before it, `e82d22cb0de`, is the last one the
  owner tested; it also passed 50 of 50.
- Full check: `pnpm check:changed --base=6e27d51da7c`. Without `--base` it compares with the fork's
  `main`, which may be old, and then checks many files that are not part of this work.

## Where the code is

`NC` is `src/renderer/src/components/native-chat`, `BC` is `src/renderer/src/components/bots/chats`.

| File                                                                         | What it is for                                                  |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `BC/use-workspace-chat-picker.tsx`                                           | Reads the workspace chats and builds the rows of the `@` list   |
| `BC/use-bot-nested-workspaces.ts`                                            | Which workspaces the sidebar shows under a bot                  |
| `BC/use-workspace-chat-path.ts`, `BC/workspace-chat-label.ts`                | The path on a pill, and when a new path may replace a saved one |
| `BC/use-bot-chat-picker.tsx`, `BC/use-bot-chat-composer-room.tsx`            | Join these rows with the bots' own chats                        |
| `NC/composer/pickers/NativeChatMentionChatList.tsx`                          | Draws the list of chats                                         |
| `NC/composer/editor/native-chat-agent-reference.tsx`                         | The pill in the message box                                     |
| `NC/composer/editor/native-chat-agent-pill-labels.ts`                        | Writes a pill's path into the draft                             |
| `NC/composer/editor/use-native-chat-pill-chooser.ts`                         | The drop-down that changes a pill's chat                        |
| `NC/composer/submit/use-native-chat-settled-send.ts`                         | Waits briefly for a path before sending                         |
| `NC/composer/pickers/native-chat-agent-reference-send.ts`                    | Turns pills into the sent text and its note                     |
| `NC/composer/editor/native-chat-prompt-mention-seeds.ts`                     | Turns names in a text back into pills                           |
| `NC/paste/native-chat-copied-mentions.ts`                                    | Brings a copied mention back as a pill on paste                 |
| `NC/native-chat-answer-mentions.tsx`, `NC/native-chat-markdown-mentions.tsx` | Draw mentions in answers and sent messages                      |
| `src/shared/orchestration/mailbox/orchestration-agent-reference.ts`          | The note's format: writing it, finding it, taking it off        |
| `src/shared/native-chat/transcript/messages/native-chat-sent-word-blocks.ts` | A sent message without its note                                 |
| `src/shared/native-chat/transcript/messages/native-chat-answer-mentions.ts`  | Rules for finding names in an answer                            |
| `src/main/runtime/**/agent-conversations/`                                   | The host's list of chats, with chats that have no messages yet  |

For everything else: `git diff --stat 6e27d51da7c..ca075920c7c`.

## How to run it

1. `pnpm install`
2. `pnpm dev` (it has its own profile, so an installed Orca is not affected)
3. In the dev app, turn on **Settings > Chat UI**. Without it agents open as terminals, and terminal
   agents are not offered in `@`.

Read `AGENTS.md` first. It says how to run checks and how to test without taking over the screen.

## Test state

The list is in [tests.md](./tests.md), as it was at the pause.

| Test       | State                                                                                                                            |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 2, 4, 5    | Passed: 4 on `4f8b39cf64d`, 5 on `e82d22cb0de`                                                                                   |
| 3          | One last check, on `e82d22cb0de` or later: the full path stays after the picked chat is closed                                   |
| 6          | The copied text is right. On `e82d22cb0de` it pasted back as plain text. `ca075920c7c` fixes that; the owner has not retested it |
| 1, 7 to 14 | Not started                                                                                                                      |

The paste fix was tried in a test app on macOS: the Copy button, the right-click menu, selected text,
and copy and cut in the message box, in the same chat and in another. Not tried: Windows, Linux, the web
client, the phone app, chats on a paired computer, and "copy on select". After a restart, or in another
window, a copied mention pastes as plain text on purpose (decision 85).

## What is left, in order

1. Recheck tests 3 and 6 on `ca075920c7c`.
2. Run the remaining tests.
3. Merge the current upstream `main`.
4. Decide the upstream route, see below.
5. Split the branch into smaller pull requests.

6. When the job is done, remove this note, see "Remove when done" below.

One small open choice: what a new chat's title shows when its first message starts with a mention
(decision 91).

## Open question: the upstream route

https://github.com/stablyai/orca/pull/47667 overlaps with this work. Check its state first. The owner has
not chosen between:

- **Separate pull requests with only what it lacks (recommended).** Smaller to review, no repeated work.
- **Build on top of it.** Less code of our own, but it has to wait for that pull request.
- **Send all of ours.** Nothing to wait for, but it competes with that pull request.

### How it compares on copy and paste

Read from the code of pull request 47667 on 2026-12-28; it was not run.

- It does not handle copying or pasting a chat message, so a pasted mention stays plain text there. Our
  paste fix is one more thing it lacks, and it belongs in the separate pull requests.
- It can rebuild a pill from a sent text (`native-chat-agent-reference-restore.ts` and
  `splitAgentReferenceNotes`). It uses that when a sent message is handed back to the message box, and
  for a saved answer in the "Other…" field of a bot item's question.
- That code reads the chat's address from the hidden note at the end of the text. Our Copy button leaves
  the note out, so it would not work on text copied with our version. Ours remembers the last copy.
- If it is merged first, check whether its rebuilding code can replace part of ours.

## Remove when done

This folder and the `feat/workspace-chat-mentions-handoff` branch are temporary. The job is done when the
work is merged upstream, or when the owner drops it. Then delete the branch from the fork, after checking
that it holds nothing that is not saved elsewhere.

## Rules

- Nothing goes upstream until the owner says so: no issue, no pull request, no comment.
- `handoff/` must never be part of an upstream pull request. Start those from
  `feat/workspace-chat-mentions`.

## Other files here

- [brief.md](./brief.md): the original request. Its later steps, about upstream, are on hold.
- [decisions.md](./decisions.md): every choice made, why, and the other options.
