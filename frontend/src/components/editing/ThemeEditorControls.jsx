import { useEffect, useState } from 'react'
import { contrastRatio, defaultArrangement, moveWidget, THEME_REGIONS, WIDGET_IDS, widgetRegion } from '../../state/themeEditing.js'
import { WIDGET_LABELS } from '../../state/widgetSizes.js'
import { memoLabel } from '../../state/memos.js'
import SizeSelect from '../common/SizeSelect.jsx'
import './themeEditing.css'

function ColorField({ label, value, onChange }) {
  return <div className="theme-editor-color"><label><input type="checkbox" aria-label={`${label} 직접 지정`} checked={value !== undefined} onChange={(event) => onChange(event.target.checked ? '#ffffff' : undefined)} /> {label} 직접 지정</label>
    <span><input type="color" aria-label={label} disabled={value === undefined} value={value ?? '#ffffff'} onChange={(event) => onChange(event.target.value)} />
      <button type="button" disabled={!value} onClick={() => onChange(undefined)}>기본값</button></span>
    {!value && <small>테마 기본값 사용 중</small>}
  </div>
}

export default function ThemeEditorControls({ editor, space }) {
  const [selected, setSelected] = useState('clock')
  const [collapsed, setCollapsed] = useState(false)
  const [contrast, setContrast] = useState(null)
  const { draft, editing } = editor
  const { arrangement } = draft
  const region = widgetRegion(arrangement, selected)
  const order = arrangement.regions[region]
  const index = order.indexOf(selected)
  const style = arrangement.styles[selected] ?? {}
  useEffect(() => {
    if (!editing) return
    const node = document.querySelector(`[data-widget="${selected}"]`)
    const update = () => {
      const rgb = (value) => {
        const parts = value.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/)
        return parts ? `#${parts.slice(1).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}` : null
      }
      const fg = style.color ?? rgb(getComputedStyle(node).color)
      let bg = style.background ?? rgb(getComputedStyle(node).backgroundColor)
      let parent = node.parentElement
      while (!bg && parent) { bg = rgb(getComputedStyle(parent).backgroundColor); parent = parent.parentElement }
      setContrast(fg && bg ? contrastRatio(fg, bg) : null)
    }
    const frame = window.requestAnimationFrame(update)
    return () => window.cancelAnimationFrame(frame)
  }, [editing, selected, style.color, style.background])
  function updateStyle(key, value) {
    editor.change((current) => {
      const nextStyle = { ...current.arrangement.styles[selected], [key]: value }
      if (value === undefined) delete nextStyle[key]
      return { ...current, arrangement: { ...current.arrangement, styles: { ...current.arrangement.styles, [selected]: nextStyle } } }
    })
  }
  function move(regionId, targetIndex) { editor.change((current) => ({ ...current, arrangement: moveWidget(current.arrangement, selected, regionId, targetIndex) })) }
  function reset(kind) {
    if (!window.confirm(`${kind === 'layout' ? '배치와 표시 여부' : kind === 'sizes' ? '위젯·개별 메모 크기' : '위젯 스타일'}를 기본값으로 되돌릴까요? 내용은 유지돼요.`)) return
    editor.change((current) => {
      if (kind === 'layout') return { ...current, arrangement: { ...defaultArrangement(editor.themeId), styles: current.arrangement.styles } }
      if (kind === 'styles') return { ...current, arrangement: { ...current.arrangement, styles: {} } }
      return { ...current, sizes: Object.fromEntries(WIDGET_IDS.map((id) => [id, 'm'])), memoSizes: Object.fromEntries(Object.keys(current.memoSizes).map((id) => [id, 'm'])) }
    })
  }
  return <>
    <button type="button" className="theme-button theme-edit-button" data-edit-button aria-expanded={editing} onClick={editing ? () => setCollapsed(!collapsed) : () => { setCollapsed(false); editor.begin() }}>{editing ? '편집 중' : '편집'}</button>
    {editing && <aside className="theme-editor-panel" aria-labelledby="theme-editor-title">
      <div className="theme-editor-heading"><h2 id="theme-editor-title">화면 편집</h2><button type="button" onClick={() => setCollapsed(!collapsed)}>{collapsed ? '설정 펼치기' : '설정 접기'}</button></div>
      <div className="theme-editor-actions"><button type="button" onClick={editor.cancel}>취소</button><button type="button" className="primary" onClick={editor.apply} autoFocus>적용</button></div>
      {!collapsed && <>
        <p className="hint">이 테마의 배치와 스타일을 바꿔요. 이동 손잡이를 끌어 영역의 원하는 위치에 놓거나 아래 이동 버튼을 사용하세요. 크기 조절은 모서리 손잡이에서 할 수 있어요.</p>
        <fieldset className="theme-editor-visibility"><legend>표시할 위젯</legend>{WIDGET_IDS.map((id) => <label key={id}><input type="checkbox" checked={!arrangement.hidden.includes(id)} onChange={(event) => {
          const visible = event.target.checked
          editor.change((current) => ({ ...current, arrangement: { ...current.arrangement, hidden: visible ? current.arrangement.hidden.filter((key) => key !== id) : [...current.arrangement.hidden, id] } }))
        }} />{WIDGET_LABELS[id]}</label>)}</fieldset>
        <label>편집할 위젯<select aria-label="편집할 위젯" value={selected} onChange={(event) => setSelected(event.target.value)}>{WIDGET_IDS.map((id) => <option key={id} value={id}>{WIDGET_LABELS[id]}</option>)}</select></label>
        <label>배치 영역<select aria-label="배치 영역" value={region} onChange={(event) => move(event.target.value)}>{THEME_REGIONS[editor.themeId].map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <div className="theme-editor-actions"><button type="button" disabled={!index} onClick={() => move(region, index - 1)}>앞으로 이동</button><button type="button" disabled={index === order.length - 1} onClick={() => move(region, index + 1)}>뒤로 이동</button></div>
        <p className="hint" role="status">{WIDGET_LABELS[selected]} · {THEME_REGIONS[editor.themeId].find(([id]) => id === region)[1]} · {index + 1}번째</p>
        <ColorField label="위젯 배경색" value={style.background} onChange={(value) => updateStyle('background', value)} />
        <ColorField label="본문 글자색" value={style.color} onChange={(value) => updateStyle('color', value)} />
        <ColorField label="테두리색" value={style.borderColor} onChange={(value) => updateStyle('borderColor', value)} />
        <label>테두리<select aria-label="테두리" value={style.border === undefined ? 'default' : String(style.border)} onChange={(event) => updateStyle('border', event.target.value === 'default' ? undefined : event.target.value === 'true')}><option value="default">테마 기본값</option><option value="true">표시</option><option value="false">숨김</option></select></label>
        <label>모서리<select aria-label="모서리" value={style.radius ?? 'default'} onChange={(event) => updateStyle('radius', event.target.value === 'default' ? undefined : Number(event.target.value))}><option value="default">테마 기본값</option><option value="0">직각</option><option value="8">8px</option><option value="16">16px</option></select></label>
        <p className="theme-editor-contrast" role="status">{contrast !== null && contrast < 4.5 ? '본문과 배경의 대비가 낮아요. 4.5:1 이상을 권장해요.' : ''}</p>
        {selected === 'memos' && <fieldset><legend>개별 메모 크기</legend>{space.memos.length ? space.memos.map((memo, i) => <SizeSelect key={memo.id} label={`${memoLabel(memo, i)} 크기`} value={draft.memoSizes[memo.id] ?? 'm'} onChange={(size) => editor.change((current) => ({ ...current, memoSizes: { ...current.memoSizes, [memo.id]: size } }))} />) : <p className="hint">아직 메모가 없어요.</p>}</fieldset>}
        <div className="theme-editor-actions"><button type="button" onClick={() => reset('layout')}>배치 복원</button><button type="button" onClick={() => reset('sizes')}>크기 복원</button><button type="button" onClick={() => reset('styles')}>스타일 초기화</button></div>
        <p className="hint" role="status">{editor.dirty ? '적용하지 않은 변경이 있어요.' : '변경 사항이 없어요.'}</p>
      </>}
    </aside>}
  </>
}
