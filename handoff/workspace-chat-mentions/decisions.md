# Workspace chat mentions: decisions

Branch `feat/workspace-chat-mentions`, fork only. Each entry: the choice, why, and the other options with what each would change.

1. **Where the list comes from: `agent.list` on the composer's host.** It already returns every open chat with its public id, workspace, repo, title and state, including workspaces hidden from the sidebar.
   - Renderer store: instant, but only knows what this window has loaded and can miss chats.
   - `worktree.ps`: has workspaces but not the public chat ids; needs a second read.
2. **Branch: added an optional `branch` to each `agent.list` row.** The brief asks to filter on branch and the reply had none. An older host leaves it out; its chats still list, but branch search finds nothing there. No new capability.
   - Look it up in the store: no contract change, but fails for workspaces the window hasn't loaded.
   - A capability flag: more code for a field that is already safe to miss.
3. **Paired hosts: only chats on the composer's own host are listed.** Mail by session id is refused for another host (`other-host`), and the routing note names no server. SSH/WSL-located sessions are left out for the same reason.
   - List every host: rows that fail when messaged, unless the note also carries `--environment`, which changes the note the brief says to keep.
4. **Only chats, not terminal agents.** Mail to a terminal agent's session id is refused.
   - Terminal agents by `term_…` address: more rows, but a second address type whose handles do not outlive the terminal.
5. **One level: workspace headings with chats beneath.** One pick and one filter cover both.
   - Workspace, then chats (three levels): shorter lists, one more step each time.
6. **Picking uses the `@` list's own insertion with an agent reference.** It replaces the typed `@query`; the pill, token and note are the existing ones.
   - `insertAgentReferences` (sidebar drag): skips an agent already mentioned, but does not replace the typed query. Now a repeated pick adds a second pill; the message still carries one note.
7. **The Workspaces row sits in the "Agents" group, between bots and files,** and shows with no bots and with no open chats (then: "No open workspace chats"). With no bots it is the first row on a bare `@`, ahead of files.
   - After files: files stay first, but the row is easily pushed out of sight.
   - Hide when empty: needs a read on every `@`.
8. **A bot's own chats and bot-group member sessions are left out;** they are listed under the bot. Testing found the bot filter comparing the wrong id form, so Home Chat showed here; fixed.
   - Keep them: the same chat appears in two places.
9. **Not offered in bot group rooms or a bot item's comment box.** Those `@` lists address bots.
   - Offer there too: needs a rule for what an agent pill means in each.
10. **Read when the row is highlighted or opened, not live.** The last list stays while a new read runs. A chat that ends while the list is open stays until it is reopened.
    - Live subscription: always current, at the cost of a standing subscription.
11. **No send-time check and no new `<orca_context>` line,** as the brief says. A chat closed between pick and send is refused when the agent sends to it.
12. **Host unreachable: the bots' "Couldn't load chats: … isn't connected" line and Retry.** A host without `agent.list` gets the bots' "older Orca" line.
    - A new line: clearer for workspaces, one more string.
13. **No new automated test.** The filter is the existing `botMentionChatsMatching`, and the repo rules say not to add tests by default. Proved in the running app instead.
    - A unit test of the exclusion rules: would have caught the bug in 8; upstream may ask for it.
14. **New strings are in English only.** The catalog sync accepts it and other locales already have gaps.
    - Translate now: more to review before the wording is agreed.
15. **Back button reads "Back" here,** "Back to bots" stays for bots.
16. **Tested with the repo's Claude stub and made-up workspaces,** then removed them and the dev profile, so the owner starts with a fresh one.
    - Leave them: something to click at once, but the dev build would answer with "Stub reply.".
17. **`check:changed` was run three times, the last with `--base=6e27d51da7c`** (the commit this branch starts from), instead of once.
    - Run 1 compared with the fork's `main`, which is behind upstream: 394 files, almost all not from this branch, and the Mac slept during it. 1 of 53 failed (unit tests).
    - Run 2, right base: the Mac hibernated on an empty battery, and 5 of 46 checks hit their 30-minute limit.
    - Run 3, final commit: 46 of 46 passed.
    - Updating the fork's `main` would fix the default base, but the brief allows pushing only the feature branch.
18. **`structured-agent-session-unsent-codex.test.ts` (10 of 10 fail) left alone.** Only run 1 picked it. It fails the same way on the base commit, so it is not from this branch.
    - Fix it here: mixes an unrelated change into the feature.
19. **Comments trimmed after the commit hook refused them;** the ones kept state a rule or update an existing comment, so the commit used the hook's own allow marker, not `--no-verify`.
    - Remove them all: the reasons for the host and terminal-agent exclusions would be lost.

## After the first test (nested workspace chats)

20. **A bot's `@` list ends with the chats of the workspaces the sidebar nests under it,** at any depth, using the sidebar's own nesting rule. They stay under Workspaces too.
    - Only direct children: a worker's own sub-workspaces would be missing.
    - Ask the host which bot owns each workspace: a new field on the reply, and it could disagree with the sidebar.
21. **There the row shows the workspace's name ("mention-test"),** with the chat's title and last line below. Two chats in one workspace share the name and differ on the second line.
    - Show the chat title: that is not the name the sidebar shows.
22. _(Replaced by 34.)_ **The pill reads "workspace · chat title", from both lists.** The workspace comes first because it is the name the owner knows; the title tells apart two chats in one workspace.
    - Workspace alone: shorter, but ambiguous with two chats, or with a workspace called "main".
    - Chat title alone, as before: not recognisable.
23. **If the workspace chats can't be read, the bot's own chats still show, with no error line.**
    - Show an error there: hides or crowds chats that work.
24. _(Replaced by 28.)_ **The small menu on a bot pill ("Choose chat") leaves workspace chats out.** That menu changes a bot pill's chat, and a workspace chat needs the other kind of pill.
    - Let it swap the pill type: more code in the editor.
25. **"New chat" comes from code already upstream, not from this branch.** The picker drew the chats before the bot's chat list (which the sidebar uses) had arrived, and called an unnamed one "New chat"; the sidebar calls the same chat "Claude Chat". The picker now waits for that list.
    - Keep drawing early: faster by a moment, but the name changes under the reader.
    - Use "Claude Chat" as the fallback name: the early read does not say which agent runs the chat.
26. **The raw "From: ORCA_SESSION_ID…" text is left as it is.** The sidebar shows it as the title when a chat is named from its first mail, and the chat list the picker shares with the Activity panel uses the same text as its preview. No surface has a better one.
    - Clean it up: needs a naming rule of our own, which the request ruled out.
27. **Built and tested in a temporary worktree and profile,** so the owner's running dev app and test bots were not touched.
    - Work in the feature worktree: would have reloaded the owner's app mid-test.

## After the second test (drop-down on workspace chat pills)

28. **Both kinds of pill open the same list, and a pick swaps the pill in place.** Replaces 24. The list is the `@` list's own, so order and names can't differ. Each switch is its own undo step. The sent text for each kind is unchanged.
    - Only add the button to workspace pills: no way back from a bot chat to a workspace chat.
29. **The owning bot is looked up from the chat's workspace, using the sidebar's nesting rule.** Nothing new is stored in the pill, so restored drafts and picks from Workspaces get the button too.
    - Store the bot in the pill: no lookup, but wrong once the workspace moves, and missing in older drafts.
30. **A workspace chat under no bot opens the Workspaces list.** Every open workspace chat's pill can then be changed the same way. A paused bot's workspace chats do this too, as the bot's own list is off.
    - No button there: less to show, but a wrong pick must be deleted and typed again.
31. **No button when the chat isn't in the open-chats list** (closed, on another host, a terminal agent, this chat itself, or the list can't be read). Without its row the workspace, and so the bot, is unknown.
    - Always show the button and open Workspaces: a list that may not hold the pill's chat.
32. **The open list is tied to where the pill ends in the text, not to its number among the bot pills.** Two kinds of pill share it now, and an agent mention that is plain text would throw a count off.
    - Count both kinds: the wrong pill could open its list.
33. **No new automated test,** as in 13: checked in the running app (both directions, undo and redo, keyboard, restored draft, sending).
    - A golden journey for switching: slower CI; upstream may ask for it.

## After the third test (whole path on the pill)

34. **The pill shows the whole path: bot, the chat that started the workspace, the workspaces above it, the workspace.** Replaces 22. Same "›" as the bot chat pill, with the bot's avatar. A workspace nested under another takes the chat of its topmost workspace, as in the sidebar.
    - Agent logo instead of the avatar: shows which agent runs there, but doesn't match the bot chat pill.
35. **The starting chat is left out when nothing recorded one.** Replaced by 48 and 49. This happens for a workspace put under a bot by hand. The sidebar lists those under Home Chat, but only as a default. A chat that was closed is still named, if the bot's chat list has it.
    - Show Home Chat, as the sidebar does: matches the sidebar, but claims something not known.
36. **Two chats in one workspace: the last step adds the chat's title ("from-side · Check the header"), cut at 24 characters,** or a short chat id if the titles are the same. Only while the workspace has more than one open chat.
    - An extra "› title" step: looks like one more nested workspace.
37. **A workspace chat under no bot shows its parent workspaces, then its name ("loose › loose-child"),** with the agent's logo. With no parent it shows only its name.
    - Start with "Workspaces ›" or the project: longer, and not a level in the nesting.
38. **The label holds the same path as plain text.** The sent text and the routing note are built from the label, so all three match, and a restored draft shows the path at once. The pill updates its label when the path changes or an old label is found; undo skips that update. The address still decides who gets the message.
    - Keep the workspace name in the label and draw the path only on the pill: the sent message would not match.
    - Rewrite the label only when sending: a restored draft would show the old label until the path is read.
39. **An old label stays when the chat can't be found** (closed, for example), as nothing says where it was.
    - Cut it to the workspace name: the old text has no reliable place to cut.
40. **In the sent message the whole "@path" is one highlighted mention.** Without this only "@Bot1" would be highlighted, as it is a bot's name. It works from the routing note, so older messages get it too.
    - Leave it as plain text: half the path would be highlighted.
41. **Long paths: the middle is cut first, then the bot's name, then the workspace's name.** The full path is in the tooltip.
    - Replace the middle with a single "…": simpler, but hides steps that would fit.
42. **Workspace steps use the workspace's own name, as the `@` list does.** For a workspace started as a dispatched task the sidebar can show the task's text instead.
    - Use the task's text: long, and different from the row that was picked.
43. **Agent pills dragged in from elsewhere get the path too** when they name an open workspace chat on this computer.
    - Leave their old name: two pills for one chat could read differently.
44. **No new automated test,** as in 13: checked in the running app. Replaced by 46.
    - A unit test of the path rules: upstream may ask for it.

## After the fourth test (raw text instead of a pill)

45. **After a pick, the composer takes its text from the editor.** Before, it wrote back text worked out with the old label. If the pill had already put its path in the label, that write turned the pill into raw text. 38 stays as it is.
    - Put the path in the label before inserting: a path that isn't read yet would still arrive later.
    - Never change the label, only draw the path: the sent message would not match the pill (see 38).
    - Ignore label differences when text is written back: the pill would stay on screen, but its saved draft would still be lost.
46. **One automated test, added to the existing test file for mention pills.** The repo allows tests for races and lost data, and this was both. It runs the real pick code, editor and draft store, with a pill that renames itself while it goes in. It fails without the fix.
    - Only check in the running app: this is how it was missed.
    - A full app test: closer to the real clicks, but much slower.
47. **A draft that already turned into raw text stays raw text.** Delete it and pick again.
    - Turn such text back into pills when a draft opens: would also change text pasted on purpose.

## After the fifth test (pill path matches the sidebar)

48. **The chat step is the chat the sidebar lists the workspace under.** Replaces 35. The pill reads it from the sidebar's own grouping code, so there is no second rule. A workspace with no recorded starting chat (made with `--no-parent`, or placed by hand) now shows Home Chat, as in the sidebar.
    - Keep the pill's own rule and add Home Chat as its default: the two could drift apart again.
    - Name only a recorded starting chat (35): more exact, but differs from the sidebar in ordinary cases.
49. **If the sidebar lists the workspace under no chat, the step is left out.** This happens when the bot made the workspace from a chat that is now closed. Before, the closed chat was still named. While an agent works in such a workspace, the sidebar moves it under Home Chat, and the pill does too.
    - Keep naming the closed chat: tells more, but shows a place the sidebar doesn't have.
50. **A workspace the sidebar hides because it sleeps still gets the chat it would be listed under.**
    - Leave the chat out while it sleeps: the path would change only because the workspace went to sleep.
51. **No new automated test.** The rule is now the sidebar's own code; the pill only reads it. Checked in the running app.
    - A test of the grouping code: it would cover code this branch doesn't change.

## After the sixth test (routing note visible, path missing)

52. **The note is taken off only where a message is shown.** The sent and saved text is unchanged. This works for every agent type and for messages already sent.
    - Send it as hidden context, as bot mentions do: no help for messages already sent, and not every agent type has such a channel.
53. **Only a note in Orca's exact layout at the very end is hidden,** and only if the message also holds the matching "@path". Each note kind is one entry in a list, so new kinds are easy to add.
    - Hide any line that looks like a note: would hide text somebody typed or quoted.
54. **Editing, taking back or recalling a message on the desktop turns the mention into a pill again,** and sending writes the note again. A pill that only renames itself doesn't count as an edit.
    - Show the note in the box: the owner doesn't want to see it.
    - Drop it: the agent would no longer get the address.
55. **On mobile, editing a queued message shows only the words, and saving puts the note back. A forked or returned message still shows the note in the box.** Mobile has no agent pills.
    - Hide it there too: the agent would lose the address.
    - Build pills for mobile: a feature of its own.
56. **Full-text search still searches the saved text,** so a search for words of the note finds the message.
    - Clean the index: needs a rebuild for old chats, for little gain.
57. **Previews already saved with the note cut in half stay until that chat's next message.**
    - Also hide half a note: no longer an exact match (see 53).
58. **Sending waits up to 2 seconds while a pill's path is still being read.** Then the path the pill shows is written into the message. A second Enter during the wait is ignored.
    - Send at once: the plain name goes out, which is the reported problem.
    - Wait without a limit: a computer that doesn't answer would block sending.
59. **If the path can't be read in time, the message goes with the workspace's plain name and a warning is logged.** The agent's address is always right, so delivery isn't affected.
    - Refuse to send: worse than a short name.
60. **Typing during the wait, or leaving the draft, ends it and sends at once.**
    - Keep waiting: new letters could end up in the sent message.
61. **Three automated checks:** note removal, a returned message keeping its note, and sending while the path is read. Each fails without its fix.
    - Only check in the running app: a race is easy to miss there.

## After the seventh test (mentions in agent answers)

62. **An answer's mentions are found when it is drawn (option a).** It works for every agent type and for answers already written.
    - Ask the agent to write a given form (option b): no false matches, but it changes an upstream note, agents may forget it, and old answers stay plain.
    - Mix both: more to keep up, with no need seen so far.
63. **Only agents the person mentioned earlier in this chat count, with the path of their latest mention before that answer.**
    - Also agents mentioned later, or any open workspace: more false matches.
64. **A bare name counts only if it is one word joined by "-" or "\_", such as "mention-test2".** Names like "main", "test" or "scout2", and names with spaces, stay plain. So do common English compounds such as "follow-up" or "client-side".
    - Match every name: "merged to main" would become a mention.
    - Match single words too, except a list of common ones: such a list is never complete.
65. **"@name" and the full path count for any name,** as the agent clearly means the chat.
    - Treat them like bare names: "@main" would stay plain although it is clear.
66. **A name stays plain next to words that make it a branch or folder,** such as "merged into", "git checkout", "branch" or "folder". These words are English only.
    - Ignore the words around it: a workspace and its branch often share a name.
67. **A name shared by two mentioned chats stays plain.** Their full paths still count.
    - Use the one mentioned last: could name the wrong chat.
68. **The path is added by styling, not as text.** Selecting, copying, quoting and find see only what the agent wrote.
    - Put the path in the text: copying would give words the agent never wrote.
69. **The mention has the same colours as in a sent message.** Bot mentions in answers keep their grey look.
    - Grey for both: would not look like the owner's mention.
70. **While an answer is still arriving, a name at its very end waits for the next letter,** as "mention-test" may become "mention-test2".
    - Draw it at once: it could flicker.
71. **Only loaded messages are read.** If the mention is in older history that isn't loaded, the answer stays plain until it is.
    - Read the whole history: slower for long chats.
72. **Mobile stays as it is.** It doesn't highlight "@path" in sent messages either, so answers would have nothing to match.
    - Add both to mobile: a change of its own; the matching rules are shared code and can be reused.
73. **One new test file for the matching rules,** with the false matches from the request.
    - Only check in the running app: too many cases to try by hand.

## After the eighth test (closing a chat drops the path)

74. **A saved path gives way only to a longer one, or to one read from a fully loaded place.** Fully loaded means: this window has the workspace and the ones above it, none is archived, and a workspace marked as a bot's has that bot loaded. Drawing, saving and sending use the same rule.
    - Never shorten a path: a workspace moved out of a bot would keep the bot's name.
    - Wait a moment before saving a shorter path: a slow computer would still lose it.
75. **A workspace has really left a bot only when its bot mark is gone.** Moving it out clears the mark, and deleting the bot releases it. A mark without a loaded bot means "not loaded yet".
    - Trust the list of bots alone: that is what lost the path.
76. **When the bot chat that started the workspace closes, the pill in a draft still drops that step (decision 49 stays).** The sidebar no longer has that chat, and a newly picked pill reads the same.
    - Keep the step: the draft would name a chat that isn't there and differ from a new pill.
77. **Archiving a workspace keeps the pill's old path.**
    - Shorten it to the name: the path is still the best hint of what it was.
78. **A path that arrives while an accented letter is being composed is saved with the next edit, or when the message box loses focus.** Before, it waited until sending.
    - Save it during composition: could break the letter being typed.
79. **One new test file for the rule,** with the cases that must keep the path and those that must change it.
    - Only check in the running app: the gap is too short to hit by hand.

## After the ninth test (a new nested chat is missing from the @ list)

80. **A workspace chat that never had a message is listed, with the line "No messages yet".** A message sent to it is delivered and starts its agent, also after a restart. A bot's own chats already work this way.
    - Leave it out until its first message: the person sees nothing and can't tell why.
    - Show it greyed out: it can take a message, so there is nothing to block.
81. **The chat's own computer adds these chats, only when the @ list asks for them.** `orca agent list` stays as it was, showing agents that have run.
    - Always include them: changes what an upstream command prints for everyone.
    - Read them from this window's open tabs: misses chats this window doesn't show, and says less about closed ones.
    - A paired computer with an older Orca ignores the request, so its unstarted chats stay missing until it is updated.
82. **Terminal agents stay out of the list, with no hint for now, also when the terminal is shown as a chat.** The open upstream pull request #47667 adds them, which would solve this without a hint.
    - Show a short line when a nested workspace has only terminal agents: explains the gap, and is the best next step if #47667 is dropped or takes long. The part about unstarted chats is no longer needed, as they are listed now.
    - Offer terminal agents: repeats #47667, and they take mail by terminal handle, not by session id.
83. **No new automated test.** Nothing is lost or misdelivered if this breaks; the chat is only missing from a list. Checked in the running app instead.
    - Add one for which chats count as unstarted: would mostly repeat the code.
84. **A paused bot's workspace chats can still be mentioned, and they answer.** Pausing a bot refuses requests to the bot itself and skips its automations. A workspace chat is a separate agent with its own address, so a message to it is delivered. This is how Orca already works; the branch does not change it.
    - Leave these chats out of the @ list while the bot is paused: the chats still run, so the person loses a way to reach them.
    - Refuse messages to them while the bot is paused: changes what "Pause bot" means for everyone, so it belongs in its own upstream issue.

## After the tenth test (a copied mention pastes back as plain text)

85. **Orca remembers the chats behind the last copied mentions, and the clipboard text stays as it is.** On paste, the pill comes back only if the text is exactly what Orca copied and nothing else was copied in that window since. Works for the Copy button, both Copy items in the right-click menu, copying selected text, and copy or cut in the message box.
    - Put the id in the copied text, as Orca does for bots (`[Bot: Name](bot:…)`): other apps would show the address.
    - Put it in a hidden part of the clipboard: works after a restart and in a second window, but other apps can read the address, and it needs changes in more places.
    - With this choice, after a restart, in another window, in the phone app or from a clipboard history the mention pastes as plain text.
86. **Only the exact text counts.** A part of the copied text, or the text with something added in another app, pastes as plain text. If two copied chats share one path, both stay plain.
    - Match any known name in pasted text: could point to the wrong chat.
    - The same words copied in another app right after copying them in Orca still become a pill, for the chat copied in Orca.
87. **Orca's own mentions of a plain agent stay as they were.** Bot mentions already come back as pills. A plain agent's mention does not: from the message box it pastes as `@name (Orca agent …)`. The new rule looks for a path (`›`) in the name, which only workspace chats have.
    - Bring those back too: probably better for everyone, but it changes upstream behaviour and belongs in its own issue.
88. **A chat named in an agent's reply pastes as the agent's plain words.** The reply holds only a name; Orca draws the path around it.
    - Turn it into a pill: the pasted words would differ from the copied ones.
89. **Two pills for one chat are sent as one mention, also when one of them was pasted.** A pasted pill doesn't know which computer the chat is on, so without this the message read "mention-test (1) … mention-test (2)". A chat's address is unique, so it is enough.
    - Leave it: the numbers suggest two different chats.
90. **One new test in an existing file,** for the rule of decision 86: a wrong match would send a message to the wrong chat.
    - Only check in the running app: a later change could loosen the rule unnoticed.
91. **Nothing built: a new chat's title still comes from its first message,** so with a mention first the tab reads "@bot 1 › Ho…" and the chat's own name is cut off.
    - Leave it: no change to how titles are made, but such tabs look alike.
    - Use only the last part of the path in titles: "@mention-test say hello" is readable, but two chats with the same name in different places look the same.

### State when the work was paused (28 December 2026)

The fix for the tenth test is finished, checked and pushed to the fork as `ca075920c7c`.

How mentions pasted before the fix, seen in the running app:

| Mention                      | Copy button on a sent message                             | Copied in the message box                           |
| ---------------------------- | --------------------------------------------------------- | --------------------------------------------------- |
| Bot                          | Copies `[Bot: Name](bot:…)`, pastes as a pill             | The same                                            |
| Workspace chat (this branch) | Copies only the path, pasted as plain text                | Copies `@path (Orca agent …)`, pasted as plain text |
| Plain agent (upstream)       | From the code: copies only the name, pastes as plain text | Copies `@name (Orca agent …)`, pastes as plain text |

Workspace chats now come back as pills in both columns. The other two rows did not change.

Left to do:

- The owner's own test of the paste fix.
- Decide on tab titles (decision 91).
- Not tried: Windows, Linux, the web client, the phone app, chats on a paired computer, copy-on-select, and the Copy and Paste items of the system's own menu in the message box.
