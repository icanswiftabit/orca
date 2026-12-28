# Brief: `@` mentions for workspace chats in Orca

## Goal

In an Orca chat composer, `@` already lists bots and, one level down, a bot's chats
(`[Bot: name](bot:<id>)`, `[Bot: name](bot-chat:<botId>/<chatId>)`, the "Your other chats" row).
Add the same for agent chats that run inside a workspace (worktree), i.e. the chats shown nested
under a bot or a repo in the sidebar. The composer already has an agent mention pill for them, but
nothing in the UI inserts it:

- `@` offers a "Workspaces ›" entry; one level down it lists the workspaces with live agent chats,
  and below each its chats. Typing filters on workspace name, branch, repo and chat title (every
  typed word must match, like `botMentionChatsMatching`).
- Picking one inserts the existing agent reference pill for that chat.
- Sending is unchanged: the agent that receives the message gets the existing routing note
  (`[Orca agent "<label>": <address> — message it with orca orchestration send --to …]`).

Upstream: https://github.com/stablyai/orca (MIT). You work as my GitHub account through `gh`.

## Steps

**Order changed by my owner on 2026-12-25: feature first, no issue yet.** Do steps 1, 2, 4 and 5, run
`pnpm check:changed`, commit, and push the branch to the fork (`origin`) only. Then stop: my owner
tests it. Open no issue and no pull request, and comment on nothing upstream, until my owner says so;
steps 3, 6 and 7 wait for that.

**Do not ask my owner anything while you build.** Where this brief says to ask or to stop and report,
decide yourself, pick the option that is easiest to undo, and go on. Write each decision to
`$HOME/Projects/orca-upstream-briefs/workspace-chat-mentions-decisions.md` when you make it: what you
chose, why, the other options and what each would change. Keep that file out of the repo. This does not
widen what you may do: nothing goes upstream, and only the feature branch goes to the fork.

1. Work in the fork clone `$HOME/Projects/orca` (SOUL.md says how to set it up if it is missing),
   in a sidechat on branch `feat/workspace-chat-mentions` from `upstream/main`.
2. Read `AGENTS.md`, `.github/CONTRIBUTING.md`, `docs/ARCHITECTURE.md`, `docs/STYLEGUIDE.md` and
   `.github/pull_request_template.md`. Their rules beat this brief.
3. Issue first: outside contributors' PRs are not reviewed without `Fixes #N`. Check
   https://github.com/stablyai/orca/issues/43059 and its PR #43060 first: that issue is about dragging
   a sidebar agent into a chat and names typing `@` as "a natural companion". Comment there, or open
   a feature issue for the `@` list that links it; never open a duplicate. On 2026-12-25 #43060 was
   its author's open draft with `Fixes #43059`, so our PR must not claim `Fixes #43059` unless the
   issue is widened to cover `@`. Also search
   (`gh issue list -R stablyai/orca --search "mention workspace chat" --state all`; #73668 is related
   but is about routing, not this). A new issue holds the problem and the proposal (reuse the existing
   agent mention, no new token). Use a generic example, never my tickets, repos, company or chat names.
4. Implement (design below). `pnpm install`, then iterate with only what you touched:
   `pnpm test <file> --maxWorkers=2`, `pnpm tc:node|tc:web|tc:cli`, `oxlint`/`oxfmt` on your files.
   Never raw `tsc` or `vitest`. If a check keeps failing, record it and carry on with
   what does not depend on it; report it at the end, never hide it.
5. Prove it: `pnpm fixtures:shot <id>` for the picker and pill fixtures, and the dev app with
   `ORCA_BACKGROUND_LAUNCH=1` plus CDP screenshots (seeded data only, never my real chats; never show
   or focus a window). `pnpm dev` uses its own profile, so it leaves my installed Orca alone.
6. `pnpm check:changed` once, then push to the fork and open the PR against `stablyai/orca:main`
   with the repo template filled in: `Fixes #N`, ELI5, Problem, What Changed, Why, before/after
   screenshots attached via `gh image` or the web UI (never committed), Testing with the platforms
   you actually tested (macOS; say Linux/Windows/SSH were not).
7. Report to me: issue URL, PR URL, what was not verified. Then watch CI and review comments and
   fix them; ask me before replying to a maintainer on anything that is a design choice.

## Where the current mechanism lives

The agent mention to reuse (checked in `stablyai/orca` main, 2026-12-25):

- `src/shared/orchestration/mailbox/orchestration-agent-reference.ts`: token
  `@label (Orca agent <address>)`, `isPublicOrchestrationAddress` (accepts `orca_session_id:…`),
  `agentReferenceNote` (the routing note).
- `src/renderer/src/components/native-chat/composer/editor/native-chat-agent-reference.tsx`: composer
  node `nativeChatAgentReference` and `insertAgentReferences`, which skips an agent already in the draft.
- `src/renderer/src/components/native-chat/composer/pickers/native-chat-agent-reference-send.ts`: send
  serialization; the sent body shows `@label`, with one routing note per mentioned agent after it.
- `src/renderer/src/components/native-chat/composer/editor/use-native-chat-composer-handle.ts`:
  exposes `insertAgentReferences` on the composer handle; nothing in the UI calls it yet.

The bot mentions, for the picker pattern:

- `src/shared/bots/turns/bot-mention-context.ts`: token format, `MENTION` regex, `botMentionToken`,
  `splitBotMentions`, `botMentionOffersChat`, `botMentionChatsMatching`, `botMentionContext` (the
  `<orca_context>` text, including "if that send is refused, tell the user and don't send it to any
  other chat; don't message it unless asked").
- `src/shared/native-chat/input/composer/dom/bot-mention.ts`: tiptap inline node, attrs, text form.
- `src/renderer/src/components/native-chat/composer/editor/NativeChatBotMentionPill.tsx`,
  `NativeChatBotChatChooser.tsx`, `pickers/NativeChatMentionChats.fixture.tsx`.
- `src/renderer/src/components/native-chat/native-chat-mention-chats.ts` (types for the second
  level) and `src/renderer/src/components/bots/chats/use-bot-chat-picker.tsx` (how a bot's chats are
  read, checked and picked; host reachability; capability gate).
- `src/renderer/src/components/bots/chats/use-bot-chat-composer-room.tsx` (builds the `@` rows).
- `src/renderer/src/components/native-chat/native-chat-markdown-mentions.tsx` (pills in sent text).
- `src/main/bots/bot-session-mentions.ts` (main side: checks each picked chat against the host's own
  list and builds the context; refusals `unverifiable` / `not-its-chat` / `self`).
- `src/main/bots/bot-chat-delivery.ts`, `src/shared/bot-runtime-capabilities.ts`
  (`BOTS_CHAT_MENTIONS_RUNTIME_CAPABILITY`).
- Workspace search to reuse: `src/renderer/src/components/new-workspace/branch-selection/ComposerParentWorktreePicker.tsx`.
- Live agent sessions per workspace: renderer `store/slices/agent-status/*` (`orcaSessionId`);
  CLI equivalent `orca worktree ps --json` → `agents[].orcaSessionId`.

## Design (decided by my owner, 2026-12-25)

Build on the existing agent mention; do not add a new token. The `@` list's "Workspaces ›" entry
inserts the existing agent reference pill for the picked workspace chat, through
`insertAgentReferences` with `{label, address: "orca_session_id:<id>", hostKey, agentType}`. Token
format, send serialization and routing note stay as they are.

- Picker rows: only chats that can take a message now; leave out the composer's own session, closed
  or ended sessions, and chats with no public address yet. Unreachable host → the same "can't check"
  line bots use.
- No send-time check, new `<orca_context>` line or new capability: the send path is unchanged. If the
  code shows one is needed, decide and record it.
- Cross-platform and remote hosts are first-class (see `AGENTS.md`): no local-only paths or
  processes in the shared logic. The routing note carries no server name, so check whether a chat on
  a paired host can be reached from it before listing such chats.

## Tests

Repo rule: no tests by default, never `.test.tsx`, never UI. The token and its serialization do not
change, so they need no new cases. Add a test only for new shared logic that earns it (e.g. the
workspace/chat filter), and confirm it fails with the change reverted.

## Done when

- In the dev app, `@` → Workspaces › → a workspace → a chat inserts the existing agent pill, and the
  sent message ends with the existing routing note for that chat's address.
- Existing bot and bot-chat mentions behave exactly as before.
- Issue and PR are open, CI is green or every failure is explained, and you reported both URLs.
