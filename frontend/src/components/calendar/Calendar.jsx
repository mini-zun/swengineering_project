import { useRef, useState } from 'react'
import { useCalendarView } from '../../hooks/useCalendarView.js'
import { weekdayLabels, WEEK_START, getWeekDates, fromDateKey } from '../../lib/date.js'
import CalendarMonth from './CalendarMonth.jsx'
import CalendarWeek from './CalendarWeek.jsx'
import './Calendar.css'

// variant: full(월간 + 이번 주, 기본) | month | week | mini
// 위치·너비는 레이아웃 슬롯이 정하고, 색·크기는 Calendar.css의 --calendar-* 변수로 바꾼다.
export default function Calendar({ todayKey, variant = 'full', title = '달력', weekStart = WEEK_START, selectedDate = null, onSelectDate, onClearDate, allowViewSwitch = false }) {
  const container = useRef(null)
  const calendar = useCalendarView(todayKey, { weekStart, initialDateKey: selectedDate })
  const [viewMode, setViewMode] = useState('week')
  const displayedVariant = allowViewSwitch ? viewMode : variant
  const showMonth = displayedVariant !== 'week'
  const showWeek = displayedVariant === 'full' || displayedVariant === 'week'
  function goToday() { calendar.goToday(); onSelectDate?.(todayKey) }
  function clearDate() { onClearDate?.(); container.current?.focus() }
  return <div ref={container} tabIndex={-1} className={`calendar calendar--${displayedVariant}`}>
    {title && <h2 className="calendar-heading">{title}</h2>}
    {allowViewSwitch && <div className="calendar-view-switch" role="group" aria-label="달력 보기">
      <button type="button" aria-pressed={viewMode === 'week'} onClick={() => setViewMode('week')}>주간</button>
      <button type="button" aria-pressed={viewMode === 'month'} onClick={() => { if (selectedDate) calendar.goDate(selectedDate); setViewMode('month') }}>월간</button>
    </div>}
    {showWeek && !showMonth && onSelectDate && <button type="button" className="calendar-today-button" aria-label="오늘 날짜의 할 일 보기" title="오늘 날짜를 선택하고 오늘 기한의 할 일을 조회합니다." onClick={goToday} disabled={selectedDate === todayKey}>오늘</button>}
    {showWeek && <CalendarWeek todayKey={todayKey} days={selectedDate ? getWeekDates(fromDateKey(selectedDate), weekStart) : calendar.thisWeek} selectedDate={selectedDate} onSelectDate={onSelectDate} />}
    {showMonth && <div className="calendar-card">
      <CalendarMonth todayKey={todayKey} view={calendar.view} weeks={calendar.weeks} labels={weekdayLabels(weekStart)}
        selectedDate={selectedDate} onSelectDate={onSelectDate} isCurrentMonth={calendar.isCurrentMonth} onPrevious={calendar.previous} onNext={calendar.next} onToday={goToday}
        compact={displayedVariant === 'mini'} />
    </div>}
    {onSelectDate && <div className="calendar-selection">
      <span role="status">{selectedDate ? `선택일 ${selectedDate}` : '전체 날짜'}</span>
      {selectedDate && <button type="button" onClick={clearDate}>전체 날짜 보기</button>}
    </div>}
  </div>
}
