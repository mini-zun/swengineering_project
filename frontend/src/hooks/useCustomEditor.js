import { useEffect, useState } from 'react'
import { customLayout, setCustomLayout } from '../state/customLayout.js'

export function useCustomEditor(data, commit) {
  const [draft, setDraft] = useState(null)
  const active = draft?.spaceId === data?.activeSpaceId ? draft : null
  const dirty = Boolean(active && JSON.stringify(active.settings) !== JSON.stringify(active.initial))
  useEffect(() => {
    if (!dirty) return
    const warn = (event) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function finish() {
    setDraft(null)
    queueMicrotask(() => document.querySelector('.custom-edit-button')?.focus())
  }
  return {
    editing: Boolean(active), dirty, settings: active?.settings ?? (data ? customLayout(data, data.activeSpaceId) : null),
    begin() {
      const settings = customLayout(data, data.activeSpaceId)
      setDraft({ spaceId: data.activeSpaceId, initial: settings, settings })
    },
    change(settings) { setDraft((current) => current ? { ...current, settings } : current) },
    cancel: finish,
    apply() {
      if (!active) return
      // 마지막 스냅샷 전체가 아니라 편집 설정만 최신 콘텐츠에 합친다.
      const result = commit((current) => setCustomLayout(current, active.spaceId, active.settings))
      finish()
      return result
    },
    canLeave() {
      return !dirty || window.confirm('적용하지 않은 꾸미기 변경을 버리고 이동할까요?')
    },
    discard() { setDraft(null) },
  }
}
