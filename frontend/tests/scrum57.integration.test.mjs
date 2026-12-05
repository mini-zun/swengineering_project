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

test('SCRUM-57 포스트잇 배치·저장 통합 (모의 DOM)', async (t) => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://integration.test/', pretendToBeVisual: true })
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
      const prototype = node.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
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
  try {
    await t.test('포스트잇 바로가기는 공간 탭 뒤·할 일 앞에 한 번만 연결된다', async () => {
      await mount(fixture('postit-board').data)
      const links = q('[data-widget="links"]')
      assert.ok(q('.pb-navigation').compareDocumentPosition(links) & window.Node.DOCUMENT_POSITION_FOLLOWING)
      assert.ok(links.compareDocumentPosition(q('[data-widget="todos"]')) & window.Node.DOCUMENT_POSITION_FOLLOWING)
      assert.equal(window.document.querySelectorAll('[data-widget="links"]').length, 1)
      assert.equal(window.document.querySelectorAll('[data-widget]').length, 8)
    })

    await t.test('포스트잇 상단 바로가기 저장 실패 재시도·수정·삭제와 크기 복원은 현재 공간만 변경한다', async () => {
      let { data, a } = fixture('postit-board')
      data = setWidgetSize(data, { spaceId: a, themeId: 'postit-board', widgetId: 'links', size: { width: 640, height: 360 } })
      const otherSpace = structuredClone(data.spaces[1])
      const layout = structuredClone(data.layout)
      await mount(data)
      const size = () => q('[data-widget="links"]').style
      assert.equal(size().getPropertyValue('--widget-width'), '640px')
      assert.equal(size().getPropertyValue('--widget-height'), '360px')
      await click(q('.pb-shortcuts .sc-link-add'))
      await input(q('dialog input[id$="-name"]'), '저장 실패 재시도 링크')
      await input(q('dialog input[id$="-url"]'), 'https://example.org/new')
      storage.fail = true
      await submit(q('dialog form'))
      assert.match(q('dialog').textContent, /저장 재시도/)
      assert.equal(storage.snapshot().spaces[0].links.length, 1)
      storage.fail = false
      await submit(q('dialog form'))
      assert.equal(storage.snapshot().spaces[0].links.length, 2)
      const linkId = storage.snapshot().spaces[0].links[1].id
      const anchor = [...window.document.querySelectorAll('.pb-shortcuts .sc-site-anchor')].find((n) => n.textContent.includes('저장 실패 재시도 링크'))
      assert.equal(anchor.target, '_blank')
      assert.match(anchor.rel, /noopener/)
      await click(q('button[aria-label="저장 실패 재시도 링크 수정"]'))
      await input(q('dialog input[id$="-name"]'), '수정한 링크')
      await submit(q('dialog form'))
      assert.equal(storage.snapshot().spaces[0].links[1].id, linkId)
      await mount(null, storage)
      assert.equal(size().getPropertyValue('--widget-width'), '640px')
      assert.ok(q('.pb-shortcuts').textContent.includes('수정한 링크'))
      await click(q('button[aria-label="수정한 링크 삭제"]'))
      await click(button('삭제', q('dialog')))
      assert.equal(storage.snapshot().spaces[0].links.length, 1)
      assert.deepEqual(storage.snapshot().spaces[1], otherSpace)
      assert.deepEqual(storage.snapshot().layout, layout)
      assert.equal(window.document.querySelectorAll('[data-widget="links"]').length, 1)
      assert.equal(window.document.querySelectorAll('[data-widget]').length, 8)
    })

    await t.test('많은 바로가기도 넓게 조절하고 기본 높이 밖 크기와 자동 높이를 저장·복원한다', async () => {
      let { data, a } = fixture('postit-board')
      data.spaces[0].links = []
      for (let n = 0; n < 30; n++) data = changeProductivity(data, { type: 'link/add', spaceId: a, name: '긴 이름 한글😀 ' + n, url: 'https://example.org/' + n, now: 1000 })
      data = setWidgetSize(data, { spaceId: a, themeId: 'postit-board', widgetId: 'timer', size: { width: 1100, height: 460 } })
      await mount(data)
      assert.equal(window.document.querySelectorAll('.pb-shortcuts .sc-site-anchor').length, 30)
      assert.equal(q('.pb-shortcuts').dataset.defaultSize, 'true')
      await click(q('[data-edit-button]'))
      const widget = q('[data-widget="links"]'), parent = widget.parentElement
      // 모의 DOM에는 배치 엔진이 없어 조절 이벤트에 사용할 치수를 명시한다.
      Object.defineProperty(parent, 'clientWidth', { configurable: true, value: 1576 })
      parent.style.padding = '0px'
      widget.getBoundingClientRect = () => ({ width: 1500, height: 380 })
      const key = async (name) => act(async () => widget.querySelector('.widget-resize-handle').dispatchEvent(new window.KeyboardEvent('keydown', { key: name, shiftKey: true, bubbles: true, cancelable: true })))
      await key('ArrowRight')
      await click(button('적용', q('.theme-editor-panel')))
      assert.deepEqual(widgetSize(storage.snapshot(), a, 'links', 'postit-board'), { width: 1550, height: 'auto' })
      assert.equal(q('.pb-shortcuts').dataset.defaultSize, 'false')
      await mount(null, storage)
      assert.equal(q('[data-widget="links"]').style.getPropertyValue('--widget-width'), '1550px')
      assert.equal(q('.pb-shortcuts').dataset.defaultSize, 'false')
      assert.equal(q('[data-widget="timer"]').style.getPropertyValue('--widget-width'), '1100px')
      await click(q('[data-edit-button]'))
      await click(q('[data-widget="links"] .widget-size-reset'))
      assert.equal(q('.pb-shortcuts').dataset.defaultSize, 'true')
      const resetWidget = q('[data-widget="links"]'), resetParent = resetWidget.parentElement
      Object.defineProperty(resetParent, 'clientWidth', { configurable: true, value: 1576 })
      resetParent.style.padding = '0px'
      resetWidget.getBoundingClientRect = () => ({ width: 1500, height: 380 })
      await act(async () => resetWidget.querySelector('.widget-resize-handle').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true, cancelable: true })))
      await click(button('적용', q('.theme-editor-panel')))
      assert.deepEqual(widgetSize(storage.snapshot(), a, 'links', 'postit-board'), { width: 'm', height: 430 })
      await mount(null, storage)
      assert.equal(q('[data-widget="links"]').style.getPropertyValue('--widget-height'), '430px')
      assert.equal(q('.pb-shortcuts').dataset.defaultSize, 'false')
      assert.equal(storage.snapshot().spaces[0].links.length, 30)
      assert.equal(window.document.querySelectorAll('[data-widget]').length, 8)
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
