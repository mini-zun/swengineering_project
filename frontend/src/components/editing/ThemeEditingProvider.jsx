import { useLayoutEffect, useState } from 'react'
import { ThemeEditingContext } from './context.js'

export default function ThemeEditingProvider({ editor, children }) {
  const [placement] = useState(() => ({ widgets: new Map(), regions: new Map() }))
  useLayoutEffect(() => {
    const focused = document.activeElement
    for (const [regionId, ids] of Object.entries(editor.draft.arrangement.regions)) {
      const region = placement.regions.get(regionId)
      if (!region) continue
      // 노드를 다시 만들지 않고 이동한다. React의 자식 상태·입력·자동 저장 예약을 유지한다.
      let reference = region
      for (const id of [...ids].reverse()) {
        const widget = placement.widgets.get(id)
        if (widget) {
          if (widget.parentNode !== region.parentNode || widget.nextSibling !== reference) region.parentNode.insertBefore(widget, reference)
          reference = widget
        }
      }
    }
    if (focused?.isConnected && !focused.closest('[hidden], [inert]') && document.activeElement !== focused) focused.focus({ preventScroll: true })
  }, [editor.draft.arrangement, placement])
  return <ThemeEditingContext.Provider value={{ ...editor, placement }}>{children}</ThemeEditingContext.Provider>
}
