import { useRef, useState } from 'react'
import { arrangeCustomLayout, GRID_COLUMNS, GRID_GAP, GRID_STEP, rowPixels } from '../../state/customLayout.js'
import { WIDGET_LABELS } from '../../state/widgetSizes.js'

export default function CustomWidget({ id, settings, editing, onChange, children }) {
  const card = useRef(null)
  const operation = useRef(null)
  const [announcement, setAnnouncement] = useState('')
  const item = settings.widgets[id]
  const { style } = item
  function update(initial, kind, dx, dy) {
    const start = initial.widgets[id]
    const next = arrangeCustomLayout(initial, id, kind === 'move' ? { x: start.x + dx, y: start.y + dy } : { w: start.w + dx, h: start.h + dy })
    onChange(next)
    const placed = next.widgets[id]
    setAnnouncement(`${WIDGET_LABELS[id]}: ${placed.x + 1}열 ${placed.y + 1}행, 너비 ${placed.w}열, 높이 ${placed.h}행`)
  }
  function cancel() {
    if (!operation.current) return
    onChange(operation.current.initial)
    operation.current = null
    setAnnouncement('조작을 취소했어요.')
  }
  function pointerDown(event) {
    const kind = event.currentTarget.dataset.operation
    if (event.button !== 0) return
    const grid = card.current.parentElement.getBoundingClientRect()
    operation.current = { initial: settings, kind, x: event.clientX, y: event.clientY, column: (grid.width + GRID_GAP) / GRID_COLUMNS, pointerId: event.pointerId }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.focus()
    event.preventDefault()
  }
  function pointerMove(event) {
    const start = operation.current
    if (!start || start.pointerId !== event.pointerId) return
    update(start.initial, start.kind, Math.round((event.clientX - start.x) / start.column), Math.round((event.clientY - start.y) / GRID_STEP))
  }
  function keyDown(event) {
    const kind = event.currentTarget.dataset.operation
    if (event.key === 'Escape') { event.preventDefault(); cancel(); return }
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    if (!direction) return
    event.preventDefault()
    if (!operation.current) operation.current = { initial: settings, kind }
    update(settings, kind, ...direction)
  }
  const handlers = {
    onPointerDown: pointerDown, onPointerMove: pointerMove,
    onPointerUp: () => { operation.current = null }, onPointerCancel: cancel, onLostPointerCapture: cancel,
    onKeyDown: keyDown, onBlur: () => { if (operation.current?.pointerId === undefined) operation.current = null },
  }
  return <section ref={card} className="custom-widget" data-widget-id={id} hidden={!item.visible}
    aria-label={WIDGET_LABELS[id]}
    style={{ gridColumn: `${item.x + 1} / span ${item.w}`, gridRow: `${item.y + 1} / span ${item.h}`, order: item.y * 12 + item.x,
      '--custom-height': `${rowPixels(item.h)}px`, '--custom-surface': style.background, '--custom-ink': style.color,
      background: style.background, color: style.color, borderColor: style.border ? style.borderColor : 'transparent', borderRadius: style.radius }}>
    <div className="custom-widget-bar">
      <h2>{WIDGET_LABELS[id]}</h2>
      {editing && <button type="button" className="custom-move" data-operation="move" aria-label={`${WIDGET_LABELS[id]} 이동`} aria-describedby="custom-grid-help" {...handlers}>↔ 이동</button>}
    </div>
    <div className="custom-widget-content" inert={editing}>{children}</div>
    {editing && <button type="button" className="custom-resize" data-operation="resize" aria-label={`${WIDGET_LABELS[id]} 크기 조절`} aria-describedby="custom-grid-help" {...handlers}>↘<span className="visually-hidden"> 크기 조절</span></button>}
    <span className="visually-hidden" role="status">{editing ? announcement : ''}</span>
  </section>
}
