import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'
import { createDefaultData, createSpace } from '../src/state/spaces.js'
import { setSpaceTheme } from '../src/state/themes.js'
import { STORAGE_KEY } from '../src/storage/storage.js'
import { getMonthGrid } from '../src/lib/date.js'

// SCRUM-53 완료 기준: 달력 선택 날짜와 할 일 기한 필터.
// 오늘을 2026-11-29(일)로 고정한다. 타이머는 실제 것을 쓰고 Date만 고정한다.
mock.timers.enable({ apis: ['Date'], now: new Date(2026, 10, 29, 9, 0, 0).getTime() })
const TODAY = '2026-11-29'

function todo(id, content, dueDate, done = false, spaceId) {
  return { id, spaceId, content, dueDate, done, createdAt: 1000, updatedAt: 1000 }
}

// 같은 기한·다른 기한·기한 없음 × 완료/미완료 조합과 다른 공간의 완료 항목.
function fixture(theme = 'basic', todos) {
  let data = createDefaultData()
  const a = data.activeSpaceId
  data = createSpace(data, '다른 공간')
  const b = data.activeSpaceId
  const items = todos ?? [
    ['open-30', '30일 미완료', '2026-11-30', false],
    ['done-30', '30일 완료', '2026-11-30', true],
    ['open-29', '29일 미완료', '2026-11-29', false],
    ['done-29', '29일 완료', '2026-11-29', true],
    ['open-none', '기한 없는 미완료', null, false],
    ['done-none', '기한 없는 완료', null, true],
  ]
  data = {
    ...data,
    activeSpaceId: a,
    spaces: data.spaces.map((space) => space.id === a
      ? { ...space, todos: items.map(([id, content, due, done]) => todo(id, content, due, done, a)) }
      : { ...space, todos: [todo('b-done', '다른 공간 완료', '2026-11-29', true, b), todo('b-open', '다른 공간 미완료', null, false, b)] }),
  }
  data = setSpaceTheme(data, a, theme)
  return { data, a, b }
}

function memoryStorage(data) {
  let raw = JSON.stringify(data)
  return {
    getItem(key) { assert.equal(key, STORAGE_KEY); return raw },
    setItem(key, value) { assert.equal(key, STORAGE_KEY); raw = value },
    snapshot() { return JSON.parse(raw) },
  }
}

test('날짜 그리드: 월말·윤년·연말 경계', () => {
  const keys = (year, monthIndex) => getMonthGrid({ year, month: monthIndex }).flat().filter((cell) => cell.inMonth).map((cell) => cell.key)
  const feb2028 = keys(2028, 1)
  assert.equal(feb2028.length, 29)
  assert.equal(feb2028.at(-1), '2028-02-29')
  assert.equal(keys(2027, 1).length, 28)
  assert.equal(keys(2026, 10).at(-1), '2026-11-30')
  assert.equal(keys(2026, 11).at(-1), '2026-12-31')
  assert.equal(keys(2027, 0)[0], '2027-01-01')
})

test('SCRUM-53 달력 선택 날짜와 할 일 기한 필터 (모의 DOM, 오늘 2026-11-29)', async (t) => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://date-filter.test/', pretendToBeVisual: true })
  const { window } = dom
  const globals = {
    window, document: window.document, navigator: window.navigator,
    HTMLElement: window.HTMLElement, MutationObserver: window.MutationObserver,
    getComputedStyle: window.getComputedStyle.bind(window),
    ResizeObserver: class { observe() {} disconnect() {} },
    IS_REACT_ACT_ENVIRONMENT: true,
  }
  const previous = new Map(Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  window.HTMLElement.prototype.scrollIntoView = function () {}
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  window.HTMLDialogElement.prototype.close = function () { this.open = false }
  const { createElement, act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent' })
  let root
  let storage
  const doc = window.document
  const q = (selector, scope = doc) => {
    const node = scope.querySelector(selector)
    assert.ok(node, `요소가 있어야 함: ${selector}`)
    return node
  }
  const click = async (node) => { assert.ok(node); await act(async () => { node.click() }) }
  const button = (text, scope = doc) => {
    const node = [...scope.querySelectorAll('button')].find((item) => item.textContent.trim() === text)
    assert.ok(node, `버튼이 있어야 함: ${text}`)
    return node
  }
  const input = async (node, value) => {
    await act(async () => {
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(node, value)
      node.dispatchEvent(new window.Event('input', { bubbles: true }))
      node.dispatchEvent(new window.Event('change', { bubbles: true }))
    })
  }
  const submit = async (node) => { await act(async () => { node.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })) }) }
  const rows = () => [...doc.querySelectorAll('.sc-todo-row label')].map((node) => node.textContent)
  const day = (key) => [...doc.querySelectorAll('.calendar-date-button, .calendar-week-select')].find((node) => (node.querySelector('time')?.dateTime ?? node.closest('li')?.querySelector('time')?.dateTime) === key)
  const pickDay = async (key) => { const node = day(key); assert.ok(node, `날짜 버튼: ${key}`); await click(node) }
  const completion = async (label) => click([...q('.sc-segmented').querySelectorAll('button')].find((node) => node.textContent.trim().startsWith(label)))
  const calendar = () => q('[data-widget="calendar"]')
  async function unmount() {
    if (!root) return
    await act(async () => { window.dispatchEvent(new window.Event('pagehide')) })
    await act(async () => root.unmount())
    root = null
  }
  async function mount(data, existing) {
    await unmount()
    storage = existing ?? memoryStorage(data)
    Object.defineProperty(window, 'localStorage', { configurable: true, value: storage })
    window.confirm = () => true
    const { default: App } = await server.ssrLoadModule('/src/App.jsx')
    root = createRoot(q('#root'))
    await act(async () => root.render(createElement(App)))
  }
  async function chooseTheme(id) {
    await click(q('[data-theme-button]'))
    const { THEME_CATALOG } = await server.ssrLoadModule('/src/themes/catalog.js')
    await click(doc.querySelectorAll('.theme-option')[THEME_CATALOG.findIndex((theme) => theme.id === id)])
    await click(q('.theme-dialog .dialog-actions button'))
  }

  try {
    await t.test('오늘이 2026-11-29로 고정되어 달력에 표시된다', async () => {
      await mount(fixture().data)
      assert.equal(q('.calendar-day.is-today time').dateTime, TODAY)
      assert.match(q('.calendar-title').textContent, /2026.*11/)
    })

    await t.test('완료 기준 4: 진행 중 필터로 30일 → 오늘 → 전체 보기', async () => {
      const { data } = fixture('basic', [
        ['open-30', '30일 미완료', '2026-11-30', false],
        ['done-30', '30일 완료', '2026-11-30', true],
        ['open-29', '29일 미완료', '2026-11-29', false],
        ['done-29', '29일 완료', '2026-11-29', true],
      ])
      await mount(data)
      await completion('진행 중')
      await pickDay('2026-11-30')
      assert.deepEqual(rows(), ['30일 미완료'])
      // 선택 안내·날짜 해제는 할 일 목록 쪽에만 둔다 (달력 아래 안내 줄 없음).
      assert.equal(doc.querySelector('.calendar-selection'), null)
      await click(q('.calendar-month .calendar-today-button'))
      assert.deepEqual(rows(), ['29일 미완료'])
      assert.match(q('.sc-date-filter').textContent, /2026-11-29/)
      await click(button('전체 날짜 보기', q('.sc-date-filter')))
      assert.deepEqual(rows(), ['30일 미완료', '29일 미완료'])
      assert.equal(q('.sc-segmented button[aria-pressed="true"]').textContent.trim().startsWith('진행 중'), true)
    })

    await t.test('완료 기준 1: 날짜 × 완료 조건 교집합과 빈 결과 안내', async () => {
      const { data } = fixture()
      await mount(data)
      const expected = {
        '2026-11-30': { 전체: ['30일 미완료', '30일 완료'], '진행 중': ['30일 미완료'], 완료: ['30일 완료'] },
        '2026-11-29': { 전체: ['29일 미완료', '29일 완료'], '진행 중': ['29일 미완료'], 완료: ['29일 완료'] },
        '2026-11-28': { 전체: [], '진행 중': [], 완료: [] },
      }
      for (const [key, byFilter] of Object.entries(expected)) {
        await pickDay(key)
        for (const [filter, list] of Object.entries(byFilter)) {
          await completion(filter)
          assert.deepEqual(rows(), list, `${key} · ${filter}`)
          assert.match(q('.sc-date-filter').textContent, new RegExp(`${key} 기한 · ${list.length}개 표시`))
          if (!list.length) {
            assert.match(q('.sc-todos .sc-empty').textContent, /선택한 날짜와 완료 조건에 맞는 할 일이 없어요/)
            assert.match(q('.sc-todos .sc-empty small').textContent, /전체 날짜 보기/)
          }
        }
      }
      // 날짜 해제: 기한 없는 항목이 다시 보이고 완료 조건은 유지된다.
      await completion('진행 중')
      await click(button('전체 날짜 보기', q('.sc-date-filter')))
      assert.deepEqual(rows(), ['30일 미완료', '29일 미완료', '기한 없는 미완료'])
      await completion('전체')
      assert.deepEqual(rows(), data.spaces[0].todos.map((item) => item.content), '생성 순서 유지')
    })

    await t.test('완료 기준 2: 선택 중 수정·완료 전환 후 필터 결과와 원본이 일치하고 개수는 공간 전체 기준', async () => {
      const { data } = fixture()
      await mount(data)
      await pickDay('2026-11-30')
      await completion('진행 중')
      assert.match(q('.sc-completion').textContent, /3\s*\/\s*6/)
      // 완료 전환: 진행 중 목록에서 사라지고 원본에는 done만 바뀐다.
      await act(async () => { q('.sc-todo-row input[type="checkbox"]').click() })
      assert.deepEqual(rows(), [])
      let saved = storage.snapshot().spaces[0].todos
      assert.deepEqual(saved.map((item) => item.id), data.spaces[0].todos.map((item) => item.id), '순서·항목 보존')
      assert.equal(saved.find((item) => item.id === 'open-30').done, true)
      assert.equal(saved.find((item) => item.id === 'open-30').dueDate, '2026-11-30', '기한 보존')
      assert.match(q('.sc-completion').textContent, /4\s*\/\s*6/)
      // 수정으로 기한을 바꾸면 선택일에서 빠지고 원본 기한이 바뀐다.
      await completion('전체')
      await click(q('.sc-todo-row .sc-icon-button[aria-label="30일 완료 수정"]'))
      const dialog = q('dialog[open]')
      await input(q('input[type="date"]', dialog), '2026-12-01')
      await submit(q('form', dialog))
      assert.deepEqual(rows(), ['30일 미완료'])
      saved = storage.snapshot().spaces[0].todos
      assert.equal(saved.find((item) => item.id === 'done-30').dueDate, '2026-12-01')
      assert.equal(saved.length, 6)
      // 다른 공간은 바뀌지 않는다.
      assert.deepEqual(storage.snapshot().spaces[1].todos, data.spaces[1].todos)
    })

    await t.test('완료 기준 3: 월 이동은 조회 월만 바꾸고 월말·연말을 넘어 선택한다', async () => {
      const { data } = fixture('basic', [['dec-31', '연말 할 일', '2026-12-31', false], ['jan-1', '새해 할 일', '2027-01-01', false]])
      await mount(data)
      await pickDay('2026-11-30')
      await click(q('.calendar-nav button[aria-label="다음 달"]'))
      assert.match(q('.calendar-title').textContent, /2026.*12/)
      // 월 이동만으로는 선택일이 바뀌지 않는다.
      assert.match(q('.sc-date-filter').textContent, /2026-11-30/)
      await pickDay('2026-12-31')
      assert.deepEqual(rows(), ['연말 할 일'])
      await click(q('.calendar-nav button[aria-label="다음 달"]'))
      assert.match(q('.calendar-title').textContent, /2027.*1/)
      await pickDay('2027-01-01')
      assert.deepEqual(rows(), ['새해 할 일'])
      await click(q('.calendar-month .calendar-today-button'))
      assert.match(q('.calendar-title').textContent, /2026.*11/)
      assert.match(q('.sc-date-filter').textContent, /2026-11-29/)
      assert.deepEqual(rows(), [])
    })

    await t.test('같은 달 다른 날을 보고 있어도 오늘 버튼은 오늘을 선택한다', async () => {
      await mount(fixture().data)
      await pickDay('2026-11-30')
      const today = q('.calendar-month .calendar-today-button')
      assert.equal(today.disabled, false)
      await click(today)
      assert.equal(q('.calendar-date-button[aria-pressed="true"] time').dateTime, TODAY)
      assert.equal(q('.calendar-month .calendar-today-button').disabled, true)
    })

    await t.test('테마 변경은 선택일 유지, 공간 전환·새로고침은 해제', async () => {
      const { data } = fixture()
      await mount(data)
      await pickDay('2026-11-30')
      await chooseTheme('memo-board')
      assert.match(q('.sc-date-filter').textContent, /2026-11-30/)
      await click([...doc.querySelectorAll('.space-tab')].find((node) => node.textContent === '다른 공간'))
      assert.equal(doc.querySelector('.sc-date-filter'), null)
      await click([...doc.querySelectorAll('.space-tab')].find((node) => node.textContent === '기본 공간'))
      assert.equal(doc.querySelector('.sc-date-filter'), null)
      await pickDay(TODAY)
      await mount(null, storage)
      assert.equal(doc.querySelector('.sc-date-filter'), null)
      assert.equal(rows().length, 6)
    })

    await t.test('메모보드: 주간/월간 전환으로 이번 주 밖 날짜를 고르고 선택일을 공유한다', async () => {
      const { data } = fixture('memo-board', [['dec-10', '12월 10일 할 일', '2026-12-10', false], ['open-29', '29일 미완료', '2026-11-29', false]])
      await mount(data)
      const switcher = q('.calendar-view-switch', calendar())
      assert.equal(button('주간', switcher).getAttribute('aria-pressed'), 'true')
      assert.equal(calendar().querySelector('.calendar-month'), null)
      await click(button('월간', switcher))
      assert.ok(q('.calendar-month', calendar()))
      await click(q('.calendar-nav button[aria-label="다음 달"]', calendar()))
      await pickDay('2026-12-10')
      assert.deepEqual(rows(), ['12월 10일 할 일'])
      // 주간으로 돌아가면 선택일이 속한 주가 보이고 같은 날이 선택되어 있다.
      await click(button('주간', q('.calendar-view-switch', calendar())))
      const selected = q('.calendar-week-day.is-selected time', calendar())
      assert.equal(selected.dateTime, '2026-12-10')
      await click(q('.calendar-today-button', calendar()))
      assert.deepEqual(rows(), ['29일 미완료'])
      assert.equal(q('.calendar-week-day.is-selected time', calendar()).dateTime, TODAY)
      // 월간으로 다시 열면 선택일이 있는 달을 보여 준다.
      await click(button('월간', q('.calendar-view-switch', calendar())))
      assert.match(q('.calendar-title', calendar()).textContent, /2026.*11/)
      assert.deepEqual(storage.snapshot().spaces, data.spaces, '조회는 저장 데이터를 바꾸지 않는다')
    })

    await t.test('완료 기준 5: 일괄 정리는 확인창에 전체 범위를 안내하고 현재 공간 완료만 삭제한다', async () => {
      const { data } = fixture()
      await mount(data)
      await pickDay('2026-11-30')
      await click(button('완료 항목 정리'))
      let dialog = q('dialog[open]')
      assert.match(dialog.textContent, /완료 항목 3개를 삭제합니다/)
      assert.match(dialog.textContent, /날짜 필터 밖의 완료 항목도 포함/)
      await click(button('취소', dialog))
      assert.deepEqual(storage.snapshot().spaces, data.spaces, '취소 시 보존')
      await click(button('완료 항목 정리'))
      dialog = q('dialog[open]')
      await click(button('삭제', dialog))
      const [a, b] = storage.snapshot().spaces
      assert.deepEqual(a.todos.map((item) => item.id), ['open-30', 'open-29', 'open-none'])
      assert.deepEqual(b.todos, data.spaces[1].todos, '다른 공간 유지')
      assert.deepEqual(rows(), ['30일 미완료'])
    })
  } finally {
    await unmount()
    await server.close()
    window.close()
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
    mock.timers.reset()
  }
})
