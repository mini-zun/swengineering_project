import { useEffect, useState } from 'react'
import { applyThemeEditing, editingSnapshot } from '../state/themeEditing.js'

export function useThemeEditing(data, themeId, commit) {
  const [session, setSession] = useState(null)
  const active = session?.spaceId === data?.activeSpaceId && session?.themeId === themeId ? session : null
  const dirty = Boolean(active && JSON.stringify(active.draft) !== JSON.stringify(active.initial))
  useEffect(() => {
    if (!dirty) return
    const warn = (event) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function close() {
    setSession(null)
    queueMicrotask(() => document.querySelector('[data-edit-button]')?.focus())
  }
  return {
    editing: Boolean(active), dirty, themeId, sessionKey: active?.initial,
    draft: active?.draft ?? (data && themeId ? editingSnapshot(data, data.activeSpaceId, themeId) : null),
    begin() {
      const initial = editingSnapshot(data, data.activeSpaceId, themeId)
      setSession({ spaceId: data.activeSpaceId, themeId, initial, draft: initial })
    },
    change(update) { setSession((current) => current ? { ...current, draft: typeof update === 'function' ? update(current.draft) : update } : current) },
    apply() {
      if (!active) return
      const result = commit((current) => applyThemeEditing(current, active.spaceId, active.themeId, active.draft))
      close()
      return result
    },
    cancel: close,
    canLeave() { return !dirty || window.confirm('적용하지 않은 화면 편집을 버리고 이동할까요?') },
    discard() { setSession(null) },
  }
}
