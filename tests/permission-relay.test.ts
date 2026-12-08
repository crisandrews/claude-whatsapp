// Unit tests for the permission relay bookkeeping: which WhatsApp answer
// resolves which Claude Code permission request, and for how long.
// Imports PURE modules only — never server.ts / bootstrap.mjs (starting the
// server would take over the live WhatsApp session).
//
// Run: node_modules/.bin/tsx --test tests/permission-relay.test.ts

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PermissionRelayRegistry, MAX_TRACKED_PERMISSIONS } from '../permission-relay.ts'
import { parsePermissionReply } from '../lib.ts'
import { canApprovePermission } from '../access-helpers.ts'

const OWNER = '12345678901234@lid'
const FRIEND = '56912345678@s.whatsapp.net'
const HOUR_MS = 60 * 60 * 1000

test('a relayed request is found by its id and by each of its prompt messages', () => {
  const reg = new PermissionRelayRegistry()
  const res = reg.track('abcde', 'Bash', ['MSG-A', 'MSG-B'], 1_000)
  assert.deepEqual(res, { replaced: false, evicted: [] })
  assert.equal(reg.get('abcde')?.toolName, 'Bash')
  assert.equal(reg.getByMessageId('MSG-A')?.requestId, 'abcde')
  assert.equal(reg.getByMessageId('MSG-B')?.requestId, 'abcde')
  assert.equal(reg.get('abcde')?.relayedAt, 1_000)
  assert.equal(reg.size, 1)
})

test('no expiry — an answer days after the prompt still resolves it', (t) => {
  // Fake clock and timers: if a timer-based expiry ever creeps back in, the
  // tick below fires it and this test fails.
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 0 })
  const reg = new PermissionRelayRegistry()
  reg.track('abcde', 'Bash', ['MSG-A'], Date.now())
  t.mock.timers.tick(5 * 60 * 1000 + 1) // the old 5-minute TTL
  assert.equal(reg.getByMessageId('MSG-A')?.requestId, 'abcde')
  t.mock.timers.tick(72 * HOUR_MS)
  assert.equal(reg.get('abcde')?.requestId, 'abcde')
  assert.equal(reg.getByMessageId('MSG-A')?.requestId, 'abcde')
})

test('a decision consumes the request — at most one decision per request', () => {
  const reg = new PermissionRelayRegistry()
  reg.track('abcde', 'Bash', ['MSG-A', 'MSG-B'], 0)
  const first = reg.take('abcde')
  assert.equal(first?.requestId, 'abcde')
  assert.equal(reg.take('abcde'), undefined, 'a second answer finds nothing')
  assert.equal(reg.get('abcde'), undefined)
  // …whichever prompt the second answer reacts to.
  assert.equal(reg.getByMessageId('MSG-A'), undefined)
  assert.equal(reg.getByMessageId('MSG-B'), undefined)
  assert.equal(reg.size, 0)
})

test('an unknown id, or a message the plugin did not send for a request, resolves nothing', () => {
  const reg = new PermissionRelayRegistry()
  reg.track('abcde', 'Bash', ['MSG-A'], 0)
  assert.equal(reg.get('zzzzz'), undefined)
  assert.equal(reg.getByMessageId('SOME-OTHER-MESSAGE'), undefined)
  assert.equal(reg.getByMessageId(''), undefined)
  assert.equal(reg.take('zzzzz'), undefined)
  // Nothing else was disturbed.
  assert.equal(reg.getByMessageId('MSG-A')?.requestId, 'abcde')
})

test('a reused id replaces the old entry — the old prompt can no longer resolve the new request', () => {
  const reg = new PermissionRelayRegistry()
  reg.track('abcde', 'Bash', ['OLD-MSG'], 0)
  const res = reg.track('abcde', 'Write', ['NEW-MSG'], 10)
  assert.equal(res.replaced, true)
  assert.equal(reg.getByMessageId('OLD-MSG'), undefined, 'a reaction on the older prompt must not count')
  assert.equal(reg.getByMessageId('NEW-MSG')?.toolName, 'Write')
  assert.equal(reg.get('abcde')?.toolName, 'Write')
  assert.equal(reg.size, 1)
})

test('a relay that delivered no prompt is not tracked (and still drops the entry it replaces)', () => {
  const reg = new PermissionRelayRegistry()
  assert.deepEqual(reg.track('abcde', 'Bash', [], 0), { replaced: false, evicted: [] })
  assert.equal(reg.get('abcde'), undefined)
  reg.track('fghij', 'Bash', ['MSG-F'], 0)
  assert.deepEqual(reg.track('fghij', 'Bash', ['', ''], 1), { replaced: true, evicted: [] })
  assert.equal(reg.get('fghij'), undefined)
  assert.equal(reg.getByMessageId('MSG-F'), undefined)
})

test('bounded — past the cap the oldest request is dropped, never a newer one', () => {
  const reg = new PermissionRelayRegistry(3)
  reg.track('aaaaa', 'Bash', ['M1'], 1)
  reg.track('bbbbb', 'Bash', ['M2'], 2)
  reg.track('ccccc', 'Bash', ['M3'], 3)
  const res = reg.track('ddddd', 'Bash', ['M4'], 4)
  assert.deepEqual(res.evicted, ['aaaaa'])
  assert.equal(reg.size, 3)
  assert.equal(reg.get('aaaaa'), undefined)
  assert.equal(reg.getByMessageId('M1'), undefined, 'a dropped request resolves nothing')
  for (const [id, mid] of [['bbbbb', 'M2'], ['ccccc', 'M3'], ['ddddd', 'M4']]) {
    assert.equal(reg.getByMessageId(mid)?.requestId, id)
  }
})

test('bounded — a re-relayed id counts as the newest, so it is not the next one dropped', () => {
  const reg = new PermissionRelayRegistry(2)
  reg.track('aaaaa', 'Bash', ['M1'], 1)
  reg.track('bbbbb', 'Bash', ['M2'], 2)
  reg.track('aaaaa', 'Bash', ['M1b'], 3)
  const res = reg.track('ccccc', 'Bash', ['M3'], 4)
  assert.deepEqual(res.evicted, ['bbbbb'])
  assert.equal(reg.getByMessageId('M1b')?.requestId, 'aaaaa')
})

test('default cap', () => {
  assert.equal(MAX_TRACKED_PERMISSIONS, 100)
  const reg = new PermissionRelayRegistry()
  for (let i = 0; i < MAX_TRACKED_PERMISSIONS + 5; i++) reg.track(`id${i}`, 'Bash', [`M${i}`], i)
  assert.equal(reg.size, MAX_TRACKED_PERMISSIONS)
  assert.equal(reg.get('id0'), undefined)
  assert.equal(reg.get(`id${MAX_TRACKED_PERMISSIONS + 4}`)?.requestId, `id${MAX_TRACKED_PERMISSIONS + 4}`)
})

test('text reply flow — only a tracked id, and only from a live owner, can decide', () => {
  const reg = new PermissionRelayRegistry()
  reg.track('tbxkq', 'Bash', ['MSG-T'], 0)
  const access = { ownerJids: [OWNER] }

  // Mobile autocaps: the parsed id is lowercased and matches the tracked one.
  const reply = parsePermissionReply('YES TBXKQ')
  assert.deepEqual(reply, { requestId: 'tbxkq', behavior: 'allow' })
  assert.ok(reg.get(reply!.requestId))
  assert.equal(canApprovePermission(access, OWNER), true)
  assert.equal(canApprovePermission(access, FRIEND), false, 'an allowlisted friend cannot approve')
  // An owner change between prompt and answer is honored (fresh snapshot).
  assert.equal(canApprovePermission({ ownerJids: [] }, OWNER), false)

  // A well-formed reply naming an id that was never relayed is not consumed.
  const other = parsePermissionReply('no puedo')
  assert.deepEqual(other, { requestId: 'puedo', behavior: 'deny' })
  assert.equal(reg.get(other!.requestId), undefined)
})

// ---------------------------------------------------------------------------
// Source tripwires — read server.ts as TEXT (never import it) and pin the
// wiring the pure tests above rely on.
// ---------------------------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url))
const serverSrc = fs.readFileSync(path.join(here, '..', 'server.ts'), 'utf8')

function sliceBetween(src: string, start: string, end: string): string {
  const i = src.indexOf(start)
  assert.ok(i >= 0, `marker not found: ${start}`)
  const j = src.indexOf(end, i + start.length)
  assert.ok(j > i, `end marker not found after ${start}: ${end}`)
  return src.slice(i, j)
}

const relaySection = () =>
  sliceBetween(serverSrc, '// Permission relay — bidirectional bridge', '// Owner-approved contact access requests')

test('tripwire — no timer or fixed TTL in the permission relay', () => {
  const section = relaySection()
  assert.ok(!/setTimeout\(|setInterval\(/.test(section), 'a timer would refuse answers Claude Code still accepts')
  assert.ok(!section.includes('PERMISSION_TIMEOUT'), 'no fixed expiry constant')
  assert.match(section, /const permissionRelay = new PermissionRelayRegistry\(\)/)
  assert.match(section, /permissionRelay\.track\(requestId, toolName, sentMessageIds, Date\.now\(\)\)/)
})

test('tripwire — a decision consumes the request before it is relayed, from one place only', () => {
  const decide = sliceBetween(serverSrc, 'function decidePermission(', '\n}\n')
  const take = decide.indexOf('permissionRelay.take(requestId)')
  const notify = decide.indexOf('notifyPermissionDecision(requestId, behavior)')
  assert.ok(take >= 0 && notify > take, 'take() must precede the notification')
  assert.match(decide, /if \(!entry\) return/)
  // Definition + the single call inside decidePermission.
  assert.equal(serverSrc.split('notifyPermissionDecision(').length - 1, 2)
})

test('tripwire — only the live owner can decide, by reply or by reaction', () => {
  for (const fn of ['function checkPermissionResponse(', 'function checkPermissionReaction(']) {
    const body = sliceBetween(serverSrc, fn, '\n}\n')
    const owner = body.indexOf('if (!canApprovePermission(loadAccess(), senderId)) return false')
    const decide = body.indexOf('decidePermission(')
    assert.ok(owner >= 0, `${fn} must check the live owner list`)
    assert.ok(decide > owner, `${fn} must check the owner before deciding`)
  }
  // Definition + the three calls in those two functions: no other path decides.
  assert.equal(serverSrc.split('decidePermission(').length - 1, 4)
})

test('tripwire — answers are only consumed in 1:1 DMs', () => {
  const inbound = sliceBetween(serverSrc, '// Permission relay only applies in DMs', "logConversation('in'")
  assert.match(inbound, /if \(!isGroup\) \{\s*if \(meta\.reaction && meta\.reacted_to_message_id\) \{\s*if \(checkPermissionReaction\(/)
  assert.match(inbound, /if \(text && checkPermissionResponse\(text, senderId\)\) return/)
  // Definition + that single call site each.
  assert.equal(serverSrc.split('checkPermissionReaction(').length - 1, 2)
  assert.equal(serverSrc.split('checkPermissionResponse(').length - 1, 2)
})
