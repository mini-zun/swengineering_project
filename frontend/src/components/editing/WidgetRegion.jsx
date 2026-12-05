import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useThemeEditor } from './context.js'
import { moveWidget, THEME_REGIONS, WIDGET_IDS } from '../../state/themeEditing.js'

export default function WidgetRegion({ id, as: Tag = 'div', children, ...props }) {
  const editor = useThemeEditor()
  const placement = editor?.placement
  const anchor = useRef(null)
  const [over, setOver] = useState(false)
  useEffect(() => {
    const reset = () => setOver(false)
    window.addEventListener('dragend', reset)
    window.addEventListener('drop', reset)
    return () => { window.removeEventListener('dragend', reset); window.removeEventListener('drop', reset) }
  }, [])
  useLayoutEffect(() => {
    if (!placement) return
    placement.regions.set(id, anchor.current)
    return () => { placement.regions.delete(id) }
  }, [placement, id])
  const ids = editor?.draft.arrangement.regions[id] ?? []
  const visible = ids.filter((widgetId) => !editor?.draft.arrangement.hidden.includes(widgetId))
  const label = THEME_REGIONS[editor?.themeId]?.find(([key]) => key === id)?.[1] ?? id
  return <Tag {...props} data-widget-region={id} data-region-empty={editor ? !visible.length : undefined} data-region-over={over}
    onDragOver={(event) => {
      if (!editor?.editing || !event.dataTransfer.types.includes('application/x-start-widget')) return
      event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setOver(true)
    }} onDragLeave={() => setOver(false)}
    onDrop={(event) => {
      setOver(false)
      if (!editor?.editing) return
      const widgetId = event.dataTransfer.getData('application/x-start-widget')
      if (!WIDGET_IDS.includes(widgetId)) return
      event.preventDefault(); event.stopPropagation()
      const target = event.target.closest('[data-widget]')
      const targetId = target?.dataset.widget
      const index = targetId && ids.includes(targetId) ? ids.indexOf(targetId) + (event.clientY > target.getBoundingClientRect().top + target.getBoundingClientRect().height / 2 ? 1 : 0) : ids.length
      const adjusted = ids.indexOf(widgetId) >= 0 && ids.indexOf(widgetId) < index ? index - 1 : index
      editor.change((draft) => ({ ...draft, arrangement: moveWidget(draft.arrangement, widgetId, id, adjusted) }))
    }}>
    <span ref={anchor} hidden data-region-anchor={id} />
    {editor?.editing && <div className="widget-region-label">{label} · 여기에 놓기</div>}
    {children}
  </Tag>
}
