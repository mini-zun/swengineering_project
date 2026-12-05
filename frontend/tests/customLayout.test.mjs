import test from 'node:test'
import assert from 'node:assert/strict'
import { createDefaultData, createSpace, deleteSpace } from '../src/state/spaces.js'
import { addMemo, updateMemoContent } from '../src/state/memos.js'
import { changeProductivity } from '../src/state/productivity.js'
import { setSpaceTheme } from '../src/state/themes.js'
import { setWidgetSize } from '../src/state/widgetSizes.js'
import { loadData, saveData } from '../src/storage/storage.js'
import { CUSTOM_WIDGET_IDS, defaultCustomLayout, customLayout, arrangeCustomLayout, overlaps, minRows, maxRows, setCustomVisibility, resetCustomLayout, setCustomLayout, validateCustomEditor, contrastRatio } from '../src/state/customLayout.js'

function memory(data) {
  return { raw: JSON.stringify(data), writes: 0, fail: false, getItem() { return this.raw }, setItem(key, raw) { if (this.fail) throw new DOMException('quota', 'QuotaExceededError'); this.raw = raw; this.writes++ } }
}
function noCollisions(layout) {
  const visible = Object.values(layout.widgets).filter((item) => item.visible)
  for (let i = 0; i < visible.length; i++) for (const other of visible.slice(i + 1)) assert.equal(overlaps(visible[i], other), false)
  validateCustomEditor(layout)
}

test('기본 배치는 8개 위젯을 서로 겹치지 않게 제공하고 읽기만으로 저장하지 않는다', () => {
  const data = createDefaultData(), storage = memory(data), raw = storage.raw
  const loaded = loadData(storage)
  const layout = customLayout(loaded.data, data.activeSpaceId)
  assert.deepEqual(Object.keys(layout.widgets), CUSTOM_WIDGET_IDS)
  noCollisions(layout)
  layout.widgets.clock.style.color = '#abcdef'
  assert.equal(customLayout(data, data.activeSpaceId).widgets.clock.style.color, '#1c1c1a')
  assert.equal(storage.raw, raw)
  assert.equal(storage.writes, 0)
})

test('이동 우선순위·충돌 연쇄·경계·최소 최대 크기와 입력 불변성', () => {
  const initial = defaultCustomLayout(), before = structuredClone(initial)
  const next = arrangeCustomLayout(initial, 'clock', { x: 6, y: 0 })
  assert.equal(next.widgets.clock.x, 6)
  assert.equal(next.widgets.quote.y, 5)
  noCollisions(next)
  assert.deepEqual(initial, before)
  assert.deepEqual(arrangeCustomLayout(initial, 'clock', { x: 6, y: 0 }), next)
  for (const id of CUSTOM_WIDGET_IDS) {
    const large = arrangeCustomLayout(next, id, { x: 90, w: 99, h: 999 })
    assert.equal(large.widgets[id].x, 0)
    assert.equal(large.widgets[id].w, 12)
    assert.equal(large.widgets[id].h, maxRows(id))
    noCollisions(large)
    const small = arrangeCustomLayout(initial, id, { x: -10, y: -9, w: -4, h: 0 })
    assert.deepEqual([small.widgets[id].x, small.widgets[id].y, small.widgets[id].w, small.widgets[id].h], [0, 0, 4, minRows(id)])
    noCollisions(small)
  }
})

test('숨김 후 재표시는 기존 카드·스타일을 유지하며 첫 빈 칸에 배치한다', () => {
  const initial = defaultCustomLayout()
  initial.widgets.clock.style.color = '#123456'
  const hidden = setCustomVisibility(initial, 'clock', false)
  const changed = arrangeCustomLayout(hidden, 'quote', { x: 0, y: 0 })
  const restored = setCustomVisibility(changed, 'clock', true)
  assert.deepEqual(restored.widgets.quote, changed.widgets.quote)
  assert.equal(restored.widgets.clock.style.color, '#123456')
  noCollisions(restored)
  let empty = initial
  for (const id of CUSTOM_WIDGET_IDS) empty = setCustomVisibility(empty, id, false)
  validateCustomEditor(empty)
  assert.equal(Object.values(empty.widgets).some((item) => item.visible), false)
})

test('배치 복원과 스타일 초기화는 서로의 설정을 보존한다', () => {
  let settings = arrangeCustomLayout(defaultCustomLayout(), 'clock', { x: 2, y: 20, w: 4 })
  settings = setCustomVisibility(settings, 'quote', false)
  settings.background = '#112233'
  settings.widgets.clock.style.color = '#ffffff'
  const reset = resetCustomLayout(settings)
  assert.equal(reset.widgets.clock.x, 0)
  assert.equal(reset.widgets.quote.visible, true)
  assert.equal(reset.background, '#112233')
  assert.equal(reset.widgets.clock.style.color, '#ffffff')
  const styleReset = resetCustomLayout(settings, true)
  assert.equal(styleReset.widgets.clock.x, 2)
  assert.equal(styleReset.widgets.quote.visible, false)
  assert.equal(styleReset.widgets.clock.style.color, '#1c1c1a')
})

test('공간별 커스텀·제공 테마 설정을 저장·복원하고 삭제 대상을 한정한다', () => {
  let data = createDefaultData()
  const a = data.activeSpaceId
  data = createSpace(data, 'B')
  const b = data.activeSpaceId
  data = setWidgetSize(data, { spaceId: a, themeId: 'basic', widgetId: 'clock', size: 'l' })
  const basic = structuredClone(data.layout.basic)
  const settings = arrangeCustomLayout(defaultCustomLayout(), 'clock', { x: 1, y: 40, w: 5 })
  data = setCustomLayout(data, a, settings)
  data = setCustomLayout(data, b, setCustomVisibility(defaultCustomLayout(), 'memos', false))
  data = setSpaceTheme(data, a, 'custom')
  const storage = memory(data)
  for (const theme of ['basic', 'emotional', 'custom']) {
    data = setSpaceTheme(data, a, theme)
    assert.equal(saveData(data, storage).error, null)
    data = loadData(storage).data
    assert.deepEqual(customLayout(data, a), settings)
    assert.deepEqual(data.layout.basic, basic)
    assert.equal(customLayout(data, b).widgets.memos.visible, false)
  }
  const remaining = deleteSpace(data, a)
  assert.equal(remaining.layout.custom.spaces[a], undefined)
  assert.deepEqual(remaining.layout.custom.spaces[b], data.layout.custom.spaces[b])
  assert.throws(() => setCustomLayout(remaining, a, settings), /공간/)
})

test('저장 실패·재시도에서도 최신 메모·타이머와 설정을 함께 보존한다', () => {
  let data = createDefaultData()
  const id = data.activeSpaceId, added = addMemo(data, id)
  data = added.data
  const editor = arrangeCustomLayout(defaultCustomLayout(), 'memos', { y: 50 })
  const storage = memory(data), raw = storage.raw
  data = updateMemoContent(data, id, added.memo.id, '편집 중 저장된 최신 메모\n둘째 줄')
  data = changeProductivity(data, { type: 'focus/start', spaceId: id, now: 1000 })
  const session = structuredClone(data.focus)
  data = setCustomLayout(data, id, editor)
  storage.fail = true
  assert.ok(saveData(data, storage).error)
  assert.equal(storage.raw, raw)
  storage.fail = false
  assert.equal(saveData(data, storage).error, null)
  const loaded = loadData(storage).data
  assert.equal(loaded.spaces[0].memos[0].content, '편집 중 저장된 최신 메모\n둘째 줄')
  assert.deepEqual(loaded.focus, session)
  assert.deepEqual(customLayout(loaded, id), editor)
})

test('손상된 커스텀 설정·겹침·지원하지 않는 버전은 원본 보호를 유지한다', () => {
  for (const corrupt of [
    (s) => { s.version = 9 }, (s) => { s.background = 'url(https://example.com)' },
    (s) => { s.widgets.clock.w = 13 }, (s) => { s.widgets.clock.h = 0 },
    (s) => { s.widgets.clock.style.radius = 99 }, (s) => { delete s.widgets.clock },
    (s) => { s.widgets.quote.x = 0 }, (s) => { s.widgets.clock.visible = 'false' },
  ]) {
    const data = createDefaultData(), id = data.activeSpaceId
    const next = setCustomLayout(data, id, defaultCustomLayout())
    corrupt(next.layout.custom.spaces[id].editor)
    const storage = memory(next), raw = storage.raw
    assert.ok(loadData(storage).error)
    assert.equal(loadData(storage).data, null)
    assert.equal(storage.raw, raw)
    assert.equal(storage.writes, 0)
  }
})

test('글자 대비는 WCAG sRGB 계산을 사용한다', () => {
  assert.equal(contrastRatio('#ffffff', '#ffffff'), 1)
  assert.equal(contrastRatio('#000000', '#ffffff'), 21)
  assert.ok(contrastRatio('#1c1c1a', '#ffffff') >= 4.5)
})
