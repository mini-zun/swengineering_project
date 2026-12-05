import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'
import { createDefaultData, createSpace } from '../src/state/spaces.js'
import { setSpaceTheme } from '../src/state/themes.js'
import { addMemo, updateMemoContent } from '../src/state/memos.js'
import { STORAGE_KEY } from '../src/storage/storage.js'
import { CUSTOM_WIDGET_IDS, defaultCustomLayout } from '../src/state/customLayout.js'

test('사용자 꾸미기 실제 App 편집·저장 통합 (모의 DOM)', async (t) => {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://custom.integration.test/', pretendToBeVisual: true })
  const { window } = dom, doc = window.document
  const globals = { window, document: doc, navigator: window.navigator, HTMLElement: window.HTMLElement,
    MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window),
    ResizeObserver: class { observe() {} disconnect() {} }, CSS: { escape: (value) => value }, IS_REACT_ACT_ENVIRONMENT: true }
  const previous = new Map(Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  window.HTMLElement.prototype.scrollIntoView = function () {}
  window.HTMLElement.prototype.setPointerCapture = function () {}
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  window.HTMLDialogElement.prototype.close = function () { this.open = false }
  const { createElement, act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
  const { default: App } = await server.ssrLoadModule('/src/App.jsx')
  let root, storage, a, b
  const q = (selector) => { const node = doc.querySelector(selector); assert.ok(node, selector); return node }
  const button = (text, scope = doc) => { const node = [...scope.querySelectorAll('button')].find((node) => node.textContent.trim() === text); assert.ok(node, text); return node }
  const click = async (node) => act(async () => { node.click() })
  const input = async (node, value) => act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value').set.call(node, value)
    node.dispatchEvent(new window.Event('input', { bubbles: true }))
    node.dispatchEvent(new window.Event('change', { bubbles: true }))
  })
  const key = async (node, value) => act(async () => { node.dispatchEvent(new window.KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true })) })
  const tick = () => act(async () => { window.dispatchEvent(new window.Event('pagehide')) })
  async function unmount() { if (root) { await tick(); await act(async () => root.unmount()); root = null } }
  async function mount(existing) {
    await unmount()
    if (!existing) {
      let data = createDefaultData(); a = data.activeSpaceId
      data = createSpace(data, '공간 B'); b = data.activeSpaceId
      const added = addMemo(data, a)
      data = updateMemoContent(added.data, a, added.memo.id, '기존 메모\n둘째 줄')
      data = setSpaceTheme({ ...data, activeSpaceId: a }, a, 'custom')
      storage = { raw: JSON.stringify(data), fail: false, writes: 0,
        getItem(key) { assert.equal(key, STORAGE_KEY); return this.raw },
        setItem(key, raw) { assert.equal(key, STORAGE_KEY); if (this.fail) throw new DOMException('quota', 'QuotaExceededError'); this.raw = raw; this.writes++ },
        snapshot() { return JSON.parse(this.raw) } }
    } else storage = existing
    Object.defineProperty(window, 'localStorage', { configurable: true, value: storage })
    window.confirm = () => true
    root = createRoot(q('#root'))
    await act(async () => root.render(createElement(App)))
  }
  const edit = async () => click(q('.custom-edit-button'))
  const move = () => q('[data-widget-id="clock"] .custom-move')
  const layout = () => storage.snapshot().layout?.custom?.spaces?.[a]?.editor
  try {
    await t.test('편집 진입·이동·취소·숨김에도 위젯 노드와 미제출 입력을 보존한다', async () => {
      await mount()
      const todo = q('.sc-todo-input input'), memo = q('.memo-text')
      await input(todo, '한글 작성 중')
      await input(memo, '저장 대기 메모\n내용')
      await edit()
      assert.equal(q('.sc-todo-input input'), todo)
      assert.equal(q('.memo-text'), memo)
      assert.ok(q('[data-widget-id="todos"] .custom-widget-content').hasAttribute('inert'))
      await key(move(), 'ArrowRight')
      assert.equal(layout(), undefined)
      await click(q('.custom-visibility input'))
      assert.equal(q('[data-widget-id="clock"]').hidden, true)
      await click(button('취소', q('.custom-editor')))
      assert.equal(q('[data-widget-id="clock"]').hidden, false)
      assert.equal(todo.value, '한글 작성 중')
      assert.equal(q('.memo-text'), memo)
      await tick()
      assert.equal(storage.snapshot().spaces[0].memos[0].content, '저장 대기 메모\n내용')
      assert.equal(layout(), undefined)
    })
    await t.test('키보드 조작 Escape·스타일 미리보기·적용과 재마운트 복원', async () => {
      await mount(); await edit()
      await key(move(), 'ArrowRight')
      assert.equal(q('[data-widget-id="clock"]').style.gridColumn, '2 / span 6')
      await key(move(), 'Escape')
      assert.equal(q('[data-widget-id="clock"]').style.gridColumn, '1 / span 6')
      await key(move(), 'ArrowRight')
      await key(q('[data-widget-id="clock"] .custom-resize'), 'ArrowDown')
      await input(q('.custom-style-fields input[type="color"]'), '#223344')
      const colorInputs = doc.querySelectorAll('.custom-style-fields input[type="color"]')
      await input(colorInputs[2], '#ffffff')
      assert.match(q('.custom-contrast').textContent, /대비/)
      await click(button('적용', q('.custom-editor')))
      assert.equal(layout().widgets.clock.x, 1)
      assert.equal(layout().widgets.clock.h, 6)
      assert.equal(layout().background, '#223344')
      assert.equal(layout().widgets.clock.style.color, '#ffffff')
      await mount(storage)
      assert.equal(q('[data-widget-id="clock"]').style.gridColumn, '2 / span 6')
      assert.equal(q('.custom-layout').style.background, 'rgb(34, 51, 68)')
    })
    await t.test('드래그 이동·확정·취소는 격자를 사용하고 조작 전 상태로 복귀한다', async () => {
      await mount(); await edit()
      q('.custom-grid').getBoundingClientRect = () => ({ width: 1184 })
      const pointer = async (node, type, x, y) => act(async () => {
        const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 })
        Object.defineProperty(event, 'pointerId', { value: 1 }); node.dispatchEvent(event)
      })
      await pointer(move(), 'pointerdown', 100, 100)
      await pointer(move(), 'pointermove', 300, 196)
      assert.equal(q('[data-widget-id="clock"]').style.gridColumn, '3 / span 6')
      assert.equal(q('[data-widget-id="clock"]').style.gridRow, '3 / span 5')
      await pointer(move(), 'pointercancel', 300, 196)
      assert.equal(q('[data-widget-id="clock"]').style.gridColumn, '1 / span 6')
      await pointer(move(), 'pointerdown', 100, 100)
      await pointer(move(), 'pointermove', 200, 148)
      await pointer(move(), 'pointerup', 200, 148)
      await click(button('적용', q('.custom-editor')))
      assert.deepEqual([layout().widgets.clock.x, layout().widgets.clock.y], [1, 1])
    })
    await t.test('미적용 편집 전환 취소와 페이지 이탈 경고·확인 후 공간별 분리', async () => {
      await mount(); await edit(); await key(move(), 'ArrowRight')
      const unload = new window.Event('beforeunload', { cancelable: true })
      window.dispatchEvent(unload); assert.equal(unload.defaultPrevented, true)
      window.confirm = () => false
      await click([...doc.querySelectorAll('.space-tab')].find((node) => node.textContent === '공간 B'))
      assert.ok(doc.querySelector('.custom-editor'))
      assert.equal(storage.snapshot().activeSpaceId, a)
      await click(q('[data-theme-button]'))
      await click(doc.querySelectorAll('.theme-option')[0])
      assert.equal(storage.snapshot().spaceThemes[a], 'custom')
      await click(button('닫기', q('.theme-dialog')))
      window.confirm = () => true
      await click([...doc.querySelectorAll('.space-tab')].find((node) => node.textContent === '공간 B'))
      assert.equal(storage.snapshot().activeSpaceId, b)
      await click([...doc.querySelectorAll('.space-tab')].find((node) => node.textContent === '기본 공간'))
      assert.equal(doc.querySelector('.custom-editor'), null)
      assert.equal(q('[data-widget-id="clock"]').style.gridColumn, '1 / span 6')
      const cleanUnload = new window.Event('beforeunload', { cancelable: true })
      window.dispatchEvent(cleanUnload); assert.equal(cleanUnload.defaultPrevented, false)
    })
    await t.test('모두 숨김·재표시와 배치·스타일 초기화 취소/확정', async () => {
      await mount(); await edit()
      for (const checkbox of doc.querySelectorAll('.custom-visibility input')) await click(checkbox)
      await click(button('적용', q('.custom-editor')))
      assert.equal(doc.querySelectorAll('.custom-widget:not([hidden])').length, 0)
      assert.ok(q('.custom-empty'))
      await edit()
      await click(q('.custom-visibility input'))
      window.confirm = () => false
      await click(button('기본 배치로 복원'))
      assert.equal(doc.querySelectorAll('.custom-widget:not([hidden])').length, 1)
      window.confirm = () => true
      await click(button('기본 배치로 복원'))
      await input(q('.custom-style-fields input[type="color"]'), '#112233')
      await click(button('스타일 초기화'))
      await click(button('적용', q('.custom-editor')))
      assert.deepEqual(layout(), defaultCustomLayout())
      assert.equal(storage.snapshot().spaces[0].memos[0].content, '기존 메모\n둘째 줄')
    })
    await t.test('적용 실패 뒤 최신 메모·진행 타이머·배치를 재시도하고 제공 테마 왕복 복원', async () => {
      await mount()
      await click([...doc.querySelectorAll('button')].find((node) => node.textContent.trim() === '집중 시작'))
      const timerId = storage.snapshot().focus.activeSession.id
      await input(q('.memo-text'), '편집 중 최신 메모')
      await edit(); await key(move(), 'ArrowRight'); await tick()
      storage.fail = true
      await click(button('적용', q('.custom-editor')))
      assert.equal(doc.querySelector('.custom-editor'), null)
      assert.equal(layout(), undefined)
      assert.match(q('.save-status').textContent, /저장하지 못했어요/)
      assert.equal(q('[data-widget-id="clock"]').style.gridColumn, '2 / span 6')
      storage.fail = false
      await click(button('저장 재시도', q('.save-status')))
      assert.equal(layout().widgets.clock.x, 1)
      assert.equal(storage.snapshot().focus.activeSession.id, timerId)
      assert.equal(storage.snapshot().spaces[0].memos[0].content, '편집 중 최신 메모')
      await click(q('[data-theme-button]')); await click(doc.querySelectorAll('.theme-option')[0])
      await click([...doc.querySelectorAll('.theme-option')].find((node) => node.textContent.includes('사용자 꾸미기')))
      await click(button('닫기', q('.theme-dialog')))
      assert.equal(q('[data-widget-id="clock"]').style.gridColumn, '2 / span 6')
      await mount(storage)
      assert.equal(doc.querySelectorAll('.custom-widget').length, CUSTOM_WIDGET_IDS.length)
      assert.equal(q('.memo-text').value, '편집 중 최신 메모')
    })
    await t.test('새 공간 생성에서 custom 선택이 저장되고 기존 공간 설정을 변경하지 않는다', async () => {
      await mount()
      await click(button('+ 새 공간'))
      await input(q('#space-name'), '새 커스텀')
      await input(q('#space-theme'), 'custom')
      await act(async () => q('.space-dialog form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })))
      const saved = storage.snapshot()
      assert.equal(saved.spaces.length, 3)
      assert.equal(saved.spaceThemes[saved.activeSpaceId], 'custom')
      assert.equal(saved.spaces[2].memos.length, 0)
      assert.equal(saved.spaces[0].memos[0].content, '기존 메모\n둘째 줄')
      assert.equal(doc.querySelectorAll('.custom-widget').length, 8)
    })
  } finally {
    await unmount(); await server.close(); dom.window.close()
    for (const [key, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key] }
  }
})
