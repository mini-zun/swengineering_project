import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { WIDGET_LABELS } from '../../state/widgetSizes.js'
import { dragWidgetSize, keyboardWidgetSize, resizedWidgetSetting } from '../../lib/widgetResize.js'
import './ResizableWidget.css'
import { useThemeEditor } from '../editing/context.js'

// 크기는 속성만 바꾼다. key나 컴포넌트 종류를 바꾸지 않아 내부 편집·타이머 상태를 유지한다.
export default function ResizableWidget({ widgetId, contextId, size, limits, centered = false, onSizeChange, children }) {
  const editor = useThemeEditor()
  const editable = editor?.editing ?? false
  const placement = editor?.placement
  const home = useRef(null)
  const widgetStyle = editor?.draft.arrangement.styles[widgetId] ?? {}
  const hidden = editor?.draft.arrangement.hidden.includes(widgetId) ?? false
  const label = WIDGET_LABELS[widgetId]
  const helpId = useId()
  const element = useRef(null)
  const content = useRef(null)
  const handle = useRef(null)
  const interaction = useRef(null)
  const [preview, setPreview] = useState(null)
  const [scrollable, setScrollable] = useState(false)
  const live = editable && preview?.contextId === contextId && preview?.sessionKey === editor.sessionKey ? preview.size : null
  const dimensions = live ?? (typeof size === 'object' ? size : null)

  useLayoutEffect(() => {
    if (!placement) return
    const node = element.current, marker = home.current
    placement.widgets.set(widgetId, node)
    return () => {
      // React가 제거하기 전에 원래 부모로 되돌려 DOM 이동 뒤에도 소유 관계를 유지한다.
      marker.parentNode?.insertBefore(node, marker.nextSibling)
      placement.widgets.delete(widgetId)
    }
  }, [placement, widgetId, contextId])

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
    let parent = element.current.parentElement
    while (parent.parentElement && getComputedStyle(parent).display === 'contents') parent = parent.parentElement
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
    if (!editable) return
    if (!event.isPrimary || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    interaction.current = { contextId, sessionKey: editor.sessionKey, pointerId: event.pointerId,
      start: { ...measure(), x: event.clientX, y: event.clientY }, saved: size, moved: false }
  }
  function move(event) {
    if (!editable) { cancel(); return }
    const job = interaction.current
    if (!job || job.pointerId !== event.pointerId) return
    if (job.contextId !== contextId || job.sessionKey !== editor.sessionKey) { cancel(); return }
    job.moved ||= Math.abs(event.clientX - job.start.x) + Math.abs(event.clientY - job.start.y) > 2
    if (!job.moved) return
    setPreview({ contextId, sessionKey: editor.sessionKey, size: dragWidgetSize(job.start, { x: event.clientX, y: event.clientY }, limits, availableWidth(), centered) })
  }
  function finish(event) {
    const job = interaction.current
    if (!job || job.pointerId !== event.pointerId) return
    // 공간을 바꾼 뒤 도착한 포인터 이벤트는 새 공간에 저장하지 않는다.
    if (editable && job.contextId === contextId && job.sessionKey === editor.sessionKey && job.moved) {
      const displayed = dragWidgetSize(job.start, { x: event.clientX, y: event.clientY }, limits, availableWidth(), centered)
      const next = resizedWidgetSetting(job.saved, job.start, displayed)
      if (next) onSizeChange(next)
    }
    cancel()
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  function onKeyDown(event) {
    if (!editable) return
    if (interaction.current && (interaction.current.contextId !== contextId || interaction.current.sessionKey !== editor.sessionKey)) cancel()
    if (event.key === 'Escape' && interaction.current) { event.preventDefault(); cancel(); return }
    if (interaction.current) return
    const before = measure()
    const displayed = keyboardWidgetSize(before, event.key, event.shiftKey ? 50 : 10, limits, availableWidth())
    if (!displayed) return
    event.preventDefault()
    const next = resizedWidgetSetting(size, before, displayed)
    if (next) onSizeChange(next)
  }

  return <><span ref={home} hidden data-widget-home={widgetId} /><div ref={element} className={`widget resizable-widget widget-${widgetId}`}
    hidden={hidden} data-editable={editable} data-style-color={Boolean(widgetStyle.color)} data-style-background={Boolean(widgetStyle.background)}
    data-widget={widgetId} data-size={typeof size === 'string' ? size : typeof size.width === 'string' ? size.width : 'custom'} data-resizing={Boolean(live)}
    style={{ background: widgetStyle.background,
      borderColor: widgetStyle.borderColor, borderWidth: widgetStyle.border === undefined ? undefined : widgetStyle.border ? '1px' : '0px',
      borderStyle: widgetStyle.border === true ? 'solid' : undefined, borderRadius: widgetStyle.radius,
      '--edit-color': widgetStyle.color, '--edit-background': widgetStyle.background,
      '--widget-width': typeof dimensions?.width === 'number' ? `${dimensions.width}px` : undefined,
      '--widget-height': typeof dimensions?.height === 'number' ? `${dimensions.height}px` : undefined,
      '--widget-min-width': `${limits.minWidth}px`, '--widget-min-height': `${limits.minHeight}px`,
      '--widget-max-width': `${limits.maxWidth}px`, '--widget-max-height': `${limits.maxHeight}px` }}>
    <div ref={content} className="widget-content" inert={editable} role="region" aria-label={`${label} 내용`} tabIndex={scrollable ? 0 : undefined}>{children}</div>
    {editable && <button type="button" className="widget-move-handle" draggable aria-label={`${label} 이동`}
      onDragStart={(event) => { event.dataTransfer.setData('application/x-start-widget', widgetId); event.dataTransfer.effectAllowed = 'move' }}
      onKeyDown={(event) => { if (event.key === 'Escape') event.currentTarget.blur() }}>↔ 이동</button>}
    {/* 조작 줄을 따로 두지 않고 모서리에 겹쳐 둔다. 기본 크기 버튼은 마우스를 올리거나 초점이 들어올 때 보인다. */}
    {editable && <div className="widget-resize-tools">
      {live && <output className="widget-dimensions" aria-live="off">{live.width} × {live.height}</output>}
      {size !== 'm' && <button type="button" className="widget-size-reset" onClick={() => { if (!editable) return; cancel(); onSizeChange('m') }} aria-label={`${label} 기본 크기로`}>기본 크기</button>}
      <span id={helpId} className="visually-hidden">모서리를 드래그하거나 방향키로 크기를 조절하세요. Shift와 방향키는 50픽셀씩 조절해요. 드래그 중 Escape로 취소할 수 있어요.</span>
      <button ref={handle} type="button" className="widget-resize-handle" aria-label={`${label} 크기 조절`} aria-describedby={helpId}
        title={`${label} 크기 조절 · 드래그 또는 방향키`}
        onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={onKeyDown}>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 10.5 10.5 3M7 10.5l3.5-3.5" /></svg>
      </button>
    </div>}
  </div></>
}
