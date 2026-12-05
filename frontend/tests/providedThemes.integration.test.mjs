import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'
import { createDefaultData, createSpace } from '../src/state/spaces.js'
import { addMemo, updateMemoContent, setMemoView, setMemoSize } from '../src/state/memos.js'
import { setSpaceTheme } from '../src/state/themes.js'
import { setWidgetSize, WIDGET_LABELS, widgetSize } from '../src/state/widgetSizes.js'
import { changeProductivity } from '../src/state/productivity.js'
import { addDday } from '../src/state/ddays.js'
import { THEME_CATALOG } from '../src/themes/catalog.js'
import { STORAGE_KEY } from '../src/storage/storage.js'
import { THEME_REGIONS, WIDGET_IDS, defaultArrangement } from '../src/state/themeEditing.js'

const themes = THEME_CATALOG.map(({ id }) => id)
assert.deepEqual(themes, ['basic', 'emotional', 'memo-board', 'sidebar-cork', 'retro-desktop', 'postit-board'])

// 브라우저/실제 사용자 저장소를 사용하지 않는다. 네이티브 모달·배치·픽셀 검증은 별도다.
function fixture(theme = 'basic') {
  let data = createDefaultData()
  const a = data.activeSpaceId
  data = createSpace(data, '검증 B')
  const b = data.activeSpaceId
  for (const [index, spaceId] of [a, b].entries()) {
    data = changeProductivity(data, { type: 'link/add', spaceId, name: `링크 ${index}`, url: 'https://example.com/', now: 1000 })
    data = changeProductivity(data, { type: 'todo/add', spaceId, content: `할 일 ${index}`, now: 1000 })
    const added = addMemo(data, spaceId)
    data = updateMemoContent(added.data, spaceId, added.memo.id, `메모 ${index}\n두 번째 줄`)
    for (const [themeIndex, themeId] of themes.entries()) {
      data = setWidgetSize(data, { spaceId, themeId, widgetId: 'todos', size: { width: 400 + themeIndex * 10 + index, height: 440 + index } })
      data = setMemoSize(data, spaceId, added.memo.id, index ? 'l' : 's', themeId)
      data = setMemoView(data, themeIndex % 2 ? 'board' : 'sheet', themeId)
    }
  }
  data = addDday(data, { title: '통합 검증', targetDate: '2026-12-31' })
  data = setSpaceTheme(setSpaceTheme(data, a, theme), b, 'postit-board')
  return { data: { ...data, activeSpaceId: a }, a, b }
}

function memoryStorage(data) {
  let raw = typeof data === 'string' ? data : JSON.stringify(data)
  return {
    fail: false, writes: 0,
    getItem(key) { assert.equal(key, STORAGE_KEY); return raw },
    setItem(key, value) {
      assert.equal(key, STORAGE_KEY)
      if (this.fail) throw new DOMException('Test quota', 'QuotaExceededError')
      this.writes++; raw = value
    },
    snapshot() { return JSON.parse(raw) },
    raw() { return raw },
  }
}

test('제공 테마 실제 App 통합 (모의 DOM)', async (t) => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://integration.test/', pretendToBeVisual: true })
  const { window } = dom
  const globals = {
    window, document: window.document, navigator: window.navigator,
    HTMLElement: window.HTMLElement, MutationObserver: window.MutationObserver,
    getComputedStyle: window.getComputedStyle.bind(window),
    ResizeObserver: class { observe() {} disconnect() {} },
    // 테스트가 생성한 UUID만 통과시킨다. JSDOM에는 브라우저의 CSS.escape가 없다.
    CSS: { escape(value) { assert.match(value, /^[a-zA-Z0-9_-]+$/); return value } },
    IS_REACT_ACT_ENVIRONMENT: true,
  }
  const previous = new Map(Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  window.HTMLElement.prototype.scrollIntoView = function () {}
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  window.HTMLDialogElement.prototype.close = function () { this.open = false }
  const { createElement, act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
  let root
  let storage
  const q = (selector) => {
    const node = window.document.querySelector(selector)
    assert.ok(node, `요소가 있어야 함: ${selector}`)
    return node
  }
  const click = async (node) => { assert.ok(node); await act(async () => { node.click() }) }
  const input = async (node, value) => {
    await act(async () => {
      const prototype = Object.getPrototypeOf(node)
      Object.getOwnPropertyDescriptor(prototype, 'value').set.call(node, value)
      node.dispatchEvent(new window.Event('input', { bubbles: true }))
      node.dispatchEvent(new window.Event('change', { bubbles: true }))
    })
    assert.equal(node.value, value)
  }
  const submit = async (node) => { await act(async () => { node.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })) }) }
  const button = (text, scope = window.document) => {
    const node = [...scope.querySelectorAll('button')].find((item) => item.textContent.trim() === text)
    assert.ok(node, `버튼이 있어야 함: ${text}`)
    return node
  }
  const selectSpace = async (name) => click([...window.document.querySelectorAll('.space-tab')].find((node) => node.textContent === name))
  async function unmount() {
    if (!root) return
    // 실제 이탈 시 App이 사용하는 저장 경로를 마친 뒤 타이머·구독을 해제한다.
    await act(async () => { window.dispatchEvent(new window.Event('pagehide')) })
    await act(async () => root.unmount())
    root = null
  }
  async function mount(data, existingStorage) {
    await unmount()
    storage = existingStorage ?? memoryStorage(data)
    Object.defineProperty(window, 'localStorage', { configurable: true, value: storage })
    window.confirm = () => true
    const { default: App } = await server.ssrLoadModule('/src/App.jsx')
    root = createRoot(q('#root'))
    await act(async () => root.render(createElement(App)))
  }
  async function choose(id) {
    if (!window.document.querySelector('.theme-dialog')) await click(q('[data-theme-button]'))
    const index = themes.indexOf(id)
    await click(window.document.querySelectorAll('.theme-option')[index])
  }
  async function closeTheme() { await click(q('.theme-dialog .dialog-actions button')) }
  async function edit() { await click(q('[data-edit-button]')) }
  async function applyEdit() { await click(button('적용', q('.theme-editor-panel'))) }
  try {
    await t.test('6개 테마는 일반 모드에서 크기를 잠그고 편집에서만 도구·내용 잠금을 제공한다', async () => {
      for (const theme of themes) {
        const { data } = fixture(theme)
        await mount(data)
        assert.equal(window.document.querySelectorAll('.widget-resize-handle, .widget-size-reset, .memo-size').length, 0)
        const memo = q('.memo-text'), todo = q('.sc-todo-input input')
        await input(todo, '제출 전 한글 입력')
        const writes = storage.writes
        await edit()
        assert.equal(window.document.querySelectorAll('.widget-resize-handle').length, 8)
        assert.equal(q('.memo-text'), memo)
        assert.equal(q('.sc-todo-input input'), todo)
        assert.equal(todo.value, '제출 전 한글 입력')
        assert.equal(window.document.querySelectorAll('.widget-content[inert]').length, 8)
        await click(button('취소', q('.theme-editor-panel')))
        assert.equal(window.document.querySelector('.widget-resize-handle'), null)
        assert.equal(q('.memo-text'), memo)
        assert.equal(todo.value, '제출 전 한글 입력')
        assert.equal(storage.writes, writes)
      }
    })

    await t.test('편집 세션을 취소한 뒤 도착한 크기 이벤트·외부 드롭은 새 편집을 오염시키지 않는다', async () => {
      const { data, a } = fixture()
      await mount(data); await edit()
      const node = q('[data-widget="clock"]'), handle = node.querySelector('.widget-resize-handle')
      Object.defineProperty(node.parentElement, 'clientWidth', { configurable: true, value: 1000 })
      node.parentElement.style.padding = '0px'
      node.getBoundingClientRect = () => ({ width: 400, height: 200 })
      handle.setPointerCapture = () => {}; handle.hasPointerCapture = () => false
      const pointer = async (type, x) => act(async () => {
        const event = new window.MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: 0 })
        Object.defineProperties(event, { pointerId: { value: 1 }, isPrimary: { value: true } })
        handle.dispatchEvent(event)
      })
      await pointer('pointerdown', 0); await pointer('pointermove', 30)
      assert.equal(node.dataset.resizing, 'true')
      await click(button('취소', q('.theme-editor-panel')))
      await edit()
      assert.equal(node.dataset.resizing, 'false')
      node.querySelector('.widget-resize-handle').hasPointerCapture = () => false
      await act(async () => node.querySelector('.widget-resize-handle').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })))
      await act(async () => {
        const event = new window.MouseEvent('drop', { bubbles: true, cancelable: true })
        Object.defineProperty(event, 'dataTransfer', { value: { getData: () => 'unknown-widget' } })
        q('[data-widget-region="support"]').dispatchEvent(event)
      })
      await applyEdit()
      assert.equal(widgetSize(storage.snapshot(), a, 'clock', 'basic').width, 410)
      assert.deepEqual(storage.snapshot().layout.basic.spaces[a].arrangement, defaultArrangement('basic'))
    })

    await t.test('영역 이동·순서·숨김·재표시는 6개 테마의 DOM과 입력을 유지하고 적용 후 복원한다', async () => {
      for (const theme of themes) {
        const { data, a } = fixture(theme)
        await mount(data)
        const memo = q('.memo-text'), todo = q('.sc-todo-input input')
        await input(todo, '초안 보존')
        await input(memo, '이동 직전 메모\n둘째 줄')
        const target = THEME_REGIONS[theme][0][0]
        await edit()
        for (const id of WIDGET_IDS) {
          const node = q(`[data-widget="${id}"]`)
          await input(q('select[aria-label="편집할 위젯"]'), id)
          await input(q('select[aria-label="배치 영역"]'), target)
          assert.equal(q(`[data-widget="${id}"]`), node)
          assert.equal(node.closest('[data-widget-region]').dataset.widgetRegion, target)
        }
        await input(q('select[aria-label="편집할 위젯"]'), 'memos')
        const checkbox = [...q('.theme-editor-visibility').querySelectorAll('input')][WIDGET_IDS.indexOf('memos')]
        await click(checkbox)
        assert.equal(q('[data-widget="memos"]').hidden, true)
        await click(checkbox)
        assert.equal(q('.memo-text'), memo)
        assert.equal(memo.value, '이동 직전 메모\n둘째 줄')
        assert.equal(q('.sc-todo-input input'), todo)
        assert.equal(todo.value, '초안 보존')
        await act(async () => window.dispatchEvent(new window.Event('pagehide')))
        await applyEdit()
        const saved = storage.snapshot()
        assert.equal(saved.spaces[0].memos[0].content, '이동 직전 메모\n둘째 줄')
        assert.equal(saved.layout[theme].spaces[a].arrangement.regions[target].length, 8)
        assert.deepEqual(saved.spaces[1], data.spaces[1])
        await mount(null, storage)
        assert.equal(q('.memo-text').value, '이동 직전 메모\n둘째 줄')
        assert.equal(q('[data-widget="memos"]').closest('[data-widget-region]').dataset.widgetRegion, target)
      }
    })

    await t.test('화면 편집 취소·미적용 전환 경고·페이지 이탈 경고는 배치를 저장하지 않는다', async () => {
      const { data, a } = fixture('emotional')
      await mount(data); await edit()
      await input(q('select[aria-label="배치 영역"]'), 'right')
      const event = new window.Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event); assert.equal(event.defaultPrevented, true)
      window.confirm = () => false
      await selectSpace('검증 B')
      assert.equal(storage.snapshot().activeSpaceId, a)
      assert.ok(q('.theme-editor-panel'))
      await choose('basic')
      assert.equal(window.document.documentElement.dataset.theme, 'emotional')
      await closeTheme()
      await click(button('취소', q('.theme-editor-panel')))
      assert.equal(q('[data-widget="clock"]').closest('[data-widget-region]').dataset.widgetRegion, 'hero')
      assert.deepEqual(storage.snapshot(), data)
      await edit(); await input(q('select[aria-label="배치 영역"]'), 'right')
      window.confirm = () => true
      await selectSpace('검증 B'); await selectSpace('기본 공간')
      assert.equal(window.document.querySelector('.theme-editor-panel'), null)
      assert.equal(q('[data-widget="clock"]').closest('[data-widget-region]').dataset.widgetRegion, 'hero')
      const clean = new window.Event('beforeunload', { cancelable: true })
      window.dispatchEvent(clean); assert.equal(clean.defaultPrevented, false)
    })

    await t.test('편집 적용 실패 뒤 재시도는 최신 메모·집중·메모 크기·스타일을 함께 저장한다', async () => {
      for (const theme of themes) {
        const { data, a } = fixture(theme)
        await mount(data)
        await click([...window.document.querySelectorAll('button')].find((node) => /집중 시작/.test(node.textContent)))
        const sessionId = storage.snapshot().focus.activeSession.id
        await input(q('.memo-text'), '최신 메모 초안')
        await edit()
        await input(q('select[aria-label="편집할 위젯"]'), 'memos')
        await input(q('.theme-editor-panel .size-select select'), 'l')
        await click(q('input[aria-label="위젯 배경색 직접 지정"]'))
        await input(q('input[aria-label="위젯 배경색"]'), '#112233')
        await click(q('input[aria-label="본문 글자색 직접 지정"]'))
        await act(async () => window.dispatchEvent(new window.Event('pagehide')))
        storage.fail = true
        await applyEdit()
        assert.equal(window.document.querySelector('.theme-editor-panel'), null)
        assert.match(q('.save-status').textContent, /저장하지 못했어요/)
        assert.equal(q('.memo-card').dataset.size, 'l')
        storage.fail = false
        await click(q('.save-status button'))
        const saved = storage.snapshot()
        assert.equal(saved.focus.activeSession.id, sessionId)
        assert.equal(saved.spaces[0].memos[0].content, '최신 메모 초안')
        assert.equal(saved.layout[theme].memo.sizes[data.spaces[0].memos[0].id], 'l')
        assert.deepEqual(saved.layout[theme].spaces[a].arrangement.styles.memos, { background: '#112233', color: '#ffffff' })
      }
    })

    await t.test('영역 드롭·전체 숨김·복원과 초기화 취소/확정은 콘텐츠를 보존한다', async () => {
      const { data, a } = fixture()
      await mount(data); await edit()
      const region = q('[data-widget-region="support"]')
      await act(async () => {
        const event = new window.MouseEvent('drop', { bubbles: true, cancelable: true, clientY: 100 })
        Object.defineProperty(event, 'dataTransfer', { value: { getData: () => 'clock' } })
        region.dispatchEvent(event)
      })
      assert.equal(q('[data-widget="clock"]').closest('[data-widget-region]').dataset.widgetRegion, 'support')
      for (const checkbox of q('.theme-editor-visibility').querySelectorAll('input')) await click(checkbox)
      await applyEdit()
      assert.equal(window.document.querySelectorAll('[data-widget]:not([hidden])').length, 0)
      await edit()
      window.confirm = () => false; await click(button('배치 복원'))
      assert.equal(window.document.querySelectorAll('[data-widget]:not([hidden])').length, 0)
      window.confirm = () => true; await click(button('배치 복원'))
      assert.equal(window.document.querySelectorAll('[data-widget]:not([hidden])').length, 8)
      await click(q('input[aria-label="위젯 배경색 직접 지정"]'))
      await input(q('input[aria-label="위젯 배경색"]'), '#aabbcc')
      await click(button('스타일 초기화'))
      await click(button('크기 복원'))
      await applyEdit()
      const saved = storage.snapshot()
      assert.deepEqual(saved.layout.basic.spaces[a].arrangement, defaultArrangement('basic'))
      assert.deepEqual(saved.spaces, data.spaces)
      assert.equal(saved.layout.basic.spaces[a].widgets.todos, 'm')
    })

    await t.test('모든 테마에서 선택 메모·개별 크기를 재접속 복원하고 삭제 후 남은 메모를 선택한다', async () => {
      for (const theme of themes) {
        let { data, a } = fixture(theme)
        const added = addMemo(data, a)
        const secondId = added.memo.id
        data = updateMemoContent(added.data, a, secondId, '선택 복원 확인')
        data = setMemoSize(data, a, secondId, 'l', theme)
        data = setMemoView(data, 'sheet', theme)
        await mount(data)
        await click([...q('.memo-picker').querySelectorAll('button')].at(1))
        assert.equal(storage.snapshot().spaces[0].selectedMemoId, secondId)
        await mount(null, storage)
        assert.equal(q('.memo-text').id, `memo-${secondId}`, theme)
        assert.equal(q('.memo-card').dataset.size, 'l', theme)
        await click(q('.memo-delete'))
        await click(button('삭제', q('dialog')))
        assert.equal(q('.memo-text').id, `memo-${data.spaces[0].memos[0].id}`, theme)
        assert.deepEqual(storage.snapshot().spaces[1], data.spaces[1])
        await mount(null, storage)
        assert.equal(storage.snapshot().spaces[0].memos.length, 1)
        assert.equal(q('.memo-text').value, data.spaces[0].memos[0].content)
      }
    })

    await t.test('손상된 선택 메모 정보는 첫 메모로 대체하고 읽기만으로 원본을 쓰지 않는다', async () => {
      const { data } = fixture('sidebar-cork')
      data.spaces[0].selectedMemoId = data.spaces[1].memos[0].id
      await mount(data)
      assert.equal(q('.memo-text').id, `memo-${data.spaces[0].memos[0].id}`)
      assert.deepEqual(storage.snapshot(), data)
      assert.equal(storage.writes, 0)
      await input(q('.memo-text'), '선택 정보 복구 후 편집')
      await act(async () => window.dispatchEvent(new window.Event('pagehide')))
      const expected = structuredClone(data)
      delete expected.spaces[0].selectedMemoId
      assert.deepEqual(storage.snapshot().spaces[1], expected.spaces[1])
      assert.equal(storage.snapshot().spaces[0].selectedMemoId, undefined)
      assert.equal(storage.snapshot().spaces[0].memos[0].content, '선택 정보 복구 후 편집')
    })

    await t.test('선택 메모 저장 실패는 선택과 초안을 유지하고 전체 재시도 뒤 재접속에서도 복원한다', async () => {
      let { data, a } = fixture('sidebar-cork')
      const added = addMemo(data, a)
      data = setMemoView(added.data, 'sheet', 'sidebar-cork')
      await mount(data)
      const firstId = data.spaces[0].memos[0].id
      await input(q('.memo-text'), '선택 직전 미저장 초안')
      storage.fail = true
      await click([...q('.memo-picker').querySelectorAll('button')].at(1))
      assert.equal(q('.memo-text').id, `memo-${added.memo.id}`)
      assert.ok(q('.memo-error').textContent.length > 0)
      assert.deepEqual(storage.snapshot(), data)
      await act(async () => window.dispatchEvent(new window.Event('pagehide')))
      storage.fail = false
      await click(q('.save-status button'))
      assert.equal(storage.snapshot().spaces[0].selectedMemoId, added.memo.id)
      assert.equal(storage.snapshot().spaces[0].memos.find((memo) => memo.id === firstId).content, '선택 직전 미저장 초안')
      await mount(null, storage)
      assert.equal(q('.memo-text').id, `memo-${added.memo.id}`)
      assert.equal(q('.memo-text').value, '')
    })

    await t.test('코르크의 여러 메모는 보기·영역 크기·테마·공간 전환 후에도 개별 설정과 독립 입력을 보존한다', async () => {
      let { data, a } = fixture('sidebar-cork')
      const firstId = data.spaces[0].memos[0].id
      const added = addMemo(data, a)
      const secondId = added.memo.id
      data = updateMemoContent(added.data, a, secondId, '두 번째 메모')
      data = setMemoSize(data, a, secondId, 'l', 'sidebar-cork')
      data = setMemoView(data, 'sheet', 'sidebar-cork')
      data = setWidgetSize(data, { spaceId: a, themeId: 'sidebar-cork', widgetId: 'memos', size: { width: 700, height: 650 } })
      await mount(data)
      const readCard = (id) => q(`#memo-${id}`).closest('.memo-card')
      await input(q(`#memo-${firstId}`), '한글\n'.repeat(1250))
      await click(button('모아 보기', q('.memo-views')))
      assert.equal(q('.memo-widget').dataset.view, 'board')
      assert.equal(q(`#memo-${firstId}`).value.length, 3750)
      assert.equal(readCard(firstId).dataset.size, 's')
      assert.equal(readCard(secondId).dataset.size, 'l')
      await edit()
      await input(q('select[aria-label="편집할 위젯"]'), 'memos')
      await input([...q('.theme-editor-panel').querySelectorAll('.size-select select')].at(1), 'm')
      await applyEdit()
      await click(readCard(secondId).querySelector('input[value="pink"]'))
      await input(q(`#memo-${secondId}`), '')
      await click(button('한 장', q('.memo-views')))
      await click([...q('.memo-picker').querySelectorAll('button')].at(1))
      assert.equal(q('.memo-text').id, `memo-${secondId}`)
      assert.equal(q('.memo-text').value, '')
      // 모의 DOM 치수로 이벤트→저장만 검사한다. 실제 입력 높이·줄바꿈 배치는 브라우저 검증 대상이다.
      const widget = q('[data-widget="memos"]')
      await edit()
      Object.defineProperty(widget.parentElement, 'clientWidth', { configurable: true, value: 1000 })
      widget.parentElement.style.padding = '0px'
      widget.getBoundingClientRect = () => ({ width: 700, height: 650 })
      await act(async () => widget.querySelector('.widget-resize-handle').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true, cancelable: true })))
      await applyEdit()
      assert.equal(widgetSize(storage.snapshot(), a, 'memos', 'sidebar-cork').height, 700)
      assert.equal(q('.memo-text').id, `memo-${secondId}`)
      await selectSpace('검증 B')
      await selectSpace('기본 공간')
      assert.equal(q('.memo-text').id, `memo-${secondId}`)
      await choose('basic')
      await closeTheme()
      await choose('sidebar-cork')
      await closeTheme()
      assert.equal(q('.memo-text').id, `memo-${secondId}`)
      assert.equal(q('.memo-card').dataset.color, 'pink')
      await click(button('모아 보기', q('.memo-views')))
      const saved = storage.snapshot()
      assert.equal(saved.spaces[0].memos[0].content, '한글\n'.repeat(1250))
      assert.equal(saved.spaces[0].memos[1].content, '')
      assert.equal(saved.spaces[0].memos[1].id, secondId)
      assert.equal(readCard(firstId).dataset.size, 's')
      assert.equal(readCard(secondId).dataset.size, 'm')
      for (const id of themes.filter((id) => id !== 'sidebar-cork')) assert.deepEqual(saved.layout[id], data.layout[id])
      await mount(null, storage)
      assert.equal(q('.memo-widget').dataset.view, 'board')
      assert.equal(readCard(secondId).dataset.color, 'pink')
      assert.equal(q('[data-widget="memos"]').style.getPropertyValue('--widget-height'), '700px')
      await click(button('한 장', q('.memo-views')))
      assert.equal(q('.memo-text').id, `memo-${secondId}`, '재접속해도 두 번째 메모 선택을 복원한다')
      await click(button('모아 보기', q('.memo-views')))
      await click(button('삭제', readCard(secondId)))
      assert.equal(window.document.querySelector(`#memo-${secondId}`), null)
      assert.equal(q(`#memo-${firstId}`).value, '한글\n'.repeat(1250))
      assert.equal(storage.snapshot().spaces[1].memos[0].content, data.spaces[1].memos[0].content)
      assert.equal(storage.snapshot().spaces[0].selectedMemoId, firstId)
    })

    await t.test('코르크 메모의 5,000자 초안은 보기 전환·저장 실패·재시도에도 원래 ID와 크기를 유지한다', async () => {
      let { data, a } = fixture('sidebar-cork')
      const memoId = data.spaces[0].memos[0].id
      data = setMemoView(data, 'sheet', 'sidebar-cork')
      await mount(data)
      const content = '가\n'.repeat(2500)
      await input(q('.memo-text'), content)
      storage.fail = true
      await click(button('모아 보기', q('.memo-views')))
      await act(async () => window.dispatchEvent(new window.Event('pagehide')))
      assert.equal(q('.memo-text').value, content)
      assert.equal(q('.memo-status').dataset.state, 'failed')
      assert.deepEqual(storage.snapshot(), data)
      await click(button('한 장', q('.memo-views')))
      assert.equal(q('.memo-text').id, `memo-${memoId}`)
      storage.fail = false
      await click(button('다시 저장', q('.memo-status')))
      assert.equal(q('.memo-status').dataset.state, 'saved')
      assert.equal(storage.snapshot().spaces[0].memos[0].content, content)
      assert.equal(storage.snapshot().spaces[0].memos.length, 1)
      assert.equal(storage.snapshot().layout['sidebar-cork'].memo.sizes[memoId], 's')
      await mount(null, storage)
      assert.equal(q('.memo-text').value, content)
      assert.equal(q('.memo-text').id, `memo-${memoId}`)
    })

    await t.test('미니멀 페이퍼만 제목 옆 추가 버튼으로 통합하고 다른 테마의 추가 타일을 유지한다', async () => {
      for (const theme of themes) {
        const { data } = fixture(theme)
        data.spaces[0].links = []
        await mount(data)
        const links = q('.sc-links')
        assert.equal(links.querySelectorAll('.sc-section-heading button').length, 1)
        assert.equal(links.querySelectorAll('.sc-link-add').length, theme === 'basic' ? 0 : 1)
        assert.equal(links.querySelectorAll('.sc-links-empty').length, theme === 'basic' ? 1 : 0)
        assert.equal(window.document.querySelectorAll('.minimal-paper-layout').length, theme === 'basic' ? 1 : 0)
        await click(button('바로가기 추가', links))
        await input(q('.sc-dialog input:not([inputmode])'), '학교 한글😀')
        await input(q('.sc-dialog input[inputmode="url"]'), 'example.com')
        await submit(q('.sc-dialog form'))
        assert.equal(window.document.querySelector('.sc-dialog'), null)
        assert.equal(q('.sc-site-info strong').textContent, '학교 한글😀')
        assert.equal(storage.snapshot().spaces[0].links[0].url, 'https://example.com/')
        assert.equal(q('.sc-links').querySelectorAll('.sc-link-add').length, theme === 'basic' ? 0 : 1)
        assert.equal(window.document.querySelector('.sc-links-empty'), null)
        await mount(null, storage)
        assert.equal(q('.sc-site-info strong').textContent, '학교 한글😀')
      }
    })

    await t.test('미니멀 페이퍼의 단일 추가 버튼은 취소·검증·실패 입력 보존·중복 없는 재시도를 연결한다', async () => {
      const { data } = fixture()
      data.spaces[0].links = []
      await mount(data)
      const trigger = button('바로가기 추가', q('.sc-links'))
      trigger.focus()
      await click(trigger)
      await input(q('.sc-dialog input:not([inputmode])'), '취소할 초안')
      await click(button('취소', q('.sc-dialog')))
      assert.deepEqual(storage.snapshot(), data)
      assert.ok(window.document.activeElement === trigger, '제목 옆 버튼에 초점을 돌려준다')
      await click(trigger)
      await submit(q('.sc-dialog form'))
      assert.match(q('.sc-error').textContent, /사이트 이름/)
      await input(q('.sc-dialog input:not([inputmode])'), '검증 링크')
      await input(q('.sc-dialog input[inputmode="url"]'), 'javascript:alert(1)')
      await submit(q('.sc-dialog form'))
      assert.ok(q('.sc-error').textContent.length > 0)
      assert.equal(q('.sc-dialog input[inputmode="url"]').value, 'javascript:alert(1)')
      assert.deepEqual(storage.snapshot(), data)
      await input(q('.sc-dialog input[inputmode="url"]'), 'https://example.com/')
      storage.fail = true
      await submit(q('.sc-dialog form'))
      assert.match(q('.sc-error').textContent, /브라우저 저장 공간이 부족해요/)
      assert.equal(q('.sc-dialog input:not([inputmode])').value, '검증 링크')
      assert.equal(q('.sc-dialog input[inputmode="url"]').value, 'https://example.com/')
      assert.equal(q('.sc-links').querySelectorAll('.sc-link-tile').length, 1)
      const pendingLabel = q('.sc-site-anchor').getAttribute('aria-label')
      assert.deepEqual(storage.snapshot(), data)
      await submit(q('.sc-dialog form'))
      assert.equal(q('.sc-links').querySelectorAll('.sc-link-tile').length, 1)
      storage.fail = false
      await click(button('저장 재시도', q('.sc-dialog')))
      assert.equal(window.document.querySelector('.sc-dialog'), null)
      assert.equal(storage.snapshot().spaces[0].links.length, 1)
      const id = storage.snapshot().spaces[0].links[0].id
      await mount(null, storage)
      assert.equal(storage.snapshot().spaces[0].links[0].id, id)
      assert.equal(q('.sc-site-anchor').getAttribute('aria-label'), pendingLabel)
    })

    await t.test('미니멀 페이퍼의 기본 여백 변경은 저장된 시계·문구·바로가기 치수와 내용을 유지한다', async () => {
      let { data, a } = fixture()
      data.spaces[0].quote = '긴 한글 문구😀\n'.repeat(30)
      const sizes = { clock: { width: 700, height: 330 }, quote: { width: 600, height: 410 }, links: { width: 1000, height: 350 } }
      for (const [widgetId, size] of Object.entries(sizes)) data = setWidgetSize(data, { spaceId: a, themeId: 'basic', widgetId, size })
      await mount(data)
      for (const [widgetId, size] of Object.entries(sizes)) {
        const node = q(`[data-widget="${widgetId}"]`)
        assert.equal(node.style.getPropertyValue('--widget-width'), `${size.width}px`)
        assert.equal(node.style.getPropertyValue('--widget-height'), `${size.height}px`)
        assert.equal(node.querySelector('.widget-size-reset'), null)
      }
      assert.equal(q('.quote-text').textContent, data.spaces[0].quote)
      assert.deepEqual(storage.snapshot(), data)
      assert.equal(storage.writes, 0)
      await mount(null, storage)
      assert.deepEqual(storage.snapshot(), data)
      assert.equal(q('[data-widget="quote"]').style.getPropertyValue('--widget-height'), '410px')
    })

    await t.test('30개 방향의 테마 전환에서 내용·설정·ID를 보존하고 재마운트로 선택을 복원한다', async () => {
      for (const from of themes) {
        for (const to of themes.filter((id) => id !== from)) {
          const { data, a, b } = fixture(from)
          await mount(data)
          assert.equal(window.document.documentElement.dataset.theme, from)
          await choose(to)
          const expected = setSpaceTheme(data, a, to)
          assert.deepEqual(storage.snapshot(), expected, `${from} → ${to}`)
          assert.equal(window.document.documentElement.dataset.theme, to)
          assert.equal(window.document.querySelectorAll('[data-widget]').length, 8)
          assert.equal(q('.memo-text').value, data.spaces[0].memos[0].content)
          assert.equal(q('[data-widget="todos"]').style.getPropertyValue('--widget-width'), `${data.layout[to].spaces[a].widgets.todos.width}px`)
          await closeTheme()
          assert.equal(window.document.activeElement, q('[data-theme-button]'))
          await click([...window.document.querySelectorAll('.space-tab')].find((node) => node.textContent === '검증 B'))
          assert.equal(storage.snapshot().activeSpaceId, b)
          assert.equal(q('.memo-text').value, data.spaces[1].memos[0].content)
          assert.equal(window.document.documentElement.dataset.theme, 'postit-board')
          await mount(null, storage)
          assert.equal(storage.snapshot().activeSpaceId, b)
          assert.equal(q('.memo-text').value, data.spaces[1].memos[0].content)
          assert.equal(window.document.documentElement.dataset.theme, 'postit-board')
          // 재접속 당시의 B뿐 아니라 변경한 A의 선택·화면 설정도 실제로 다시 읽는다.
          await selectSpace('기본 공간')
          assert.equal(storage.snapshot().activeSpaceId, a)
          assert.equal(window.document.documentElement.dataset.theme, to, `${from} → ${to} 재마운트 후 A`)
          assert.equal(q('[data-widget="todos"]').style.getPropertyValue('--widget-width'), `${data.layout[to].spaces[a].widgets.todos.width}px`)
          assert.equal(q('.memo-widget').dataset.view, data.layout[to].memo.view)
          assert.equal(q('.memo-card').dataset.size, data.layout[to].memo.sizes[data.spaces[0].memos[0].id])
          assert.equal(q('.memo-text').value, data.spaces[0].memos[0].content)
          assert.deepEqual(storage.snapshot(), expected)
        }
      }
    })

    await t.test('모든 테마에서 할 일 미제출 경고 취소는 입력·날짜·저장값을 보존한다', async () => {
      for (const theme of themes) {
        const { data } = fixture(theme)
        await mount(data)
        await input(q('.sc-todo-form input:not([type])'), '제출 전 한글 초안')
        await input(q('.sc-todo-form input[type="date"]'), '2026-12-25')
        let confirms = 0
        window.confirm = () => { confirms++; return false }
        await choose(themes.find((id) => id !== theme))
        assert.equal(confirms, 1)
        assert.equal(window.document.documentElement.dataset.theme, theme)
        assert.deepEqual(storage.snapshot(), data)
        assert.equal(q('.sc-todo-form input:not([type])').value, '제출 전 한글 초안')
        assert.equal(q('.sc-todo-form input[type="date"]').value, '2026-12-25')
        await closeTheme()
        await submit(q('.sc-todo-form'))
        assert.equal(q('.sc-todo-form input:not([type])').value, '')
        assert.equal(storage.snapshot().spaces[0].todos.at(-1).content, '제출 전 한글 초안')
        await choose(themes.find((id) => id !== theme))
        assert.equal(confirms, 1, '제출 완료 뒤에는 경고하지 않는다')
      }
    })

    await t.test('모든 테마에서 저장 실패를 알리고 대화상자 재시도로 최신 선택만 저장한다', async () => {
      for (const theme of themes) {
        const { data, a } = fixture(theme)
        await mount(data)
        const target = themes.find((id) => id !== theme)
        storage.fail = true
        await choose(target)
        assert.equal(window.document.documentElement.dataset.theme, target)
        assert.deepEqual(storage.snapshot(), data)
        assert.match(q('.theme-save-error').textContent, /저장하지 못했어요/)
        storage.fail = false
        await click(q('.theme-save-error button'))
        assert.deepEqual(storage.snapshot(), setSpaceTheme(data, a, target))
        assert.equal(q('.theme-save-error').textContent, '')
      }
    })

    await t.test('기한만 입력해도 경고하고 확인하면 전환하며 초안은 저장하지 않는다', async () => {
      for (const theme of themes) {
        const { data, a } = fixture(theme)
        await mount(data)
        await input(q('.sc-todo-form input[type="date"]'), '2026-12-25')
        let confirms = 0
        window.confirm = () => { confirms++; return true }
        const target = themes.find((id) => id !== theme)
        await choose(target)
        assert.equal(confirms, 1)
        assert.equal(window.document.documentElement.dataset.theme, target)
        assert.equal(q('.sc-todo-form input[type="date"]').value, '')
        assert.deepEqual(storage.snapshot(), setSpaceTheme(data, a, target))
      }
    })

    await t.test('메모·위젯 크기 실패 뒤 추가 편집과 전체 재시도는 최신 값과 항목 수를 보존한다', async () => {
      for (const theme of themes) {
        const { data } = fixture(theme)
        await mount(data)
        storage.fail = true
        await input(q('.memo-text'), '첫 실패 초안')
        await act(async () => window.dispatchEvent(new window.Event('pagehide')))
        assert.match(q('.memo-status').textContent, /저장하지 못했어요/)
        await input(q('.memo-text'), '최신 실패 초안\n덮어쓰지 않기')
        await edit()
        await click(q('[data-widget="todos"] .widget-size-reset'))
        await applyEdit()
        assert.equal(q('[data-widget="todos"]').dataset.size, 'm')
        assert.match(q('.save-status').textContent, /저장하지 못했어요/)
        assert.deepEqual(storage.snapshot(), data)
        await act(async () => window.dispatchEvent(new window.Event('pagehide')))
        storage.fail = false
        await click(q('.save-status button'))
        assert.equal(storage.snapshot().spaces[0].memos[0].content, '최신 실패 초안\n덮어쓰지 않기')
        assert.equal(storage.snapshot().spaces[0].memos.length, 1)
        assert.equal(storage.snapshot().spaces[0].todos.length, 1)
        assert.equal(q('.memo-status').dataset.state, 'saved')
        assert.equal(q('.save-status').textContent, '', '저장되면 실패 안내가 사라지고 평소 문구는 표시하지 않는다')
        await mount(null, storage)
        assert.equal(q('.memo-text').value, '최신 실패 초안\n덮어쓰지 않기')
        assert.equal(q('[data-widget="todos"]').dataset.size, 'm')
      }
    })

    await t.test('모든 테마에서 이름 변경은 ID·내용·설정을 유지하고 새 공간은 빈 기본 테마다', async () => {
      for (const theme of themes) {
        const { data, a } = fixture(theme)
        await mount(data)
        await click(button('이름 변경', q('.space-actions')))
        await input(q('#space-name'), '이름 변경 한글😀')
        await submit(q('dialog form'))
        const renamed = storage.snapshot()
        assert.equal(renamed.activeSpaceId, a)
        assert.deepEqual(renamed, { ...data, spaces: data.spaces.map((space) => space.id === a ? { ...space, name: '이름 변경 한글😀' } : space) })
        await click(button('+ 새 공간', q('.space-actions')))
        await input(q('#space-name'), '새 빈 공간')
        await submit(q('dialog form'))
        const created = storage.snapshot()
        const space = created.spaces.at(-1)
        assert.equal(created.activeSpaceId, space.id)
        assert.equal(window.document.documentElement.dataset.theme, 'basic')
        assert.deepEqual({ ...space, id: null }, { id: null, name: '새 빈 공간', quote: '', links: [], todos: [], memos: [] })
        assert.deepEqual(created.spaces.slice(0, 2), renamed.spaces)
        assert.deepEqual(created.layout, renamed.layout)
        assert.deepEqual(created.spaceThemes, { ...renamed.spaceThemes, [space.id]: 'basic' })
      }
    })

    await t.test('새 공간은 현재 테마와 무관하게 기본 선택을 제공하고 선택한 6개 테마를 공간과 함께 복원한다', async () => {
      for (const [index, target] of themes.entries()) {
        const { data } = fixture(themes[(index + 1) % themes.length])
        await mount(data)
        const trigger = button('+ 새 공간', q('.space-actions'))
        trigger.focus()
        await click(trigger)
        assert.equal(q('#space-theme').value, 'basic')
        assert.equal(q('label[for="space-theme"]').textContent, '테마')
        assert.deepEqual([...q('#space-theme').options].map((option) => option.value), themes)
        await input(q('#space-name'), `선택한 테마 ${target}`)
        await input(q('#space-theme'), target)
        const writes = storage.writes
        await submit(q('.space-dialog form'))
        const created = storage.snapshot()
        const space = created.spaces.at(-1)
        assert.equal(storage.writes, writes + 1, '공간과 테마를 한 번에 저장한다')
        assert.equal(created.activeSpaceId, space.id)
        assert.equal(created.spaceThemes[space.id], target)
        assert.deepEqual(created.spaces.slice(0, 2), data.spaces)
        assert.deepEqual(created.spaceThemes, { ...data.spaceThemes, [space.id]: target })
        assert.deepEqual(created.layout, data.layout)
        assert.deepEqual({ ...space, id: null }, {
          id: null, name: `선택한 테마 ${target}`, quote: '', links: [], todos: [], memos: [],
        })
        assert.equal(window.document.querySelector('.space-dialog'), null)
        assert.ok(window.document.activeElement === q('.space-tab[aria-pressed="true"]'), '바뀐 레이아웃의 선택 공간으로 초점을 복귀한다')
        await mount(null, storage)
        assert.equal(window.document.documentElement.dataset.theme, target)
        assert.deepEqual(storage.snapshot(), created)
      }
    })

    await t.test('새 공간 생성의 취소·Escape와 한글 조합 Enter는 공간이나 저장값을 변경하지 않는다', async () => {
      const { data } = fixture('retro-desktop')
      await mount(data)
      await click(q('.calendar-today-button'))
      const dateLabel = q('.sc-date-filter').textContent
      for (const dismiss of ['button', 'escape']) {
        const trigger = button('+ 새 공간', q('.space-actions'))
        trigger.focus()
        await click(trigger)
        await input(q('#space-name'), '취소할 공간')
        await input(q('#space-theme'), 'emotional')
        const event = new window.KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true })
        await act(async () => q('#space-name').dispatchEvent(event))
        assert.equal(event.defaultPrevented, true)
        assert.ok(q('.space-dialog').open)
        if (dismiss === 'button') await click(button('취소', q('.space-dialog')))
        else await act(async () => q('.space-dialog').dispatchEvent(new window.Event('cancel', { cancelable: true })))
        assert.equal(window.document.querySelector('.space-dialog'), null)
        assert.ok(window.document.activeElement === trigger, '취소 후 생성 버튼으로 초점을 복귀한다')
        assert.deepEqual(storage.snapshot(), data)
        assert.equal(storage.writes, 0)
        assert.equal(q('.sc-date-filter').textContent, dateLabel)
      }
    })

    await t.test('새 공간의 잘못된 이름·선택 불가 테마는 입력을 유지하고 저장하지 않는다', async () => {
      const { data } = fixture('emotional')
      await mount(data)
      await click(q('.calendar-week-select[aria-label*="오늘"]'))
      const dateLabel = q('.sc-date-filter').textContent
      await click(button('+ 새 공간', q('.space-actions')))
      await input(q('#space-theme'), 'postit-board')
      for (const name of ['   ', data.spaces[0].name, '가'.repeat(21)]) {
        await input(q('#space-name'), name)
        await submit(q('.space-dialog form'))
        assert.ok(q('#space-error').textContent)
        assert.equal(q('#space-name').value, name)
        assert.equal(q('#space-theme').value, 'postit-board')
        assert.equal(q('.sc-date-filter').textContent, dateLabel)
      }
      await input(q('#space-name'), '유효한 이름')
      // 준비되지 않은 테마가 이벤트로 전달되더라도 생성 전에 거부한다.
      const unavailable = window.document.createElement('option')
      unavailable.value = 'custom'
      unavailable.textContent = '준비 중'
      q('#space-theme').append(unavailable)
      await input(q('#space-theme'), 'custom')
      await submit(q('.space-dialog form'))
      assert.match(q('#space-error').textContent, /사용 가능한 테마/)
      assert.equal(q('#space-name').value, '유효한 이름')
      assert.deepEqual(storage.snapshot(), data)
      assert.equal(storage.writes, 0)
      assert.equal(q('.sc-date-filter').textContent, dateLabel)
      await click(button('취소', q('.space-dialog')))
    })

    await t.test('새 공간 저장 실패 뒤 공통 재시도는 같은 ID·이름·선택 테마를 중복 없이 저장한다', async () => {
      const initial = createDefaultData()
      const data = setSpaceTheme(initial, initial.activeSpaceId, 'sidebar-cork')
      await mount(data)
      await click(button('+ 새 공간', q('.space-actions')))
      await input(q('#space-name'), '취업 준비')
      await input(q('#space-theme'), 'emotional')
      storage.fail = true
      await submit(q('.space-dialog form'))
      assert.equal(window.document.querySelector('.space-dialog'), null)
      assert.equal(window.document.documentElement.dataset.theme, 'emotional')
      const selected = q('.space-tab[aria-pressed="true"]')
      assert.equal(selected.textContent, '취업 준비')
      assert.equal(window.document.querySelectorAll('.space-tab').length, 2)
      assert.match(q('.save-status').textContent, /저장하지 못했어요/)
      assert.doesNotMatch(q('.save-status').textContent, /저장됨/)
      assert.deepEqual(storage.snapshot(), data)
      await click(q('.save-status button'))
      assert.equal(window.document.querySelectorAll('.space-tab').length, 2)
      assert.ok(q('.space-tab[aria-pressed="true"]') === selected, '실패한 재시도에서도 같은 공간 ID를 유지한다')
      assert.deepEqual(storage.snapshot(), data)
      await click(q('.quote-edit'))
      await input(q('#quote-input'), '재시도 전 최신 문구')
      await submit(q('.quote-card form'))
      storage.fail = false
      await click(q('.save-status button'))
      const saved = storage.snapshot()
      const space = saved.spaces[1]
      assert.equal(saved.spaces.length, 2)
      assert.equal(saved.activeSpaceId, space.id)
      assert.equal(space.name, '취업 준비')
      assert.equal(space.quote, '재시도 전 최신 문구')
      assert.ok(q('.space-tab[aria-pressed="true"]') === selected, '성공한 재시도도 기존 공간을 저장한다')
      assert.deepEqual(saved.spaceThemes, { ...data.spaceThemes, [space.id]: 'emotional' })
      assert.deepEqual(saved.spaces[0], data.spaces[0])
      // SCRUM-54: 재시도에 성공하면 실패 안내와 재시도 버튼이 사라지고, 하단 성공 문구는 표시하지 않는다.
      assert.equal(q('.save-status').textContent, '')
      assert.equal(window.document.querySelector('.save-status button'), null)
      await mount(null, storage)
      assert.equal(storage.snapshot().activeSpaceId, space.id)
      assert.equal(storage.snapshot().spaces.length, 2)
      assert.equal(storage.snapshot().spaces[1].id, space.id)
      assert.equal(storage.snapshot().spaces[1].quote, '재시도 전 최신 문구')
      assert.equal(window.document.documentElement.dataset.theme, 'emotional')
    })

    await t.test('모든 테마의 메모 대기 저장·문구 초안·실행 중 집중은 전환 뒤에도 유지한다', async () => {
      for (const theme of themes) {
        const { data, a } = fixture(theme)
        await mount(data)
        await input(q('.memo-text'), `즉시 전환 ${theme}\n공백  유지`)
        await click(q('.quote-edit'))
        await input(q('#quote-input'), `문구 초안 ${theme}`)
        await click([...window.document.querySelectorAll('button')].find((node) => node.textContent.trim() === '집중 시작'))
        const focus = storage.snapshot().focus
        await choose(themes.find((id) => id !== theme))
        assert.equal(storage.snapshot().spaces[0].memos[0].content, `즉시 전환 ${theme}\n공백  유지`)
        assert.equal(q('.memo-text').value, `즉시 전환 ${theme}\n공백  유지`)
        assert.equal(q('#quote-input').value, `문구 초안 ${theme}`)
        assert.deepEqual(storage.snapshot().focus, focus)
        assert.equal(focus.activeSession.spaceId, a)
        assert.equal(focus.activeSession.status, 'running')
        await closeTheme()
        await click([...window.document.querySelectorAll('button')].find((node) => node.textContent.trim() === '일시정지'))
        const paused = storage.snapshot().focus
        assert.equal(paused.activeSession.status, 'paused')
        await choose(theme)
        assert.deepEqual(storage.snapshot().focus, paused)
        await mount(null, storage)
        assert.equal(storage.snapshot().focus.activeSession.status, 'paused')
        assert.ok([...window.document.querySelectorAll('button')].some((node) => node.textContent.trim() === '이어서 집중'))
      }
    })

    await t.test('모든 테마의 8개 위젯 키보드·포인터 이벤트는 해당 설정만 저장하고 취소는 저장하지 않는다', async () => {
      // jsdom에는 레이아웃 엔진이 없다. 알려진 치수로 이벤트→저장 연결만 확인한다.
      for (const theme of themes) {
        const { data, a, b } = fixture(theme)
        await mount(data)
        for (const id of Object.keys(WIDGET_LABELS)) {
          const node = q(`[data-widget="${id}"]`)
          await edit()
          let handle = node.querySelector('.widget-resize-handle')
          const persistAndEdit = async () => { await applyEdit(); await edit(); handle = node.querySelector('.widget-resize-handle') }
          const parent = node.parentElement
          Object.defineProperty(parent, 'clientWidth', { configurable: true, value: 1200 })
          parent.style.padding = '0px'
          const maxWidth = Math.min(1200, parseInt(node.style.getPropertyValue('--widget-max-width')))
          const width = Math.min(500, maxWidth - 60)
          const maxHeight = parseInt(node.style.getPropertyValue('--widget-max-height'))
          const height = Math.max(parseInt(node.style.getPropertyValue('--widget-min-height')), Math.min(500, maxHeight - 60))
          node.getBoundingClientRect = () => ({ width, height })
          const key = async (key, shiftKey = false) => act(async () => {
            handle.dispatchEvent(new window.KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }))
          })
          const before = storage.snapshot()
          await key('ArrowRight')
          await persistAndEdit()
          const after = storage.snapshot()
          assert.equal(widgetSize(after, a, id, theme).width, width + 10)
          assert.deepEqual(after.spaces, before.spaces)
          assert.deepEqual(after.layout[theme].spaces[b], before.layout[theme].spaces[b])
          for (const other of themes.filter((value) => value !== theme)) assert.deepEqual(after.layout[other], before.layout[other])
          await key('ArrowDown', true)
          await persistAndEdit()
          assert.equal(widgetSize(storage.snapshot(), a, id, theme).height, Math.min(maxHeight, height + 50), `${theme}/${id} Shift 방향키`)

          const captured = new Set()
          const pointer = async (type, x, y) => act(async () => {
            handle.setPointerCapture = (pointerId) => captured.add(pointerId)
            handle.hasPointerCapture = (pointerId) => captured.has(pointerId)
            handle.releasePointerCapture = (pointerId) => captured.delete(pointerId)
            const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y })
            Object.defineProperties(event, { pointerId: { value: 1 }, isPrimary: { value: true } })
            handle.dispatchEvent(event)
          })
          for (const cancel of ['Escape', 'pointercancel']) {
            const writes = storage.writes
            await pointer('pointerdown', 0, 0)
            await pointer('pointermove', 20, 20)
            assert.equal(node.dataset.resizing, 'true')
            if (cancel === 'Escape') await key('Escape')
            else await pointer('pointercancel', 20, 20)
            await pointer('pointerup', 20, 20)
            assert.equal(node.dataset.resizing, 'false')
            assert.equal(storage.writes, writes)
          }
          const writes = storage.writes
          await pointer('pointerdown', 0, 0)
          await pointer('pointermove', 20, 20)
          await pointer('pointerup', 20, 20)
          await persistAndEdit()
          assert.equal(storage.writes, writes + 1)
          // 기본 테마의 시계·문구는 가운데를 유지해 가로 이동량의 두 배만큼 커져야 한다.
          const widthDelta = theme === 'basic' && ['clock', 'quote'].includes(id) ? 40 : 20
          assert.equal(widgetSize(storage.snapshot(), a, id, theme).width, Math.min(maxWidth, width + widthDelta), `${theme}/${id} 드래그 너비`)
          assert.equal(widgetSize(storage.snapshot(), a, id, theme).height, Math.min(maxHeight, height + 20))
          await pointer('pointerdown', 0, 0)
          await pointer('pointermove', 10000, 20)
          await pointer('pointerup', 10000, 20)
          await persistAndEdit()
          assert.equal(widgetSize(storage.snapshot(), a, id, theme).width, maxWidth, `${theme}/${id} 드래그 최대 너비`)
          await click(q(`[data-widget="${id}"] .widget-size-reset`))
          await applyEdit()
          assert.equal(widgetSize(storage.snapshot(), a, id, theme), 'm')
        }
      }
    })

    await t.test('모든 테마에서 빠른 A→B→A와 삭제가 대기 중 메모를 다른 공간에 쓰거나 되살리지 않는다', async () => {
      for (const theme of themes) {
        const { data, a, b } = fixture(theme)
        await mount(data)
        await input(q('.memo-text'), 'A 마지막 초안')
        await selectSpace('검증 B')
        assert.equal(storage.snapshot().spaces[0].memos[0].content, 'A 마지막 초안')
        await input(q('.memo-text'), 'B 마지막 초안')
        await selectSpace('기본 공간')
        assert.equal(q('.memo-text').value, 'A 마지막 초안')
        assert.equal(storage.snapshot().spaces[1].memos[0].content, 'B 마지막 초안')
        await input(q('.memo-text'), '삭제 직전 대기 초안')
        await click(button('삭제', q('.space-actions')))
        await click(button('취소', q('dialog')))
        assert.equal(q('.memo-text').value, '삭제 직전 대기 초안')
        await click(button('삭제', q('.space-actions')))
        await click(button('삭제', q('dialog')))
        await act(async () => window.dispatchEvent(new window.Event('pagehide')))
        const saved = storage.snapshot()
        assert.equal(saved.spaces.length, 1)
        assert.equal(saved.spaces[0].id, b)
        assert.equal(saved.spaces[0].memos[0].content, 'B 마지막 초안')
        assert.equal(saved.activeSpaceId, b)
        assert.equal(saved.spaceThemes[a], undefined)
        assert.ok(button('삭제', q('.space-actions')).disabled)
        for (const id of themes) {
          assert.equal(saved.layout[id].spaces[a], undefined)
          assert.equal(saved.layout[id].memo.sizes[data.spaces[0].memos[0].id], undefined)
          assert.deepEqual(saved.layout[id].spaces[b], data.layout[id].spaces[b])
        }
        await mount(null, storage)
        assert.equal(storage.snapshot().spaces.length, 1)
      }
    })

    await t.test('실행 중 재마운트는 복원 선택을 요구하고 계속·저장 시각 종료 정책을 따른다', async () => {
      for (const theme of themes) {
        for (const action of ['continue', 'stop']) {
          const { data, a } = fixture(theme)
          await mount(data)
          await click(button('집중 시작'))
          const id = storage.snapshot().focus.activeSession.id
          await mount(null, storage)
          assert.match(q('dialog').textContent, /진행 중이던 집중/)
          await click(button(action === 'continue' ? '경과 시간 포함해 계속' : '저장 시각에 종료', q('dialog')))
          const focus = storage.snapshot().focus
          assert.equal(window.document.querySelector('dialog'), null)
          if (action === 'continue') {
            assert.equal(focus.activeSession.id, id)
            assert.equal(focus.activeSession.spaceId, a)
            assert.equal(focus.activeSession.status, 'running')
          } else {
            assert.equal(focus.activeSession, null)
            assert.equal(focus.sessions.at(-1).id, id)
            assert.equal(focus.sessions.at(-1).spaceId, a)
            assert.equal(focus.sessions.at(-1).status, 'ended')
          }
        }
      }
    })

    await t.test('날짜 조회는 원본·전체 개수를 유지하고 테마 변경에는 유지, 공간 변경·재마운트에는 해제된다', async () => {
      const { data, a } = fixture('postit-board')
      const today = new Date()
      const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
      data.spaces[0].todos[0].dueDate = key
      data.spaces[0].todos.push({ ...data.spaces[0].todos[0], id: 'without-date', content: '기한 없는 항목', dueDate: null })
      await mount(data)
      const original = structuredClone(data.spaces)
      const day = [...window.document.querySelectorAll('.calendar-date-button')].find((node) => node.querySelector('time')?.dateTime === key)
      await click(day)
      assert.equal(window.document.querySelectorAll('.sc-todo-row').length, 1)
      assert.match(q('.sc-date-filter').textContent, new RegExp(key))
      assert.match(q('.sc-completion').textContent, /2/)
      assert.deepEqual(storage.snapshot().spaces, original)
      // 날짜 필터 자체는 저장하지 않는다.
      assert.deepEqual(storage.snapshot(), data)
      await choose('emotional')
      await closeTheme()
      assert.match(q('.sc-date-filter').textContent, new RegExp(key))
      await selectSpace('검증 B')
      await selectSpace('기본 공간')
      assert.equal(window.document.querySelector('.sc-date-filter'), null)
      assert.equal(window.document.querySelectorAll('.sc-todo-row').length, 2)
      // 현재 감성 달력의 오늘 날짜를 선택한다.
      await click(q('.calendar-week-select[aria-label*="오늘"]'))
      assert.match(q('.sc-date-filter').textContent, new RegExp(key))
      await mount(null, storage)
      assert.equal(window.document.querySelector('.sc-date-filter'), null)
      assert.deepEqual(storage.snapshot().spaces, original)
      assert.equal(storage.snapshot().activeSpaceId, a)
    })

    await t.test('감성 주간·월간 선택을 공유하고 같은 달 오늘 이동과 완료 필터를 유지한다', async () => {
      const { data } = fixture('emotional')
      const now = new Date()
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
      data.spaces[0].todos[0].dueDate = today
      data.spaces[0].todos.push({ ...data.spaces[0].todos[0], id: 'done-today', content: '오늘 완료', done: true })
      await mount(data)
      const original = structuredClone(data.spaces)
      await click(button('월간', q('[data-widget="calendar"]')))
      const days = [...window.document.querySelectorAll('.calendar-date-button')]
      const other = days.find((node) => node.querySelector('time').dateTime.slice(0, 7) === today.slice(0, 7) && node.querySelector('time').dateTime !== today)
      const otherDate = other.querySelector('time').dateTime
      await click(other)
      assert.match(q('.sc-date-filter').textContent, new RegExp(otherDate))
      assert.match(q('.sc-todos .sc-empty small').textContent, /전체 날짜 보기/)
      assert.equal(q('.calendar-today-button').disabled, false)
      assert.equal(q('.calendar-today-button').getAttribute('aria-label'), '오늘 날짜의 할 일 보기')
      assert.match(q('.calendar-today-button').title, /오늘 기한/)
      assert.equal(q('.sc-date-filter').getAttribute('role'), null)
      assert.equal(q('.sc-date-filter > span').getAttribute('role'), 'status')
      assert.equal(q('.sc-date-filter > span').querySelector('button'), null)
      await click([...q('.sc-segmented').querySelectorAll('button')].find((node) => node.textContent.trim().startsWith('진행 중')))
      await click(q('.calendar-today-button'))
      assert.equal(window.document.querySelectorAll('.sc-todo-row').length, 1)
      assert.match(q('.sc-todo-row').textContent, /할 일 0/)
      await click(button('주간', q('[data-widget="calendar"]')))
      assert.equal(q('.calendar-week-select[aria-pressed="true"]').getAttribute('aria-label').includes('오늘'), true)
      // 다른 보기에서 선택을 바꿔도 내용 데이터는 변경하지 않는다.
      await click([...window.document.querySelectorAll('.calendar-week-select')].find((node) => node.getAttribute('aria-pressed') === 'false'))
      assert.equal(window.document.querySelectorAll('.sc-todo-row').length, 0)
      await click(button('월간', q('[data-widget="calendar"]')))
      assert.equal(window.document.querySelectorAll('.calendar-date-button[aria-pressed="true"]').length, 1)
      await click(button('전체 날짜 보기', q('.sc-date-filter')))
      assert.equal(q('.sc-segmented button[aria-pressed="true"]').textContent.trim().startsWith('진행 중'), true)
      assert.equal(window.document.querySelectorAll('.sc-todo-row').length, 1)
      assert.deepEqual(storage.snapshot().spaces, original)
    })

    await t.test('감성의 다른 달 주간에서도 오늘로 돌아오고 날짜 해제 후 키보드 초점을 유지한다', async () => {
      await mount(fixture('emotional').data)
      await click(button('월간', q('[data-widget="calendar"]')))
      await click(q('.calendar-nav button[aria-label="다음 달"]'))
      await click(q('.calendar-day:not(.is-outside) .calendar-date-button'))
      await click(button('주간', q('[data-widget="calendar"]')))
      await click(q('.calendar-today-button'))
      assert.equal(q('.calendar-week-select[aria-pressed="true"]').getAttribute('aria-label').includes('오늘'), true)
      const clearTodo = button('전체 날짜 보기', q('.sc-date-filter'))
      clearTodo.focus()
      await click(clearTodo)
      assert.ok(window.document.activeElement === q('.sc-segmented button[aria-pressed="true"]'), '날짜 해제 뒤 완료 필터로 초점 복귀')
      assert.equal(window.document.querySelector('.sc-date-filter'), null)
    })

    await t.test('새 공간 이름 검증 실패·취소는 날짜 조건을 유지하고 실제 생성 때만 해제한다', async () => {
      for (const invalidName of ['   ', '검증 B', '가'.repeat(21)]) {
        const { data } = fixture('emotional')
        const now = new Date()
        const key = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
        data.spaces[0].todos[0].dueDate = key
        data.spaces[0].todos.push({ ...data.spaces[0].todos[0], id: 'other-date', dueDate: null })
        await mount(data)
        await click(q('.calendar-week-select[aria-label*="오늘"]'))
        const snapshot = storage.snapshot()
        await click(button('+ 새 공간', q('.space-actions')))
        await input(q('#space-name'), invalidName)
        await input(q('#space-theme'), 'retro-desktop')
        await submit(q('dialog form'))
        assert.ok(q('#space-error').textContent.length > 0)
        assert.match(q('.sc-date-filter').textContent, new RegExp(key))
        assert.equal(window.document.querySelectorAll('.sc-todo-row').length, 1)
        assert.deepEqual(storage.snapshot(), snapshot)
        await click(button('취소', q('dialog')))
        assert.match(q('.sc-date-filter').textContent, new RegExp(key))
        assert.equal(window.document.querySelector('dialog'), null)
        await click(button('+ 새 공간', q('.space-actions')))
        await input(q('#space-name'), '새 공간 검증')
        await input(q('#space-theme'), 'retro-desktop')
        storage.fail = true
        await submit(q('dialog form'))
        assert.equal(window.document.querySelector('.sc-date-filter'), null)
        assert.equal(window.document.querySelectorAll('.space-tab').length, 3)
        assert.equal(storage.snapshot().spaces.length, 2)
        assert.equal(window.document.documentElement.dataset.theme, 'retro-desktop')
        const selected = q('.space-tab[aria-pressed="true"]')
        await click(q('.save-status button'))
        assert.equal(q('.space-tab[aria-pressed="true"]'), selected)
        assert.equal(window.document.querySelectorAll('.space-tab').length, 3)
        storage.fail = false
        await click(q('.save-status button'))
        const saved = storage.snapshot()
        assert.equal(saved.spaces.length, 3)
        assert.equal(saved.spaceThemes[saved.activeSpaceId], 'retro-desktop')
        assert.equal(q('.space-tab[aria-pressed="true"]'), selected)
        await mount(null, storage)
        assert.equal(window.document.documentElement.dataset.theme, 'retro-desktop')
        assert.equal(storage.snapshot().activeSpaceId, saved.activeSpaceId)
        assert.equal(window.document.querySelector('.sc-date-filter'), null)
      }
    })

    await t.test('날짜 선택 후 6개 테마로 정상 생성하면 빈 공간·선택 테마를 저장하고 이전 날짜를 해제한다', async () => {
      for (const target of themes) {
        const { data, a } = fixture('emotional')
        await mount(data)
        await click(q('.calendar-week-select[aria-label*="오늘"]'))
        assert.ok(q('.sc-date-filter'))
        await click(button('+ 새 공간', q('.space-actions')))
        await input(q('#space-name'), `새 ${target}`)
        await input(q('#space-theme'), target)
        await submit(q('.space-dialog form'))
        const saved = storage.snapshot()
        const created = saved.spaces.find((space) => space.id === saved.activeSpaceId)
        assert.equal(saved.spaces.length, 3)
        assert.equal(saved.spaceThemes[created.id], target)
        assert.equal(window.document.documentElement.dataset.theme, target)
        assert.deepEqual([created.links, created.todos, created.memos], [[], [], []])
        assert.deepEqual(saved.spaces.slice(0, 2), data.spaces)
        assert.equal(window.document.querySelector('.sc-date-filter'), null)
        await selectSpace(data.spaces.find((space) => space.id === a).name)
        assert.equal(window.document.querySelector('.sc-date-filter'), null)
      }
    })

    await t.test('파손된 저장 원본은 App 재시도 뒤에도 덮어쓰지 않는다', async () => {
      await mount('{broken json')
      assert.match(q('main').textContent, /원본 보호/)
      await click(q('main button'))
      assert.equal(storage.raw(), '{broken json')
      assert.equal(storage.writes, 0)
      assert.equal(window.document.querySelector('[data-theme-button]'), null)
    })
  } finally {
    await unmount()
    await server.close()
    window.close()
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  }
})
