import test from 'node:test'
import assert from 'node:assert/strict'
import { createDefaultData, createSpace, deleteSpace } from '../src/state/spaces.js'
import { setWidgetSize } from '../src/state/widgetSizes.js'
import { addMemo, updateMemoContent, setMemoSize } from '../src/state/memos.js'
import { loadData, saveData } from '../src/storage/storage.js'
import { THEME_REGIONS, WIDGET_IDS, defaultArrangement, editingSnapshot, applyThemeEditing, moveWidget, widgetRegion, validateArrangement, contrastRatio } from '../src/state/themeEditing.js'

function memory(data) { return { raw: JSON.stringify(data), writes: 0, fail: false, getItem() { return this.raw }, setItem(key, value) { if (this.fail) throw new DOMException('quota', 'QuotaExceededError'); this.raw = value; this.writes++ } } }

test('6개 테마 기본 영역은 8개 위젯을 중복 없이 유지하고 이동은 원본을 변경하지 않는다', () => {
  for (const themeId of Object.keys(THEME_REGIONS)) {
    const initial = defaultArrangement(themeId), before = structuredClone(initial)
    validateArrangement(initial, themeId)
    assert.deepEqual(Object.values(initial.regions).flat().sort(), [...WIDGET_IDS].sort())
    const last = Object.keys(initial.regions).at(-1)
    const moved = moveWidget(initial, 'clock', last, 0)
    validateArrangement(moved, themeId)
    assert.equal(moved.regions[last][0], 'clock')
    assert.equal(widgetRegion(moved, 'clock'), last)
    assert.deepEqual(initial, before)
    const reordered = moveWidget(moved, 'clock', last, 1)
    assert.equal(reordered.regions[last][Math.min(1, reordered.regions[last].length - 1)], 'clock')
    validateArrangement(reordered, themeId)
  }
})

test('이전 version 1·2 데이터는 읽기만으로 설정을 추가하거나 원본을 저장하지 않는다', () => {
  for (const version of [1, 2]) {
    const data = createDefaultData()
    if (version === 1) { data.version = 1; data.quote = ''; delete data.spaces[0].quote }
    const storage = memory(data), original = storage.raw, loaded = loadData(storage)
    assert.equal(loaded.error, null)
    for (const themeId of Object.keys(THEME_REGIONS)) assert.deepEqual(editingSnapshot(loaded.data, data.activeSpaceId, themeId).arrangement, defaultArrangement(themeId))
    assert.equal(loaded.data.layout, undefined)
    assert.equal(storage.raw, original)
    assert.equal(storage.writes, 0)
  }
})

test('적용은 최신 콘텐츠와 다른 공간·테마·메모 크기를 보존하고 저장·복원한다', () => {
  let data = createDefaultData(), a = data.activeSpaceId
  data = createSpace(data, 'B'); const b = data.activeSpaceId
  const first = addMemo(data, a), second = addMemo(first.data, b)
  data = setMemoSize(second.data, b, second.memo.id, 'l', 'basic')
  data = setWidgetSize(data, { spaceId: b, themeId: 'basic', widgetId: 'clock', size: 's' })
  data = setWidgetSize(data, { spaceId: a, themeId: 'emotional', widgetId: 'clock', size: 'l' })
  const otherSpace = structuredClone(data.layout.basic.spaces[b]), otherTheme = structuredClone(data.layout.emotional)
  const draft = editingSnapshot(data, a, 'basic')
  draft.arrangement = moveWidget(draft.arrangement, 'memos', 'hero', 0)
  draft.arrangement.hidden = ['clock']
  draft.arrangement.styles.todos = { background: '#112233', color: '#ffffff', border: false, radius: 8 }
  draft.memoSizes[first.memo.id] = 's'
  draft.sizes.memos = { width: 760, height: 600 }
  data = updateMemoContent(data, a, first.memo.id, '편집 중 저장된 최신 메모\n둘째 줄')
  const next = applyThemeEditing(data, a, 'basic', draft)
  assert.deepEqual(next.spaces, data.spaces)
  assert.deepEqual(next.layout.basic.spaces[b], otherSpace)
  assert.deepEqual(next.layout.emotional, otherTheme)
  assert.equal(next.layout.basic.memo.sizes[second.memo.id], 'l')
  const storage = memory(next)
  assert.equal(saveData(next, storage).error, null)
  assert.deepEqual(editingSnapshot(loadData(storage).data, a, 'basic'), draft)
  const removed = deleteSpace(next, a)
  assert.equal(removed.layout.basic.spaces[a], undefined)
  assert.deepEqual(removed.layout.basic.spaces[b], otherSpace)
  assert.throws(() => applyThemeEditing(removed, a, 'basic', draft), /공간/)
})

test('저장 실패·재시도는 최신 편집과 콘텐츠를 보존하고 중복 항목을 만들지 않는다', () => {
  const data = createDefaultData(), id = data.activeSpaceId, draft = editingSnapshot(data, id, 'basic')
  draft.arrangement.hidden = [...WIDGET_IDS]
  const next = applyThemeEditing(data, id, 'basic', draft), storage = memory(data), raw = storage.raw
  storage.fail = true
  assert.ok(saveData(next, storage).error)
  assert.equal(storage.raw, raw)
  storage.fail = false
  assert.equal(saveData(next, storage).error, null)
  assert.deepEqual(loadData(storage).data.spaces, data.spaces)
  assert.deepEqual(editingSnapshot(loadData(storage).data, id, 'basic'), draft)
})

test('손상된 영역·중복/누락 위젯·스타일·설정 버전은 원본 보호로 차단한다', () => {
  for (const corrupt of [
    (s) => { s.version = 2 }, (s) => { s.hidden = ['unknown'] }, (s) => { s.hidden = ['clock', 'clock'] },
    (s) => { s.regions.hero.push('clock') }, (s) => { delete s.regions.hero },
    (s) => { s.styles.clock = { background: 'url(https://example.com)' } },
    (s) => { s.styles.clock = { radius: 999 } }, (s) => { s.styles.clock = { position: 'fixed' } },
  ]) {
    const data = createDefaultData(), id = data.activeSpaceId
    const next = applyThemeEditing(data, id, 'basic', editingSnapshot(data, id, 'basic'))
    corrupt(next.layout.basic.spaces[id].arrangement)
    const storage = memory(next), raw = storage.raw
    assert.ok(loadData(storage).error)
    assert.equal(loadData(storage).data, null)
    assert.equal(storage.raw, raw)
    assert.equal(storage.writes, 0)
  }
  assert.equal(contrastRatio('#000000', '#ffffff'), 21)
  assert.equal(contrastRatio('#ffffff', '#ffffff'), 1)
})
