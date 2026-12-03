import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

// SCRUM-54: 6개 제공 테마의 공통 조작(테마 변경 버튼 위치·이름, 크기 조절 도구, 안내 문구)을 검사한다.
// 실제 픽셀 배치는 브라우저 화면 확인으로 따로 기록한다.
test('제공 테마 6개는 같은 테마 변경 버튼을 상단 헤더에 두고 반복 안내·장식 영문을 표시하지 않는다', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)),
    server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
  try {
    const { THEME_RENDERERS } = await server.ssrLoadModule('/src/themes/renderers.js')
    const { ThemeButton } = await server.ssrLoadModule('/src/components/themes/ThemePicker.jsx')
    const marker = (id) => createElement('span', { 'data-slot': id }, id)
    const slots = Object.fromEntries(['clock', 'links', 'todos', 'memos', 'timer', 'calendar', 'dday'].map((id) => [id, marker(id)]))
    const themes = ['basic', 'emotional', 'memo-board', 'sidebar-cork', 'retro-desktop', 'postit-board']
    for (const themeId of themes) {
      const html = renderToStaticMarkup(createElement(THEME_RENDERERS[themeId], {
        space: { id: 'a', name: '공간 A' }, themeId, slots,
        tabs: marker('tabs'), quote: marker('quote'), status: marker('status'),
        themeControl: createElement(ThemeButton, { themeName: '현재 테마', onOpen() {} }),
        widgetSizes: { todos: 's' }, onWidgetSizeChange() {},
      }))
      const { document } = new JSDOM(html).window
      const buttons = document.querySelectorAll('[data-theme-button]')
      assert.equal(buttons.length, 1, `${themeId}: 테마 버튼은 하나`)
      assert.equal(buttons[0].textContent, '테마 변경 (현재: 현재 테마)', themeId)
      assert.equal(buttons[0].closest('header'), document.querySelector('header'), `${themeId}: 첫 상단 헤더 안에 있어야 함`)
      assert.equal(buttons[0].closest('main'), null, `${themeId}: 본문 안에 두지 않음`)

      // 크기 조절 도구는 별도 줄 없이 모서리 도구로만 렌더하고 접근 가능한 이름을 유지한다.
      assert.equal(document.querySelectorAll('.widget-resize-footer').length, 0, themeId)
      const widgets = document.querySelectorAll('[data-widget]')
      assert.equal(widgets.length, 8, themeId)
      for (const widget of widgets) {
        const handle = widget.querySelector(':scope > .widget-resize-tools > .widget-resize-handle')
        assert.ok(handle, `${themeId}/${widget.dataset.widget}: 손잡이`)
        assert.match(handle.getAttribute('aria-label'), / 크기 조절$/)
        assert.ok(document.getElementById(handle.getAttribute('aria-describedby')))
      }
      assert.equal(document.querySelectorAll('.widget-size-reset').length, 1, `${themeId}: 기본이 아닌 영역에만 기본 크기 버튼`)

      // 손잡이의 숨김 설명은 남기고, 화면에 보이는 문구만 검사한다.
      for (const hidden of document.querySelectorAll('.visually-hidden')) hidden.remove()
      const text = document.body.textContent
      assert.doesNotMatch(text, /모서리를 드래그해|모서리를 드래그하거나 손잡이|손잡이에 초점을 두고|방향키로 크기를 조절하세요\./, `${themeId}: 레이아웃별 크기 안내는 손잡이 설명 하나로`)
      assert.doesNotMatch(text, /로그인 없이 이 브라우저에 저장됩니다|흩어진 생각도/, `${themeId}: 하단 고정 안내`)
      assert.doesNotMatch(text, /make yourself at home|little by little|a quiet little place|MY LITTLE BOARD|MY SPACES|Personal Desktop/, `${themeId}: 장식 영문`)
      assert.equal(document.querySelectorAll('[data-slot="status"]').length, 1, `${themeId}: 저장 상태 안내 유지`)
    }
  } finally { await server.close() }
})
