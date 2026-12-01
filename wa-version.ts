// Chooses the WhatsApp Web client version announced at connect time. PURE
// apart from the injected lookups, so it can be unit-tested without Baileys.
//
// WhatsApp closes the socket with a 405 when the announced build is
// deprecated, before any QR or pairing code is issued. Baileys'
// fetchLatestBaileysVersion() does not ask WhatsApp: it reads a constant from
// the Baileys repo and still reports isLatest: true. When WhatsApp deprecated
// 2.3000.1043857760 (about 00:12 UTC on 2026-12-01), every client announcing
// it got 405 on every reconnect until that constant was bumped. The live
// lookup (fetchLatestWaWebVersion, which reads web.whatsapp.com/sw.js) now
// comes first; the repo constant and then Baileys' bundled default are the
// fallbacks.

export interface VersionLookupResult {
  version?: unknown
  isLatest?: boolean
  error?: unknown
}

export type VersionSource = 'whatsapp' | 'baileys-repo' | 'bundled'

export interface ResolvedWaVersion {
  /** Undefined means "let Baileys use its bundled default". */
  version?: number[]
  source: VersionSource
  /** Why earlier sources were skipped, for the log. */
  detail?: string
}

export async function resolveWaVersion(lookups: {
  fetchLive?: () => Promise<VersionLookupResult>
  fetchRepo?: () => Promise<VersionLookupResult>
}): Promise<ResolvedWaVersion> {
  const skipped: string[] = []

  if (lookups.fetchLive) {
    try {
      const r = await lookups.fetchLive()
      // On failure Baileys returns its bundled version with isLatest: false,
      // which is exactly the stale number we must not trust.
      if (r?.isLatest === true && isValidVersion(r.version)) {
        return { version: r.version, source: 'whatsapp' }
      }
      skipped.push(`live lookup: ${describe(r?.error) || 'no client revision'}`)
    } catch (e) {
      skipped.push(`live lookup: ${describe(e)}`)
    }
  } else {
    skipped.push('live lookup: not available in this Baileys')
  }

  if (lookups.fetchRepo) {
    try {
      const r = await lookups.fetchRepo()
      if (isValidVersion(r?.version)) {
        return { version: r.version, source: 'baileys-repo', detail: skipped.join('; ') }
      }
      skipped.push(`repo lookup: ${describe(r?.error) || 'no version'}`)
    } catch (e) {
      skipped.push(`repo lookup: ${describe(e)}`)
    }
  }

  return { source: 'bundled', detail: skipped.join('; ') }
}

export function isValidVersion(v: unknown): v is number[] {
  return Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && n >= 0)
}

function describe(e: unknown): string {
  if (!e) return ''
  if (e instanceof Error) return e.message
  if (typeof e === 'object' && 'message' in (e as object)) return String((e as { message: unknown }).message)
  return String(e)
}
