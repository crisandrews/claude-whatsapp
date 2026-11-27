// ---------------------------------------------------------------------------
// Permission relay — which WhatsApp answer resolves which permission request
// ---------------------------------------------------------------------------
// Claude Code emits `notifications/claude/channel/permission_request` when a
// tool call needs approval. server.ts relays it to the owner's DM(s) and
// records it here; an owner answer (a reaction on that prompt, or
// `yes <id>` / `no <id>`) becomes a `notifications/claude/channel/permission`
// decision.
//
// How long an answer can count is Claude Code's call, not ours. Its pending
// map for channel decisions has no TTL: an entry lives until the dialog is
// answered (here, in the terminal or on another channel) or the tool call is
// aborted, and a decision for an id it no longer holds is ignored ("stale or
// unknown ID"). Claude Code never tells the channel that a dialog closed, so
// the plugin cannot know when a request is over. A timer here (the old fixed
// 5 minutes) only ever refused answers Claude Code would still have accepted.
//
// So a request is tracked until the owner answers it on WhatsApp, a newer
// request reuses its id, or — to bound memory — it is the oldest of more than
// MAX_TRACKED_PERMISSIONS tracked requests. Never on a timer.
//
// What this module guarantees (tests/permission-relay.test.ts):
// - a reaction resolves only the request its prompt message was sent for;
// - an id that is unknown, replaced or dropped resolves nothing;
// - each request yields at most one decision (take() removes it).
// Owner-only authorization stays with the caller (canApprovePermission on a
// LIVE access snapshot); nothing here can approve anything by itself.
//
// Pure: no Baileys, no MCP, no filesystem, no clock reads.

export const MAX_TRACKED_PERMISSIONS = 100

export interface TrackedPermission {
  requestId: string
  toolName: string
  /** WhatsApp ids of the prompt messages the plugin sent for this request. */
  messageIds: string[]
  /** When the prompt was relayed (ms since epoch, supplied by the caller). */
  relayedAt: number
}

export interface TrackResult {
  /** An entry with the same id was already tracked and has been replaced. */
  replaced: boolean
  /** Ids no longer tracked because the cap was exceeded, oldest first. */
  evicted: string[]
}

export class PermissionRelayRegistry {
  // Map iteration order is insertion order, i.e. oldest relay first.
  private readonly byId = new Map<string, TrackedPermission>()
  private readonly byMessageId = new Map<string, string>()
  private readonly limit: number

  constructor(limit: number = MAX_TRACKED_PERMISSIONS) {
    this.limit = Math.max(1, Math.floor(limit))
  }

  /**
   * Track a relayed request under the ids of the prompt messages actually
   * sent. A previous entry with the same id is replaced first, so a reaction
   * on the older prompt can no longer resolve the new request. Nothing is
   * tracked when no prompt was delivered.
   */
  track(requestId: string, toolName: string, messageIds: string[], relayedAt: number): TrackResult {
    const replaced = this.take(requestId) !== undefined
    const ids = [...new Set(messageIds.filter((m) => typeof m === 'string' && m.length > 0))]
    if (ids.length === 0) return { replaced, evicted: [] }
    this.byId.set(requestId, { requestId, toolName, messageIds: ids, relayedAt })
    for (const mid of ids) this.byMessageId.set(mid, requestId)
    const evicted: string[] = []
    while (this.byId.size > this.limit) {
      const oldest = this.byId.keys().next().value
      if (oldest === undefined) break
      this.take(oldest)
      evicted.push(oldest)
    }
    return { replaced, evicted }
  }

  /** The tracked request a text reply names, if any. */
  get(requestId: string): TrackedPermission | undefined {
    return this.byId.get(requestId)
  }

  /** The tracked request a reaction targets: only a prompt the plugin sent for it. */
  getByMessageId(messageId: string): TrackedPermission | undefined {
    const requestId = this.byMessageId.get(messageId)
    return requestId === undefined ? undefined : this.byId.get(requestId)
  }

  /** Stop tracking a request and return it. Called before a decision is
   *  relayed, so a second answer to the same request finds nothing. */
  take(requestId: string): TrackedPermission | undefined {
    const entry = this.byId.get(requestId)
    if (!entry) return undefined
    this.byId.delete(requestId)
    for (const mid of entry.messageIds) {
      if (this.byMessageId.get(mid) === requestId) this.byMessageId.delete(mid)
    }
    return entry
  }

  get size(): number {
    return this.byId.size
  }
}
