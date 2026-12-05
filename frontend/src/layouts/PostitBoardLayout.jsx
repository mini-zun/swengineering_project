import { cloneElement } from 'react'
import './BasicLayout.css'
import './PostitBoardLayout.css'
import ResizableWidget from '../components/common/ResizableWidget.jsx'
import WidgetRegion from '../components/editing/WidgetRegion.jsx'

const LIMITS = {
  clock: { minWidth: 220, minHeight: 86, maxWidth: 600, maxHeight: 140 },
  quote: { minWidth: 240, minHeight: 110, maxWidth: 1600, maxHeight: 900 },
  todos: { minWidth: 280, minHeight: 260, maxWidth: 1400, maxHeight: 1200 },
  memos: { minWidth: 280, minHeight: 280, maxWidth: 1400, maxHeight: 1200 },
  dday: { minWidth: 220, minHeight: 240, maxWidth: 1400, maxHeight: 1200 },
  links: { minWidth: 280, minHeight: 200, maxWidth: 1600, maxHeight: 1200 },
  timer: { minWidth: 280, minHeight: 260, maxWidth: 1600, maxHeight: 1200 },
  calendar: { minWidth: 280, minHeight: 320, maxWidth: 1400, maxHeight: 1200 },
}

// 내용·저장은 App의 공통 slot에 맡기고 정해진 흐름 안에서 크기만 조절한다.
export default function PostitBoardLayout({ tabs, themeControl, quote, space, status, slots = {}, widgetSizes = {}, onWidgetSizeChange, themeId = 'postit-board' }) {
  function widget(id, content) {
    return <ResizableWidget widgetId={id} size={widgetSizes[id] ?? 'm'}
      contextId={`${space.id}:${themeId}`} limits={LIMITS[id]}
      onSizeChange={(size) => onWidgetSizeChange(id, size)}>{content}</ResizableWidget>
  }
  const clock = slots.clock && cloneElement(slots.clock, { variant: 'compact', hour12: true })
  const calendar = slots.calendar && cloneElement(slots.calendar, { variant: 'month' })

  return <div className="basic-layout postit-board-layout">
    <a className="skip-link" href="#main">본문으로 이동</a>
    <header className="pb-header" aria-label="오늘의 문구와 시간">
      <WidgetRegion id="quote" className="widget-region-contents">{widget('quote', quote)}</WidgetRegion>
      <div className="pb-header-tools">{themeControl}<WidgetRegion id="header" className="widget-region-contents">{widget('clock', clock)}</WidgetRegion></div>
    </header>
    <div className="pb-navigation">{tabs}</div>
    <main id="main" tabIndex={-1} aria-label={`${space.name} 공간`}>
      <h1 className="visually-hidden">{space.name} 포스트잇 보드</h1>
      <WidgetRegion id="links" as="section" className="pb-shortcuts" aria-label="바로가기" data-default-size={(widgetSizes.links ?? 'm') === 'm'}>
        {widget('links', slots.links)}
      </WidgetRegion>
      <div className="pb-upper">
        <WidgetRegion id="todos" className="pb-column">{widget('todos', slots.todos)}</WidgetRegion>
        <div className="pb-notes">
          <WidgetRegion id="memos" className="pb-column">{widget('memos', slots.memos)}</WidgetRegion>
          <WidgetRegion id="dday" className="pb-column">{widget('dday', slots.dday)}</WidgetRegion>
        </div>
      </div>
      <div className="pb-lower">
        <WidgetRegion id="lower" className="pb-column">{widget('timer', slots.timer)}</WidgetRegion>
      </div>
      <WidgetRegion id="dates" as="section" className="pb-support" aria-label="날짜 조회">
        {widget('calendar', calendar)}
      </WidgetRegion>
    </main>
    <footer className="app-footer">{status}</footer>
  </div>
}
