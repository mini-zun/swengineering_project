import { useEffect, useId, useRef, useState } from 'react'
import { WIDGET_LABELS } from '../../state/widgetSizes.js'
import { dragWidgetSize, keyboardWidgetSize, resizedWidgetSetting } from '../../lib/widgetResize.js'
import './ResizableWidget.css'

// 크기는 속성만 바꾼다. key나 컴포넌트 종류를 바꾸지 않아 내부 편집·타이머 상태를 유지한다.
export default function ResizableWidget({ widgetId, contextId, size, limits, centered = false, onSizeChange, children }) {
  const label = WIDGET_LABELS[widgetId]
  const helpId = useId()
  const element = useRef(null)
  const content = useRef(null)
  const handle = useRef(null)
  const interaction = useRef(null)
  const [preview, setPreview] = useState(null)
  const [scrollable, setScrollable] = useState(false)
  const live = preview?.contextId === contextId ? preview.size : null
  const dimensions = live ?? (typeof size === 'object' ? size : null)

  useEffect(() => {
    const node = content.current
    function update() {
      const style = getComputedStyle(node)
      setScrollable((/auto|scroll/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) ||
        (/auto|scroll/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1))
    }
    const resize = new ResizeObserver(update)
    function observe() {
      resize.disconnect()
      resize.observe(node)
      for (const child of node.children) resize.observe(child)
    }
    const mutation = new MutationObserver(() => { observe(); update() })
    observe()
    mutation.observe(node, { childList: true, subtree: true, characterData: true, attributes: true })
    return () => { resize.disconnect(); mutation.disconnect() }
  }, [])

  function availableWidth() {
    const parent = element.current.parentElement
    const style = getComputedStyle(parent)
    return Math.max(1, parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))
  }
  function measure() {
    const rect = element.current.getBoundingClientRect()
    return { width: rect.width, height: rect.height }
  }
  function cancel() {
    const job = interaction.current
    interaction.current = null
    if (job && handle.current?.hasPointerCapture(job.pointerId)) handle.current.releasePointerCapture(job.pointerId)
    setPreview(null)
  }
  function start(event) {
    if (!event.isPrimary || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    interaction.current = { contextId, pointerId: event.pointerId,
      start: { ...measure(), x: event.clientX, y: event.clientY }, saved: size, moved: false }
  }
  function move(event) {
    const job = interaction.current
    if (!job || job.pointerId !== event.pointerId) return
    if (job.contextId !== contextId) { cancel(); return }
    job.moved ||= Math.abs(event.clientX - job.start.x) + Math.abs(event.clientY - job.start.y) > 2
    if (!job.moved) return
    setPreview({ contextId, size: dragWidgetSize(job.start, { x: event.clientX, y: event.clientY }, limits, availableWidth(), centered) })
  }
  function finish(event) {
    const job = interaction.current
    if (!job || job.pointerId !== event.pointerId) return
    // 공간을 바꾼 뒤 도착한 포인터 이벤트는 새 공간에 저장하지 않는다.
    if (job.contextId === contextId && job.moved) {
      const displayed = dragWidgetSize(job.start, { x: event.clientX, y: event.clientY }, limits, availableWidth(), centered)
      const next = resizedWidgetSetting(job.saved, job.start, displayed)
      if (next) onSizeChange(next)
    }
    cancel()
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  function onKeyDown(event) {
    if (event.key === 'Escape' && interaction.current) { event.preventDefault(); cancel(); return }
    if (interaction.current) return
    const before = measure()
    const displayed = keyboardWidgetSize(before, event.key, event.shiftKey ? 50 : 10, limits, availableWidth())
    if (!displayed) return
    event.preventDefault()
    const next = resizedWidgetSetting(size, before, displayed)
    if (next) onSizeChange(next)
  }

  return <div ref={element} className={`widget resizable-widget widget-${widgetId}`}
    data-widget={widgetId} data-size={typeof size === 'string' ? size : typeof size.width === 'string' ? size.width : 'custom'} data-resizing={Boolean(live)}
    style={{ '--widget-width': typeof dimensions?.width === 'number' ? `${dimensions.width}px` : undefined,
      '--widget-height': typeof dimensions?.height === 'number' ? `${dimensions.height}px` : undefined,
      '--widget-min-width': `${limits.minWidth}px`, '--widget-min-height': `${limits.minHeight}px`,
      '--widget-max-width': `${limits.maxWidth}px`, '--widget-max-height': `${limits.maxHeight}px` }}>
    <div ref={content} className="widget-content" role="region" aria-label={`${label} 내용`} tabIndex={scrollable ? 0 : undefined}>{children}</div>
    {/* 조작 줄을 따로 두지 않고 모서리에 겹쳐 둔다. 기본 크기 버튼은 마우스를 올리거나 초점이 들어올 때 보인다. */}
    <div className="widget-resize-tools">
      {live && <output className="widget-dimensions" aria-live="off">{live.width} × {live.height}</output>}
      {size !== 'm' && <button type="button" className="widget-size-reset" onClick={() => { cancel(); onSizeChange('m') }} aria-label={`${label} 기본 크기로`}>기본 크기</button>}
      <span id={helpId} className="visually-hidden">모서리를 드래그하거나 방향키로 크기를 조절하세요. Shift와 방향키는 50픽셀씩 조절해요. 드래그 중 Escape로 취소할 수 있어요.</span>
      <button ref={handle} type="button" className="widget-resize-handle" aria-label={`${label} 크기 조절`} aria-describedby={helpId}
        title={`${label} 크기 조절 · 드래그 또는 방향키`}
        onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={onKeyDown}>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 10.5 10.5 3M7 10.5l3.5-3.5" /></svg>
      </button>
    </div>
  </div>
}
