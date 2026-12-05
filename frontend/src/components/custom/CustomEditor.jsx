import { useState } from 'react'
import { CUSTOM_WIDGET_IDS, contrastRatio, resetCustomLayout, setCustomVisibility } from '../../state/customLayout.js'
import { WIDGET_LABELS } from '../../state/widgetSizes.js'

export default function CustomEditor({ editor }) {
  const [selectedId, setSelectedId] = useState('clock')
  const { settings, change } = editor
  const widget = settings.widgets[selectedId]
  function styleChange(field, value) {
    change({ ...settings, widgets: { ...settings.widgets, [selectedId]: { ...widget, style: { ...widget.style, [field]: value } } } })
  }
  return <section className="custom-editor" aria-label="사용자 꾸미기 도구">
    <div className="custom-editor-heading">
      <div><h2>내 공간 꾸미기</h2><p>격자에 맞춰 배치하고, 적용하면 이 공간에 저장돼요.</p></div>
      <div className="custom-actions"><button type="button" onClick={editor.cancel}>취소</button><button type="button" className="primary" onClick={editor.apply} autoFocus>적용</button></div>
    </div>
    <p id="custom-grid-help">이동·크기 손잡이를 드래그하거나 방향키로 조절하세요. Escape는 현재 조작을 취소해요. 숨겨도 내용은 삭제되지 않아요.</p>
    <fieldset className="custom-visibility"><legend>표시할 위젯</legend>
      {CUSTOM_WIDGET_IDS.map((id) => <label key={id}><input type="checkbox" checked={settings.widgets[id].visible}
        onChange={(event) => change(setCustomVisibility(settings, id, event.target.checked))} />{WIDGET_LABELS[id]}</label>)}
    </fieldset>
    <div className="custom-style-fields">
      <label>페이지 배경색<input type="color" value={settings.background} onChange={(event) => change({ ...settings, background: event.target.value })} /></label>
      <label>스타일을 바꿀 위젯<select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>{CUSTOM_WIDGET_IDS.map((id) => <option key={id} value={id}>{WIDGET_LABELS[id]}</option>)}</select></label>
      <label>위젯 배경색<input type="color" value={widget.style.background} onChange={(event) => styleChange('background', event.target.value)} /></label>
      <label>본문 글자색<input type="color" value={widget.style.color} onChange={(event) => styleChange('color', event.target.value)} /></label>
      <label>테두리색<input type="color" value={widget.style.borderColor} onChange={(event) => styleChange('borderColor', event.target.value)} /></label>
      <label>모서리<select value={widget.style.radius} onChange={(event) => styleChange('radius', Number(event.target.value))}><option value="0">직각</option><option value="8">8px</option><option value="16">16px</option></select></label>
      <label className="custom-checkbox"><input type="checkbox" checked={widget.style.border} onChange={(event) => styleChange('border', event.target.checked)} />테두리 표시</label>
    </div>
    <div role="status" className="custom-contrast">{contrastRatio(widget.style.color, widget.style.background) < 4.5 && '글자와 배경의 대비가 낮아 읽기 어려울 수 있어요. 권장 대비는 4.5:1 이상이에요.'}</div>
    <div className="custom-actions">
      <button type="button" onClick={() => { if (window.confirm('배치·크기·표시 여부를 기본값으로 되돌릴까요? 내용과 스타일은 유지돼요.')) change(resetCustomLayout(settings)) }}>기본 배치로 복원</button>
      <button type="button" onClick={() => { if (window.confirm('페이지와 모든 위젯의 스타일을 기본값으로 되돌릴까요? 내용과 배치는 유지돼요.')) change(resetCustomLayout(settings, true)) }}>스타일 초기화</button>
      <span>{editor.dirty ? '적용하지 않은 변경이 있어요' : '변경 사항이 없어요'}</span>
    </div>
  </section>
}
