const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

// Compile pure TypeScript modules in memory; never access Chrome or user storage.
function load(file) {
  const filename = path.resolve(__dirname, '..', file)
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023 },
  }).outputText
  const module = { exports: {} }
  const localRequire = (name) => load(path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(filename), name + '.ts')))
  new Function('require', 'module', 'exports', output)(localRequire, module, module.exports)
  return module.exports
}
const { dayEntries, heatLevel, durationLabel, groupDayEntries } = load('src/shared/history.ts')
const { appendSession, applySessionPatch, restoreSession, emptyState } = load('src/shared/storage.ts')
const { timelineRange, timelineTicks, timelinePosition, liveSession } = load('src/shared/timeline.ts')
const session = (start, end, durationMs = end - start) => ({ id: 'one', title: 'Task', mode: 'stopwatch', startedAt: +start, endedAt: +end, durationMs })

test('overnight month boundary splits duration exactly once', () => {
  const record = session(new Date(2026, 9, 31, 23), new Date(2026, 10, 1, 1))
  assert.equal(dayEntries([record], new Date(2026, 9, 31))[0].durationMs, 3600000)
  assert.equal(dayEntries([record], new Date(2026, 10, 1))[0].durationMs, 3600000)
  assert.deepEqual(dayEntries([record], new Date(2026, 10, 2)), [])
})
test('exact midnight endpoint is excluded from next day; leap day works', () => {
  const record = session(new Date(2024, 1, 29, 23), new Date(2024, 2, 1))
  assert.equal(dayEntries([record], new Date(2024, 1, 29))[0].durationMs, 3600000)
  assert.deepEqual(dayEntries([record], new Date(2024, 2, 1)), [])
})
test('legacy paused duration remains proportional and totals are conserved', () => {
  const record = session(new Date(2026, 9, 31, 23), new Date(2026, 10, 1, 1), 3600000)
  assert.equal(dayEntries([record], new Date(2026, 9, 31))[0].durationMs, 1800000)
  assert.equal(dayEntries([record], new Date(2026, 10, 1))[0].durationMs, 1800000)
})
test('bad duration is skipped and empty history is valid', () => {
  assert.deepEqual(dayEntries([], new Date()), [])
  assert.deepEqual(dayEntries([session(new Date(), new Date(), NaN)], new Date()), [])
})
test('fixed heat thresholds and readable duration labels', () => {
  assert.deepEqual([0, 1, 3600000, 7200000, 14400000].map(heatLevel), [0, 1, 2, 3, 4])
  assert.equal(durationLabel(0), '0m')
  assert.equal(durationLabel(12000), '<1m')
  assert.equal(durationLabel(9300000), '2h 35m')
})
test('appending record 501 preserves all previous records without mutation', () => {
  const old = Array.from({length: 500}, (_, i) => ({id: String(i)}))
  const next = appendSession(old, {id: 'new'})
  assert.equal(next.length, 501)
  assert.equal(next.at(-1).id, '499')
  assert.equal(old.length, 500)
})
test('production extension has no development loader dependency', () => {
  const html = fs.readFileSync(path.resolve(__dirname, '../dist/index.html'), 'utf8')
  assert.doesNotMatch(html, /Vite Dev Mode|localhost|127\.0\.0\.1|loading-page/)
  const worker = fs.readFileSync(path.resolve(__dirname, '../dist/service-worker-loader.js'), 'utf8')
  assert.doesNotMatch(worker, /localhost|127\.0\.0\.1|vite/i)
})

test('task summaries combine separated segments and sort by total, with chronological details', () => {
  const entries = [
    { id: 'b', title: '学数学', startedAt: 3, durationMs: 941000 },
    { id: 'c', title: '看书', startedAt: 2, durationMs: 1456000 },
    { id: 'a', title: ' 学数学 ', startedAt: 1, durationMs: 2519000 },
  ]
  const grouped = groupDayEntries(entries)
  assert.deepEqual(grouped.map(({title, durationMs}) => [title, durationMs]), [['学数学', 3460000], ['看书', 1456000]])
  assert.deepEqual(grouped[0].entries.map(({id}) => id), ['a', 'b'])
  assert.equal(entries[0].id, 'b')
  assert.deepEqual(groupDayEntries([]), [])
})

test('rename preserves paused duration and precision; time edit reallocates overnight totals', () => {
  const original = session(new Date(2026, 9, 31, 23, 0, 0, 123), new Date(2026, 10, 1, 1, 0, 0, 123), 3600000)
  const state = { ...emptyState(), sessions: [original] }
  const renamed = applySessionPatch(state, { ...original, title: ' Reading ' })
  assert.equal(renamed.ok, true)
  assert.equal(renamed.state.sessions[0].durationMs, 3600000)
  assert.equal(renamed.state.sessions[0].title, 'Reading')
  assert.equal(renamed.state.sessions[0].startedAt, original.startedAt)
  const edited = applySessionPatch(state, { ...original, startedAt: +new Date(2026, 9, 31, 22), endedAt: +new Date(2026, 10, 1, 2) })
  assert.equal(edited.state.sessions[0].durationMs, 14400000)
  assert.equal(dayEntries(edited.state.sessions, new Date(2026, 9, 31))[0].durationMs, 7200000)
  assert.equal(dayEntries(edited.state.sessions, new Date(2026, 10, 1))[0].durationMs, 7200000)
  assert.equal(state.sessions[0], original)
})

test('invalid or stale record edits fail without changing records', () => {
  const original = session(new Date(2026, 10, 1, 9), new Date(2026, 10, 1, 10))
  const state = { ...emptyState(), sessions: [original] }
  for (const patch of [{ endedAt: original.startedAt }, { startedAt: NaN }, { endedAt: original.startedAt + 999 }, { id: 'missing' }]) {
    assert.equal(applySessionPatch(state, { ...original, ...patch }).ok, false)
  }
  assert.equal(state.sessions[0], original)
})

test('undo restores only the deleted record, preserving current state and avoiding duplicates', () => {
  const original = session(new Date(2026, 10, 1, 9), new Date(2026, 10, 1, 10), 123456)
  const other = { ...original, id: 'other', title: 'Changed elsewhere' }
  const state = { ...emptyState(), sessions: [other], active: { id: 'running' } }
  const restored = restoreSession(state, original)
  assert.equal(restored.sessions.length, 2)
  assert.equal(restored.sessions.find((s) => s.id === original.id), original)
  assert.equal(restored.sessions.find((s) => s.id === other.id), other)
  assert.equal(restored.active, state.active)
  assert.equal(restoreSession(restored, { ...original, title: 'stale' }), restored)
})

test('timeline defaults to 09–20 and extends to whole hours for early and late records', () => {
  const date = new Date(2026, 10, 2)
  const early = session(new Date(2026, 10, 2, 8, 20), new Date(2026, 10, 2, 8, 45))
  const late = { ...session(new Date(2026, 10, 2, 20, 30), new Date(2026, 10, 2, 21, 15)), id: 'late' }
  assert.deepEqual(timelineRange([], date), { start: 540, end: 1200 })
  assert.deepEqual(timelineRange([early], date), { start: 480, end: 1200 })
  assert.deepEqual(timelineRange([late], date), { start: 540, end: 1320 })
  const range = timelineRange([early, late], date)
  assert.deepEqual(range, { start: 480, end: 1320 })
  assert.deepEqual(timelineRange([], date, range), range)
  for (const record of [early, late]) {
    const pos = timelinePosition(record, date, range)
    assert.ok(parseFloat(pos.width) > 0)
    assert.ok(parseFloat(pos.left) >= 0)
    assert.ok(parseFloat(pos.left) + parseFloat(pos.width) <= 100)
  }
  assert.deepEqual(timelineTicks({ start: 540, end: 1200 }), [540, 720, 900, 1080, 1200])
  assert.ok(timelineTicks({ start: 0, end: 1440 }).length <= 7)
})

test('running records expand immediately, cross the hour and split at midnight', () => {
  const start = +new Date(2026, 10, 2, 20, 30)
  const active = { id: 'timer', title: 'Reading', mode: 'stopwatch', status: 'running', segmentStartedAt: start, accumulatedMs: 0 }
  const initial = liveSession(active, start)
  assert.ok(initial.durationMs > 0)
  assert.equal(timelineRange([initial], new Date(start)).end, 1260)
  const later = liveSession(active, +new Date(2026, 10, 2, 21, 15))
  assert.equal(timelineRange([later], new Date(start)).end, 1320)
  const overnight = liveSession(active, +new Date(2026, 10, 3, 0, 15))
  const yesterday = dayEntries([overnight], new Date(2026, 10, 2))
  const today = dayEntries([overnight], new Date(2026, 10, 3))
  assert.equal(timelineRange(yesterday, new Date(2026, 10, 2)).end, 1440)
  assert.deepEqual(timelineRange(today, new Date(2026, 10, 3)), { start: 0, end: 1200 })
  assert.equal(today[0].durationMs, 15 * 60000)
  assert.equal(liveSession({ ...active, status: 'paused' }, start), null)
  assert.equal(liveSession(null, start), null)
})
