import { formatDateLabel, fromDateKey, WEEKDAY_LABELS } from '../../lib/date.js'

// 표시 전용. 이번 주 7일을 한 줄로 그리고 오늘을 강조한다.
export default function CalendarWeek({ todayKey, days, selectedDate = null, onSelectDate }) {
  return <ol className="calendar-week" aria-label={selectedDate ? '선택일이 속한 주' : '이번 주'}>
    {days.map((cell) => {
      const isToday = cell.key === todayKey
      return <li key={cell.key} className={['calendar-week-day', isToday && 'is-today', cell.key === selectedDate && 'is-selected', (cell.weekday === 0 || cell.weekday === 6) && 'is-weekend'].filter(Boolean).join(' ')}
        aria-current={isToday ? 'date' : undefined}>
        {onSelectDate && <button type="button" className="calendar-week-select" aria-label={`${formatDateLabel(fromDateKey(cell.key))}${isToday ? ' · 오늘' : ''}`} aria-pressed={cell.key === selectedDate} onClick={() => onSelectDate(cell.key)}><span aria-hidden="true">{WEEKDAY_LABELS[cell.weekday]} {cell.day}</span></button>}
        <time hidden={Boolean(onSelectDate)} dateTime={cell.key} aria-label={formatDateLabel(fromDateKey(cell.key))}>
          <span className="calendar-week-label" aria-hidden="true">{WEEKDAY_LABELS[cell.weekday]}</span>
          <span className="calendar-week-number" aria-hidden="true">{cell.day}</span>
        </time>
      </li>
    })}
  </ol>
}
