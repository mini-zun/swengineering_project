import { cloneElement } from 'react'
import './BasicLayout.css'
import './MemoBoardLayout.css'
import ResizableWidget from '../components/common/ResizableWidget.jsx'
import WidgetRegion from '../components/editing/WidgetRegion.jsx'

const LIMITS = {
  clock: { minWidth: 220, minHeight: 76, maxWidth: 600, maxHeight: 160 },
  quote: { minWidth: 240, minHeight: 140, maxWidth: 1400, maxHeight: 900 },
  links: { minWidth: 260, minHeight: 260, maxWidth: 1400, maxHeight: 1200 },
  todos: { minWidth: 280, minHeight: 260, maxWidth: 1400, maxHeight: 1200 },
  memos: { minWidth: 280, minHeight: 300, maxWidth: 1400, maxHeight: 1200 },
  calendar: { minWidth: 280, minHeight: 130, maxWidth: 1400, maxHeight: 600 },
  timer: { minWidth: 280, minHeight: 260, maxWidth: 1400, maxHeight: 1200 },
  dday: { minWidth: 260, minHeight: 180, maxWidth: 1400, maxHeight: 1200 },
}

// 종이와 장식은 표시만 담당하고 내용·저장·조작은 공통 slot을 사용한다.
export default function MemoBoardLayout({ tabs, themeControl, quote, space, status, slots = {}, widgetSizes = {}, onWidgetSizeChange, themeId = 'memo-board' }) {
  function widget(id, content) {
    return <ResizableWidget widgetId={id} size={widgetSizes[id] ?? 'm'} contextId={`${space.id}:${themeId}`}
      limits={LIMITS[id]} onSizeChange={(size) => onWidgetSizeChange(id, size)}>{content}</ResizableWidget>
  }
  const clock = slots.clock && cloneElement(slots.clock, { variant: 'compact' })
  // SCRUM-53: 감성과 같은 주간/월간 전환. 공통 달력 한 인스턴스가 선택일을 공유한다.
  const week = slots.calendar && cloneElement(slots.calendar, { variant: 'week', title: '날짜 조회', allowViewSwitch: true })
  return <div className="basic-layout memo-board-layout">
    <a className="skip-link" href="#main">본문으로 이동</a>
    <header className="mb-header"><a className="mb-brand" href="#main">start.</a><span>오늘을 붙여두는 곳</span>
      <div className="mb-header-tools"><WidgetRegion id="header" className="widget-region-contents">{widget('clock', clock)}</WidgetRegion>{themeControl}</div></header>
    <main id="main" className="mb-board" tabIndex={-1} aria-label={`${space.name} 공간`}>
      <div className="mb-board-top">
        <div className="mb-space-paper"><p>나의 작은 보드</p><h1>{space.name}</h1><span>나에게 필요한 것들을 한곳에.</span></div>
        <div className="mb-tabs">{tabs}</div>
      </div>
      <div className="mb-columns">
        <WidgetRegion id="left" className="mb-column mb-links-column">{widget('links', slots.links)}</WidgetRegion>
        <WidgetRegion id="middle" className="mb-column mb-todos-column">{widget('todos', slots.todos)}</WidgetRegion>
        <WidgetRegion id="right" className="mb-column mb-memos-column">{widget('memos', slots.memos)}</WidgetRegion>
      </div>
      <WidgetRegion id="dates" className="mb-week-row">{widget('calendar', week)}{widget('quote', quote)}</WidgetRegion>
      <WidgetRegion id="support" className="mb-support">{widget('timer', slots.timer)}{widget('dday', slots.dday)}</WidgetRegion>
      <footer className="app-footer">{status}</footer>
    </main>
  </div>
}
