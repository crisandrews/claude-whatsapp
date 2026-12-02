<h1 align="center">💬 WhatsApp for Claude Code</h1>

<p align="center">
  <strong>Your WhatsApp number, powered by Claude Code.</strong>
</p>

<p align="center">
  <a href="https://github.com/crisandrews/claude-whatsapp/releases"><img src="https://img.shields.io/github/v/release/crisandrews/claude-whatsapp?include_prereleases&style=for-the-badge&color=25D366" alt="Release"></a>
  <a href="https://github.com/crisandrews/claude-whatsapp/stargazers"><img src="https://img.shields.io/github/stars/crisandrews/claude-whatsapp?style=for-the-badge&color=blue" alt="Stars"></a>
  <img src="https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/crisandrews/claude-whatsapp/main/.github/clone-count.json&style=for-the-badge" alt="Clones">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A5%2018-blue?style=for-the-badge&logo=node.js&logoColor=white" alt="Node ≥ 18">
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-blue?style=for-the-badge" alt="Platform">
[![SafeSkill 93/100](https://img.shields.io/badge/SafeSkill-93%2F100_Verified%20Safe-brightgreen)](https://safeskill.dev/scan/crisandrews-claude-whatsapp)
</p>

<p align="center">
  <a href="#quick-setup">Quick Setup</a> ·
  <a href="#features">Features</a> ·
  <a href="#access-control">Access</a> ·
  <a href="#documentation">Docs</a> ·
  <a href="#going-further">Going further</a> ·
  <a href="https://github.com/crisandrews/claude-whatsapp/issues">Issues</a>
</p>

---

With Anthropic's recent policy changes, many users lost access to their AI agents through messaging platforms. While official channel plugins exist for [Telegram](https://github.com/anthropics/claude-plugins-official/tree/main/external_plugins/telegram) and Instagram, **WhatsApp — the world's most used messaging app — had no solution.**

This plugin fills that gap. It connects your WhatsApp number directly to Claude Code, turning it into a fully functional AI agent that responds through WhatsApp.

## [Highlights](#highlights)

- **[Native WhatsApp channel](#quick-setup)** — scan a QR (or use a pairing code on headless servers), pair your contacts, start chatting with Claude.
- **[Access control](#access-control)** — pairing codes, allowlist, group gating with `requireMention`, plus per-chat history scope (each chat sees its own history by default; designated owners read all). Nobody talks to your agent without permission, and no chat reads another's history.
- **[Permission relay](#permission-requests-over-whatsapp)** — when Claude wants to run a tool, get the prompt on WhatsApp; approve or deny with a 👍 reaction or `yes <id>` reply.
- **[Contact requests](#contact-requests)** (opt-in) — tell your agent "enable Diego, +56 9 …"; the plugin asks *you* on WhatsApp and a 👍 grants Diego temporary DM access that expires on its own. The agent can only ask, never approve.
- **[Local search, export, and discovery](#search-history-and-export)** — every message indexed locally; full-text search, contact and chat discovery, message-context lookup, request older messages from WhatsApp, dump chats to markdown / jsonl / csv.
- **[Voice transcription](#voice-transcription-optional)** — local Whisper by default (no API keys, 99+ languages); optional cloud providers (Groq / OpenAI) for higher quality on slower hardware.
- **[Media pipeline](#media)** — inbound images, audio, video, and documents auto-downloaded for Claude to read.
- **[Reply shaping](#reply-shaping)** — paragraph-aware chunking, optional ack reaction, auto-document for long replies, message editing without push notifications.
- **[Inbound debouncing](#inbound-debouncing)** — rapid-fire texts from the same sender are batched into a single agent turn, so Claude stops answering mid-thought when the user is still typing.
- **[Autonomous mode + web browsing](#autonomous-mode--web-browsing)** — combine with `--chrome` for a fully agentic WhatsApp assistant.
- **[Always-on](#always-on-run-as-a-background-service)** — launchd, systemd, or Task Scheduler recipes included.
- **[Multiple agents](#multiple-agents)** — run separate numbers from separate folders, each isolated.

## [Prerequisites](#prerequisites)

- [Node.js](https://nodejs.org/) v18+

## [Quick Setup](#quick-setup)

**1. Create a folder for your WhatsApp agent.**

Each agent lives in its own folder. Create one and open Claude Code there:

```sh
mkdir ~/my-whatsapp-agent && cd ~/my-whatsapp-agent
claude
```

**2. Install the plugin.**

Inside Claude Code, add the marketplace:

```
/plugin marketplace add crisandrews/claude-whatsapp
```

Then install the plugin:

```
/plugin install whatsapp@claude-whatsapp
```

When prompted for scope, select **"Install for you, in this repo only (local scope)"** — this keeps the agent isolated to this folder.

**3. Close and relaunch with the WhatsApp channel.**

Exit Claude Code (`/exit` or Ctrl+C), then relaunch:

```sh
claude --dangerously-load-development-channels plugin:whatsapp@claude-whatsapp --dangerously-skip-permissions
```

> `--dangerously-skip-permissions` lets the agent run without asking for confirmation on every action — recommended for a smooth experience. First launch installs dependencies in the background (~60-90s). Subsequent launches are instant.

**4. Link your number.**

```
/whatsapp:configure
```

Opens a QR code on your screen. Scan it with WhatsApp > **Settings > Linked Devices > Link a Device**.

> **Headless server / no camera?** Run `/whatsapp:configure pair +5491155556666` first. The next link cycle generates an 8-character code instead of a QR — read it from the terminal, then on your phone open WhatsApp > **Linked Devices > Link with phone number** and type it in.

Session is saved — you won't need to link again unless you log out.

**5. Pair.**

Message your WhatsApp number from another phone. It replies with a 6-character code. In Claude Code:

```
/whatsapp:access pair <code>
```

**6. Lock it down.**

```
/whatsapp:access policy allowlist
```

Now only your approved contacts can reach Claude.

## [Documentation](#documentation)

In-depth guides, each with worked examples end-to-end. The README is the at-a-glance reference; these pages are where the tutorials live.

**Setup & access**

- **[docs/access.md](docs/access.md)** — DM access tutorial: pairing flow, the three policies, JID formats, recovery.
- **[docs/groups.md](docs/groups.md)** — adding the bot to a WhatsApp group, the four access policies, discovery flow, member discovery, edge cases.

**Runtime reference**

- **[docs/configuration.md](docs/configuration.md)** — every `/whatsapp:configure` sub-command (linking, audio, reply shaping, inbound debouncing, auth migration, reset) and every key in `config.json`.
- **[docs/tools.md](docs/tools.md)** — per-tool reference (`reply`, `react`, `search_messages`, `fetch_history`, …) with natural-language examples and pitfalls.
- **[docs/permission-relay.md](docs/permission-relay.md)** — how Claude Code's permission prompts reach your phone, how to respond from text or reaction.
- **[docs/media-voice.md](docs/media-voice.md)** — inbound media runtime: layout, the 50 MB cap, the `inbox/` sandbox, voice transcription end-to-end, stickers / locations / contacts.
- **[docs/search-export.md](docs/search-export.md)** — full-text search, FTS5 query matrix, `fetch_history` flow, export formats.

**Operations & integration**

- **[docs/operations.md](docs/operations.md)** — background service (launchd/systemd/Task Scheduler), updates, cache, multi-instance, logs, reconnection.
- **[docs/state-contract.md](docs/state-contract.md)** — public contract for companion plugins: channel dir, public files, MCP capabilities, ClawCode integration walkthrough.
- **[docs/scope-envelope-contract.md](docs/scope-envelope-contract.md)** — cross-plugin per-inbound request envelope contract. Mirrored byte-exact with peer plugins that consume it. Wire-level constants, payload schema, validation rules, threat model.
- **[docs/troubleshooting.md](docs/troubleshooting.md)** — symptoms → causes → fixes; covers every connection state and the most common gotchas.

## [Access control](#access-control)

### [DMs](#access-dms)

> *Deep dive with worked examples: [docs/access.md](docs/access.md).*

| Command | Description |
| --- | --- |
| `/whatsapp:access` | List allowed users, pending pairings, and current policy |
| `/whatsapp:access pair <code>` | Approve a pending pairing |
| `/whatsapp:access deny <code>` | Reject a pending pairing |
| `/whatsapp:access allow <jid>` | Add a user directly |
| `/whatsapp:access revoke <jid>` | Remove a user |
| `/whatsapp:access policy <mode>` | Set DM policy: `pairing`, `allowlist`, or `disabled` |
| `/whatsapp:access show-owner` / `set-owner <jid>` | Show or designate the cross-chat owner JID |
| `/whatsapp:access show-scope <chat>` / `set-scope <chat> <own\|all\|csv>` | Show or configure per-chat history scope |

Default policy is `pairing`. IDs are WhatsApp JIDs — format depends on your Baileys version (e.g. `56912345678@s.whatsapp.net` or `12345678901234@lid`). Check `/whatsapp:access` to see the exact IDs.

**Per-chat history scope.** Nine read/exfil tools (`search_messages`, `fetch_history`, `export_chat`, `list_group_senders`, `get_message_context`, `get_chat_analytics`, `list_chats`, `search_contact`, `forward_message`) are gated by chat. Owners (`ownerJids`) read every indexed chat; non-owner chats are sandboxed to their own history by default. Override per-chat with `set-scope`. First `pair` after a fresh install seeds `ownerJids` automatically. Terminal operator can set `WHATSAPP_OWNER_BYPASS=1` in the environment for full access without an inbound. Full model: [docs/access.md#history-scope](docs/access.md#history-scope).

### [Groups](#access-groups)

> *Deep dive with worked examples: [docs/groups.md](docs/groups.md).*

**Group access is fully independent of DM access.** Allowing someone in a group does NOT let them DM the bot, and pairing a DM contact does NOT auto-allow them in any group.

| Command | Description |
| --- | --- |
| `/whatsapp:access add-group <jid>` | Allow a group, mention-only (default). |
| `/whatsapp:access add-group <jid> --no-mention` | Allow a group, open delivery (every message goes to Claude). |
| `/whatsapp:access group-allow <group-jid> <member-jid>` | Restrict the group to specific members. |
| `/whatsapp:access group-revoke <group-jid> <member-jid>` | Remove a member from the group's whitelist. |
| `/whatsapp:access remove-group <jid>` | Stop accepting messages from the group entirely. |

### [Contact requests](#contact-requests)

> *Deep dive: [docs/access.md#contact-requests-owner-approved-temporary-access](docs/access.md#contact-requests-owner-approved-temporary-access).*

Opt-in, **off by default**. Lets you give someone temporary DM access from your phone, with no terminal step. You tell your agent *"enable Diego, +56 9 1234 5678, for the Monday meeting"*; the agent calls `request_contact_access`, and the **plugin** (never the agent) sends you its own prompt:

```
🔐 *Solicitud de acceso*
Habilitar a *+56 9 1234 5678* («Diego») por 7 días.
Motivo: Coordinar la reunión del lunes
Reacciona 👍 para aprobar o 👎 para rechazar. Vence en 24 h.
O responde *aprobar kxqzbt* / *rechazar kxqzbt*.
```

React 👍/✅ (or reply `approve <id>`) and Diego can DM the agent until the grant expires; 👎/❌ (or `deny <id>`) refuses. You get a confirmation (`✅ Habilitado *+56 9 1234 5678* («Diego») hasta 21-nov 11:05.`) and the agent gets a system notification with the outcome. Grants are removed automatically when they expire.

| Where | Command |
| --- | --- |
| Terminal | `/whatsapp:access contact-requests on [en\|es]` / `off` / `status` / `list` / `revoke <phone\|all>` |
| Your 1:1 DM with the bot | `!access contact-requests on [en\|es]` / `off` / `status` / `list` / `revoke <phone\|all>` |

What keeps it safe:

- **The agent can only ask.** Approval counts only when it comes from a JID in your live `ownerJids`, in a 1:1 DM, as a reaction to the plugin's own prompt (or `approve <id>`). Anything the bot itself sends (`fromMe`) — including the agent's `react` / `reply` — never counts, the agent can't react to, edit or delete the prompt, and setups where the owner list includes the bot's own account (self-chat) are refused.
- **Narrow and temporary.** One phone number, DMs only, never an owner, never a group. Default 7 days, owner-configurable maximum (default 14, hard cap 30). Requests expire after 24 h; at most 3 pending and 10 per 24 h.
- **The number you see is the plugin's.** The agent's label and reason are sanitized and shown as context; always check the number.
- **Trade-off:** `!access contact-requests` is deliberately **not** behind the `dm-mutations` two-factor switch, so there are zero console steps after install. Whoever controls your WhatsApp could turn it on and approve requests — but they can already command your agent as you, and grants are narrow and expire.

## [Features](#features)

### [Tools](#tools)

> *Per-tool reference with arguments, returns, examples, and pitfalls: [docs/tools.md](docs/tools.md).*

The plugin exposes **54 MCP tools** across 12 categories. Each entry below is a single tool — see the docs for arguments and worked examples.

**Messaging** — `reply`, `react`, `edit_message`, `delete_message`, `mark_read`, `send_poll`

**Message types** — `send_location`, `send_contact`, `send_link_preview`, `send_voice_note`, `forward_message`, `pin_message`

**Discovery & search** — `list_chats`, `search_messages`, `search_contact`, `get_message_context`, `fetch_history`, `list_group_senders`

**Chat management** — `archive_chat`, `pin_chat`, `mute_chat`, `delete_chat`, `clear_chat`

**Group admin (existing groups)** — `get_group_metadata`, `update_group_subject`, `update_group_description`, `update_group_settings`, `add_participants`, `remove_participants`, `promote_admins`, `demote_admins`, `leave_group`, `toggle_group_ephemeral`, `handle_join_request`

**Group lifecycle** — `create_group`, `join_group`, `get_invite_code`, `revoke_invite_code`

**Contacts** — `check_number_exists`, `get_business_profile`, `block_contact`, `unblock_contact`, `request_contact_access`, `revoke_contact_access`

**Profile self-mgmt** — `update_profile_name`, `update_profile_status`, `update_profile_picture`, `remove_profile_picture`, `update_privacy`

**Calls** — `reject_call`

**Presence** — `send_presence`

**Analytics & export** — `get_chat_analytics`, `export_chat`

**Media** — `download_attachment`

**What's NOT a plugin feature (yet)**

- Standalone install path (Smithery / non-Claude-Code MCP clients) — the plugin currently runs only inside Claude Code's plugin lifecycle.
- WhatsApp Business catalog management, newsletters, status / story posts, view-once messages — niche features intentionally out of scope.

### [Reactions](#reactions)

Reactions behave differently depending on what the user reacts to:

**On a permission request** (a `🔐 Claude wants to run …` message): the plugin intercepts the reaction directly and converts it into an approve/deny decision sent back to Claude Code. The terminal prompt clears automatically.

| Reaction | Meaning |
| --- | --- |
| 👍 / ✅ | Approve the pending tool |
| 👎 / ❌ | Deny the pending tool |

Skin-tone variants of 👍 / 👎 also work. Pending requests time out after 5 minutes; the terminal-side dialog stays active either way, so you can also approve there.

**On a contact request** (a `🔐 Access request` / `🔐 Solicitud de acceso` message, see [Contact requests](#contact-requests)): same emoji, intercepted by the plugin — 👍 / ✅ grants the temporary access, 👎 / ❌ refuses it. Only the owner's reaction in their 1:1 DM counts; contact requests stay pending for 24 hours.

**On a regular message**: the reaction is forwarded to Claude as `[Reacted with X]` and Claude interprets it from context — typically 👍 as "ok/proceed" and 👎 as "no/stop".

### [Permission requests over WhatsApp](#permission-requests-over-whatsapp)

> *Deep dive with worked examples: [docs/permission-relay.md](docs/permission-relay.md).*

When Claude Code asks to run a tool (e.g. a Bash command), the plugin broadcasts the request to every allowlisted DM contact:

```
🔐 Claude wants to run *Bash*
ls -la /tmp

Reply *yes abcde* / *no abcde* or react 👍 / 👎.
```

Respond with text (`yes <id>` / `no <id>`, case-insensitive) or a reaction (👍 / ✅ to allow, 👎 / ❌ to deny). Whoever responds first wins; the terminal prompt remains active as a fallback. Pending requests expire after 5 minutes.

### [Search, history, and export](#search-history-and-export)

> *Deep dive with worked examples: [docs/search-export.md](docs/search-export.md).*

Every inbound and outbound message — including reactions, edits, file captions, and history backfills — is indexed locally to SQLite + FTS5. Claude can full-text search your chats, pull older messages from WhatsApp on demand, and export a chat as `markdown` / `jsonl` / `csv`. The store is local-only, user-only permissions (`0600`), and safe to delete to wipe history.

### [Reply shaping](#reply-shaping)

> *Deep dive with worked examples: [docs/configuration.md#reply-shaping](docs/configuration.md#reply-shaping).*

Several knobs control how Claude's outbound messages look on WhatsApp. All set via `/whatsapp:configure`:

| Command | Effect |
| --- | --- |
| `chunk-mode newline` | Split long replies at the nearest paragraph / line / space instead of cutting at 4096 chars |
| `reply-to first` (default) / `all` / `off` | Which chunks of a long reply quote the user's original message |
| `ack 👀` | React with this emoji as soon as a message arrives, before Claude composes a reply |
| `ack off` | Disable the ack reaction |
| `document threshold 4000` | Send replies above N chars as a single `.md` / `.txt` attachment instead of many chunked messages |
| `document threshold off` | Always chunk, never auto-document |
| `document format md` / `txt` / `auto` | Force the auto-document filename / MIME (default `auto` picks based on content) |

### [Inbound debouncing](#inbound-debouncing)

> *Deep dive with worked examples: [docs/configuration.md#inbound-debouncing](docs/configuration.md#inbound-debouncing).*

When a user fires several plain-text messages in quick succession ("hi" → "actually" → "can you…"), the plugin holds them in a 2-second sliding window per `(chat, sender)` and hands the whole batch to Claude as one agent turn — so Claude doesn't start answering the first message while the user is still composing. Attachments, voice notes, reactions, and permission replies bypass the buffer and flush any pending text first so ordering is preserved.

Tune via `inboundDebounceMs` in `config.json` (default `2000`; set to `0` to disable and get the pre-1.12 one-message-one-turn behavior).

### [Media](#media)

> *Deep dive with worked examples: [docs/media-voice.md](docs/media-voice.md).*

Inbound photos, voice messages, videos, and documents are automatically downloaded to `<channel-dir>/inbox/` — `<project>/.whatsapp/inbox/` for local-scope installs, `~/.claude/channels/whatsapp/inbox/` for the global fallback. Max 50 MB per inbound file. The file path is included in the notification so Claude can read or reference it.

Stickers, locations, and contacts are forwarded as descriptive text (`[Sticker received]`, `[Location: lat, lng]`, `[Contact: name]`) without downloading a file.

### [Voice transcription (optional)](#voice-transcription-optional)

> *Deep dive with worked examples: [docs/media-voice.md#voice-transcription-end-to-end](docs/media-voice.md#voice-transcription-end-to-end) and [docs/configuration.md#voice-transcription](docs/configuration.md#voice-transcription).*

By default, voice messages arrive as `[Voice message received]` with the audio file saved. To enable automatic local transcription:

```
/whatsapp:configure audio
```

The Whisper model (~77MB for `base`) downloads on the first voice message and is cached permanently. Runs entirely on your machine — 99+ languages supported, no API keys needed. Recommended: set your primary language explicitly (`/whatsapp:configure audio es`) for short-message accuracy.

Model size (`tiny` / `base` / `small`) and quality (`fast` / `balanced` / `best`) are configurable — full tradeoff tables in [docs/configuration.md#voice-transcription](docs/configuration.md#voice-transcription).

Disable with `/whatsapp:configure audio off`.

**Cloud provider option (advanced):** for higher-quality transcription on slower hardware, switch to Groq or OpenAI via `/whatsapp:configure audio provider` (requires `GROQ_API_KEY` or `OPENAI_API_KEY` env var). Local stays the default and recommendation; cloud failures fall back to local automatically. See [docs/media-voice.md#voice-transcription-end-to-end](docs/media-voice.md#voice-transcription-end-to-end) for the trade-offs.

## [Going further](#going-further)

### [Autonomous mode + web browsing](#autonomous-mode--web-browsing)

For a fully autonomous agent that doesn't ask permission for every action and can browse the web:

```sh
claude --dangerously-load-development-channels plugin:whatsapp@claude-whatsapp --dangerously-skip-permissions --chrome
```

| Flag | What it does |
| --- | --- |
| `--dangerously-skip-permissions` | Agent executes tools without asking for confirmation |
| `--chrome` | Agent can browse the web and interact with pages |

### [Computer use](#computer-use)

Once the agent is running, type `/mcp` inside Claude Code and enable **computer use**. This lets the agent control your computer (click, type, take screenshots) — useful for tasks that go beyond chat.

### [Migrating from another WhatsApp tool (OpenClaw, wppconnect, previous checkout)](#migrating-from-another-whatsapp-tool)

If your WhatsApp number already runs on another local Baileys-based tool — [OpenClaw](https://github.com/openclaw/openclaw), wppconnect, or a previous checkout of this plugin — you have two paths:

**Option A — Just switch at link time.** Close the other tool (or stop that agent), scan the QR here, and the number will work through Claude Code natively. Each platform re-links the WhatsApp session on startup, so they don't conflict — just don't run both at the same time on the same number.

**Option B — Import the session directly**, with no re-scan:

```
/whatsapp:configure import /path/to/other/.whatsapp/auth
```

Validates the source, backs up the current session to `auth.backup-<timestamp>/`, copies the credentials over, and tightens permissions. After import, `/reload-plugins` picks up the imported session.

> **Important**: importing creds that are also in active use elsewhere will cause both sides to fight for the WhatsApp session. Stop the source app first.

Full migration walkthrough in [docs/configuration.md#auth-migration](docs/configuration.md#auth-migration).

### [Always-on (run as a background service)](#always-on-run-as-a-background-service)

> *Full recipes (launchd, systemd, Task Scheduler) in [docs/operations.md#background-service](docs/operations.md#background-service).*

To keep your WhatsApp agent running permanently, wrap Claude Code with your platform's process manager:

**macOS (launchd)** — create a `com.whatsapp-agent.plist` under `~/Library/LaunchAgents/` that runs `claude --dangerously-load-development-channels plugin:whatsapp@claude-whatsapp --dangerously-skip-permissions` with `RunAtLoad` and `KeepAlive` set.

**Linux (systemd)** — create `~/.config/systemd/user/whatsapp-agent.service` with the same command; enable with `systemctl --user enable --now whatsapp-agent`.

**Windows (Task Scheduler)** — scheduled task that runs at login, with "Start in" set to your agent folder.

### [Multiple agents](#multiple-agents)

Each agent folder has its own WhatsApp session and access control:

```
~/agent-sales/.whatsapp/     ← WhatsApp #1
~/agent-support/.whatsapp/   ← WhatsApp #2
```

Install the plugin in each folder with local scope and scan a separate QR code for each. See [docs/operations.md#multiple-agents--multiple-numbers](docs/operations.md#multiple-agents--multiple-numbers) for the caveats (one instance per number, single-instance lock).

## [Session & data](#session--data)

> *Integration details and public contract for companion plugins: [docs/state-contract.md](docs/state-contract.md).*

State is stored under a "channel directory": `<project>/.whatsapp/` for local-scope installs, otherwise `~/.claude/channels/whatsapp/`. Top-level layout:

```
<channel-dir>/
├── auth/                          # WhatsApp session keys (private)
├── inbox/                         # Downloaded inbound media + exports
├── logs/
│   ├── conversations/             # Daily .jsonl + .md transcripts
│   └── system.log                 # Server events
├── access.json                    # DM policy, allowlist, groups, pending
├── config.json                    # Plugin settings
├── recent-groups.json             # Unknown groups that dropped messages
├── messages.db                    # SQLite + FTS5 search store
├── status.json                    # Connection state
├── transcriber-status.json        # Voice transcription pipeline state
├── qr.png                         # Last QR (transient)
└── server.pid                     # Single-instance lock
```

Reset the linked session with `/whatsapp:configure reset`. Everything else (access, config, history) survives a reset.

## [Works alongside other plugins](#works-alongside-other-plugins)

This plugin is namespaced under its own plugin id (`whatsapp`) and its own MCP server name (`whatsapp`), so loading it together with other plugins does not collide on tool names, skill names, or hooks. Nothing here assumes any specific other plugin is installed.

A few companion plugins already integrate with claude-whatsapp — see [docs/state-contract.md#worked-example-clawcode-integration](docs/state-contract.md#worked-example-clawcode-integration) for how ClawCode ([crisandrews/ClawCode](https://github.com/crisandrews/ClawCode)) uses the public contract.

## [Updating, uninstalling, and cache](#updating-uninstalling-and-cache)

> *Full procedures and what-survives-what in [docs/operations.md#updating](docs/operations.md#updating).*

**Update:** `/plugin update whatsapp@claude-whatsapp`, close Claude, relaunch, wait for the deps install notification (~60s on first update), then `/reload-plugins`. Your session / access / config / message history are preserved.

**Uninstall:** `/plugin uninstall whatsapp@claude-whatsapp`. The channel directory remains — delete `<your-project>/.whatsapp/` (or `~/.claude/channels/whatsapp/`) if you also want to wipe state.

**Clear cache:** close Claude, `rm -rf ~/.claude/plugins/cache/claude-whatsapp`, reopen and reinstall.

## [Troubleshooting](#troubleshooting)

> *Full catalogue of symptoms → causes → fixes in [docs/troubleshooting.md](docs/troubleshooting.md).*

- **After `/plugin update`, the agent stops responding** — The plugin is reinstalling its dependencies in the background. Wait, don't restart. Run `/whatsapp:configure` to see live status — it'll report `deps_missing` while the install runs and transition out automatically. Once out, `/reload-plugins` brings everything cleanly online.
- **Voice messages transcribe in the wrong language** — Set your language explicitly: `/whatsapp:configure audio es`. Without it, the model often defaults to English on short clips.
- **QR code expired** — Run `/whatsapp:configure` again. The server generates a fresh QR every ~20 seconds.
- **WhatsApp disconnected after a phone-side logout** — Run `/whatsapp:configure reset` then `/whatsapp:configure` to scan a new QR.

## [Important](#important)

- **Unofficial API** — Baileys is not endorsed by WhatsApp. Use responsibly — no spam, no bulk messaging.
- **One linked device slot** — Unlink anytime from WhatsApp > Settings > Linked Devices.
- **Local-only message history** — Inbound and outbound messages (including reactions, edits, and history backfills) are indexed to a local SQLite store with FTS5; the `search_messages`, `fetch_history`, and `export_chat` tools sit on top. Nothing leaves your machine.

## [Disclaimer](#disclaimer)

This project is not affiliated with, endorsed by, or associated with WhatsApp, Meta, or Anthropic. WhatsApp is a trademark of Meta Platforms, Inc. Claude is a trademark of Anthropic, PBC. This plugin uses the unofficial Baileys library for WhatsApp Web connectivity.
