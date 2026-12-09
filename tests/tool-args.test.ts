// Unit tests for tool-argument checking: a parameter a tool doesn't declare
// fails the call instead of being silently ignored.
// Imports PURE modules only — never server.ts / bootstrap.mjs.

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkToolArgs, suggestToolArg, ALWAYS_ACCEPTED_TOOL_ARGS } from '../lib.ts'

const CHAT = '56912345678@s.whatsapp.net'
const TOKEN = 'A'.repeat(43)
const REPLY_SCHEMA = {
  type: 'object',
  properties: {
    chat_id: { type: 'string' },
    text: { type: 'string' },
    reply_to: { type: 'string' },
    mentions: { type: 'array', items: { type: 'string' } },
    file_path: { type: 'string' },
  },
  required: ['chat_id', 'text'],
}
const REPLY_ARGS = Object.keys(REPLY_SCHEMA.properties)
const REACT_ARGS = ['chat_id', 'message_id', 'emoji']
const ACCEPTED_REPLY = 'Accepted parameters: `chat_id`, `text`, `reply_to`, `mentions`, `file_path`.'

test('declared arguments pass', () => {
  assert.equal(checkToolArgs('reply', { chat_id: CHAT, text: 'hi' }, REPLY_SCHEMA), null)
  assert.equal(
    checkToolArgs('reply', { chat_id: CHAT, text: 'hi', reply_to: 'ABC', mentions: [CHAT], file_path: '/tmp/a.pdf' }, REPLY_SCHEMA),
    null,
  )
})

test('no arguments at all pass — required fields stay the handler’s job', () => {
  assert.equal(checkToolArgs('reply', undefined, REPLY_SCHEMA), null)
  assert.equal(checkToolArgs('reply', null, REPLY_SCHEMA), null)
  assert.equal(checkToolArgs('reply', {}, REPLY_SCHEMA), null)
  assert.equal(checkToolArgs('remove_profile_picture', {}, { properties: {} }), null)
})

test('reply with files: [...] is refused and points at file_path', () => {
  assert.equal(
    checkToolArgs('reply', { chat_id: CHAT, text: 'here it is', files: ['/tmp/song.mp3'] }, REPLY_SCHEMA),
    'Unknown parameter `files` for `reply`. Did you mean `file_path`? ' +
      'This tool sends one file per call: call it once for each file. ' +
      `${ACCEPTED_REPLY} Nothing was sent or changed.`,
  )
})

test('the one-file-per-call note shows only when several files were implied', () => {
  const single = checkToolArgs('reply', { chat_id: CHAT, text: 'x', file: '/tmp/a.pdf' }, REPLY_SCHEMA)
  assert.equal(single, `Unknown parameter \`file\` for \`reply\`. Did you mean \`file_path\`? ${ACCEPTED_REPLY} Nothing was sent or changed.`)
  // A singular name holding an array still means "several files".
  const arrayValue = checkToolArgs('reply', { chat_id: CHAT, text: 'x', media: ['/tmp/a.jpg', '/tmp/b.jpg'] }, REPLY_SCHEMA)
  assert.match(arrayValue!, /Did you mean `file_path`\? This tool sends one file per call/)
  const plural = checkToolArgs('reply', { chat_id: CHAT, text: 'x', attachments: '/tmp/a.jpg' }, REPLY_SCHEMA)
  assert.match(plural!, /This tool sends one file per call/)
  // Not about files at all → no note.
  assert.doesNotMatch(checkToolArgs('reply', { chat_id: CHAT, caption: 'x' }, REPLY_SCHEMA)!, /one file per call/)
})

test('several unknown parameters are all named, with a suggestion for each one that has one', () => {
  assert.equal(
    checkToolArgs('reply', { chat_id: CHAT, files: ['/tmp/a.mp3'], caption: 'x', foo: 1 }, REPLY_SCHEMA),
    'Unknown parameters `files`, `caption`, `foo` for `reply`. ' +
      'Did you mean `file_path` instead of `files`, `text` instead of `caption`? ' +
      'This tool sends one file per call: call it once for each file. ' +
      `${ACCEPTED_REPLY} Nothing was sent or changed.`,
  )
})

test('an unknown parameter without a likely match still lists what the tool accepts', () => {
  assert.equal(
    checkToolArgs('reply', { chat_id: CHAT, text: 'x', priority: 'high' }, REPLY_SCHEMA),
    `Unknown parameter \`priority\` for \`reply\`. ${ACCEPTED_REPLY} Nothing was sent or changed.`,
  )
})

test('requestEnvelopeToken is accepted by every tool, declared or not', () => {
  assert.deepEqual([...ALWAYS_ACCEPTED_TOOL_ARGS], ['requestEnvelopeToken'])
  assert.equal(checkToolArgs('reply', { chat_id: CHAT, text: 'x', requestEnvelopeToken: TOKEN }, REPLY_SCHEMA), null)
  assert.equal(checkToolArgs('remove_profile_picture', { requestEnvelopeToken: TOKEN }, { properties: {} }), null)
  // Only the exact name: a variant is a typo and gets refused like any other.
  assert.match(checkToolArgs('reply', { chat_id: CHAT, text: 'x', request_envelope_token: TOKEN }, REPLY_SCHEMA)!, /^Unknown parameter `request_envelope_token`/)
})

test('a tool without parameters says so', () => {
  assert.equal(
    checkToolArgs('remove_profile_picture', { file_path: '/tmp/a.png' }, { properties: {} }),
    'Unknown parameter `file_path` for `remove_profile_picture`. This tool takes no parameters. Nothing was sent or changed.',
  )
  assert.match(checkToolArgs('remove_profile_picture', { x: 1 }, undefined)!, /This tool takes no parameters/)
})

test('names that exist on Object.prototype are unknown parameters, not crashes', () => {
  const proto = JSON.parse('{"chat_id":"x","__proto__":1,"constructor":1,"toString":1,"hasOwnProperty":1}')
  const msg = checkToolArgs('reply', proto, REPLY_SCHEMA)
  assert.match(msg!, /^Unknown parameters `__proto__`, `constructor`, `toString`, `hasOwnProperty` for `reply`\./)
  assert.equal(suggestToolArg('constructor', REPLY_ARGS), null)
  assert.equal(suggestToolArg('__proto__', REPLY_ARGS), null)
})

test('long lists are capped and names are shown on one line', () => {
  const many: Record<string, number> = { chat_id: 1 }
  for (let i = 0; i < 13; i++) many[`extra${i}`] = i
  const msg = checkToolArgs('reply', many, REPLY_SCHEMA)!
  assert.match(msg, /^Unknown parameters `extra0`, .*`extra9` and 3 more for `reply`\./)
  assert.ok(!msg.includes('extra10'))
  const odd = checkToolArgs('reply', { ['a`b\nc' + 'x'.repeat(100)]: 1 }, REPLY_SCHEMA)!
  assert.ok(!odd.includes('\n'))
  assert.match(odd, /^Unknown parameter `a\?b\?cx{59}` for `reply`\./)
})

test('suggestToolArg — case and separator styles', () => {
  assert.equal(suggestToolArg('chatId', REPLY_ARGS), 'chat_id')
  assert.equal(suggestToolArg('CHAT-ID', REPLY_ARGS), 'chat_id')
  assert.equal(suggestToolArg('filePath', REPLY_ARGS), 'file_path')
  assert.equal(suggestToolArg('replyTo', REPLY_ARGS), 'reply_to')
})

test('suggestToolArg — singular / plural', () => {
  assert.equal(suggestToolArg('mention', REPLY_ARGS), 'mentions')
  assert.equal(suggestToolArg('file_paths', REPLY_ARGS), 'file_path')
  assert.equal(suggestToolArg('message_ids', REACT_ARGS), 'message_id')
})

test('suggestToolArg — head of a declared name', () => {
  assert.equal(suggestToolArg('files', REPLY_ARGS), 'file_path')
  assert.equal(suggestToolArg('file', REPLY_ARGS), 'file_path')
  assert.equal(suggestToolArg('chat', REPLY_ARGS), 'chat_id')
  assert.equal(suggestToolArg('message', REACT_ARGS), 'message_id')
  // `to` is the TAIL of reply_to and means the recipient, never the quote.
  assert.notEqual(suggestToolArg('to', REPLY_ARGS), 'reply_to')
})

test('suggestToolArg — synonyms, only when the tool declares the target', () => {
  assert.equal(suggestToolArg('caption', REPLY_ARGS), 'text')
  assert.equal(suggestToolArg('message', REPLY_ARGS), 'text')
  assert.equal(suggestToolArg('attachments', REPLY_ARGS), 'file_path')
  assert.equal(suggestToolArg('to', REPLY_ARGS), 'chat_id')
  assert.equal(suggestToolArg('to', ['target_chat_id', 'message_id', 'requestEnvelopeToken']), 'target_chat_id')
  assert.equal(suggestToolArg('path', ['attachment_path', 'message_id', 'requestEnvelopeToken']), 'attachment_path')
  assert.equal(suggestToolArg('caption', REACT_ARGS), null)
})

test('suggestToolArg — small typos', () => {
  assert.equal(suggestToolArg('mesage_id', REACT_ARGS), 'message_id')
  assert.equal(suggestToolArg('emojii', REACT_ARGS), 'emoji')
  assert.equal(suggestToolArg('txt', REPLY_ARGS), 'text')
})

test('suggestToolArg — nothing close, ambiguous, or too short → no suggestion', () => {
  assert.equal(suggestToolArg('priority', REPLY_ARGS), null)
  assert.equal(suggestToolArg('id', REACT_ARGS), null)
  assert.equal(suggestToolArg('admins', ['chat_id', 'admins_only_messages', 'admins_only_info']), null)
  assert.equal(suggestToolArg('', REPLY_ARGS), null)
  assert.equal(suggestToolArg('x', REPLY_ARGS), null)
  assert.equal(suggestToolArg('files', []), null)
})

// ---------------------------------------------------------------------------
// Source tripwires — read server.ts as TEXT (never import it) and check the
// real tool schemas and handlers against the check above.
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

type ToolDef = { name: string; inputSchema: { properties: Record<string, any>; required?: string[] } }

// The tool list is plain data (strings, arrays, objects); evaluate it as such.
const TOOL_LIST_MARKER = 'const TOOL_LIST = '
const toolListSrc = sliceBetween(serverSrc, TOOL_LIST_MARKER, '\nconst TOOLS_BY_NAME').slice(TOOL_LIST_MARKER.length)
const TOOLS: ToolDef[] = new Function(`return (${toolListSrc.replace(/ as const/g, '')})`)().tools
const callHandler = sliceBetween(serverSrc, 'mcp.setRequestHandler(CallToolRequestSchema', '\n})\n')

// Every parameter a tool's handler reads, from the ways handlers read them.
function readsOf(tool: string): { reads: Set<string>; uses: number; recognized: number } {
  let block = sliceBetween(callHandler, `case '${tool}': {`, '\n    }\n')
  const delegate = /return (?:await )?(\w+Tool)\(\(req\.params\.arguments \?\? \{\}\)/.exec(block)
  if (delegate) block += sliceBetween(serverSrc, `function ${delegate[1]}(`, '\n}\n')
  const reads = new Set<string>()
  let recognized = 0
  for (const m of block.matchAll(/\(args as any\)\.(\w+)/g)) { reads.add(m[1]); recognized++ }
  for (const m of block.matchAll(/\bargs\.(\w+)/g)) { reads.add(m[1]); recognized++ }
  for (const m of block.matchAll(/const \{([^}]*)\} = args\b/g)) {
    for (const name of m[1].split(',')) reads.add(name.trim().split(/[:=\s]/)[0])
    recognized++
  }
  for (const _ of block.matchAll(/extractEnvelopeToken\(args as Record<string, unknown>\)/g)) {
    reads.add('requestEnvelopeToken')
    recognized++
  }
  if (delegate) recognized++ // the `args` parameter of the delegate's signature
  const uses = [...block.matchAll(/\bargs\b/g)].length
  return { reads, uses, recognized }
}

test('tripwire — every tool call is checked before its handler runs', () => {
  const head = sliceBetween(callHandler, 'mcp.setRequestHandler(CallToolRequestSchema', 'switch (req.params.name)')
  assert.match(head, /const tool = TOOLS_BY_NAME\.get\(req\.params\.name\)/)
  assert.match(head, /checkToolArgs\(tool\.name, req\.params\.arguments, tool\.inputSchema\)/)
  assert.match(head, /return \{ content: \[\{ type: 'text', text: argsProblem \}\], isError: true \}/)
  assert.ok(head.indexOf('checkToolArgs(') < head.indexOf('const args ='), 'the check must come before the arguments are read')
})

test('tripwire — tools/list serves the same list the check uses', () => {
  assert.match(serverSrc, /const TOOLS_BY_NAME = new Map\(TOOL_LIST\.tools\.map\(/)
  assert.match(serverSrc, /mcp\.setRequestHandler\(ListToolsRequestSchema, async \(\) => TOOL_LIST\)/)
})

test('every listed tool has a handler and every handler is a listed tool', () => {
  const listed = TOOLS.map((t) => t.name).sort()
  const handled = [...callHandler.matchAll(/^    case '(\w+)': \{/gm)].map((m) => m[1]).sort()
  assert.ok(listed.length >= 50, `expected the full tool list, got ${listed.length}`)
  assert.deepEqual(handled, listed)
  assert.equal(new Set(listed).size, listed.length, 'tool names are unique')
})

test('every parameter a handler reads is declared by its tool — the check never refuses a real one', () => {
  for (const tool of TOOLS) {
    const declared = Object.keys(tool.inputSchema.properties)
    const { reads, uses, recognized } = readsOf(tool.name)
    assert.equal(uses, recognized, `${tool.name}: reads its arguments in a way this test doesn't recognize`)
    for (const name of reads) {
      assert.ok(declared.includes(name), `${tool.name} reads \`${name}\` but its inputSchema doesn't declare it`)
    }
    for (const name of tool.inputSchema.required ?? []) {
      assert.ok(declared.includes(name), `${tool.name}: required \`${name}\` is not a declared property`)
    }
  }
})

test('every tool accepts its declared parameters and refuses anything else', () => {
  for (const tool of TOOLS) {
    const all = Object.fromEntries(Object.keys(tool.inputSchema.properties).map((k) => [k, 'x']))
    assert.equal(checkToolArgs(tool.name, all, tool.inputSchema), null, tool.name)
    assert.equal(checkToolArgs(tool.name, { ...all, requestEnvelopeToken: TOKEN }, tool.inputSchema), null, tool.name)
    const msg = checkToolArgs(tool.name, { ...all, not_a_param: 'x' }, tool.inputSchema)
    assert.ok(msg?.startsWith(`Unknown parameter \`not_a_param\` for \`${tool.name}\`.`), tool.name)
    assert.ok(msg?.endsWith('Nothing was sent or changed.'), tool.name)
  }
})

test('reply takes exactly one file, as file_path — files is refused against the real schema', () => {
  const reply = TOOLS.find((t) => t.name === 'reply')!
  assert.deepEqual(Object.keys(reply.inputSchema.properties), REPLY_ARGS)
  assert.equal(reply.inputSchema.properties.file_path.type, 'string')
  assert.equal(
    checkToolArgs('reply', { chat_id: CHAT, text: 'x', files: ['/tmp/song.mp3'] }, reply.inputSchema),
    checkToolArgs('reply', { chat_id: CHAT, text: 'x', files: ['/tmp/song.mp3'] }, REPLY_SCHEMA),
  )
})

test('tripwire — reply reports what it actually sent', () => {
  const replyCase = sliceBetween(callHandler, "case 'reply': {", '\n    }\n')
  assert.match(replyCase, /text: `Sent file: \$\{path\.basename\(absPath\)\}\$\{quoteNote\}`/)
  assert.match(replyCase, /'Message sent'/)
})
