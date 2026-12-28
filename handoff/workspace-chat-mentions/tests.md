Tests before publishing, as they were at the pause on 2026-12-28. Continue on commit ca075920c7c.

**Main tests**

- [ ] 1. Other agents: mention a Codex chat from a Claude chat, and the other way round. Needs Codex, which was not found on this Mac.
- [x] 2. Terminal agent: it is not offered in the @ list, its own chat view offers only files, and a routing note in its chat view is hidden.
- [ ] 3. Closed chat: restart, no drop-down and refused sending work. The kept path looked fine, but the running build did not have the fix yet; check once more on ca075920c7c.
- [x] 4. Paused bot: the drop-down on a mention-test pill shows the Workspaces list, and the picked chat answers. Tested on the older build 4f8b39cf64d.
- [x] 5. First message: title and previews in the sidebar, @ list and Activity do not show the note. Tested on e82d22cb0de.
- [ ] 6. Copy button: copied text is right, for a sent message and a reply. Pasting it back into a chat gave plain text on e82d22cb0de. Fixed in ca075920c7c; retest that part.

**Also worth a try**

- [ ] 7. Two chats in one workspace: the pills have different names.
- [ ] 8. Polish letters typed right after a pick, then send.
- [ ] 9. Two or three mentions in one message, including a bot, with undo and redo.
- [ ] 10. Queue: send while the agent is busy, edit the queued message, let it go out.
- [ ] 11. Long chat: scroll up until older messages load; names in replies become mentions.
- [ ] 12. A bot without nested chats, and ordinary @ file mentions, work as before.

**If the setup is there**

- [ ] 13. Mobile app.
- [ ] 14. Remote or SSH host.
