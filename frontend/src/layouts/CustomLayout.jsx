import CustomEditor from '../components/custom/CustomEditor.jsx'
import CustomWidget from '../components/custom/CustomWidget.jsx'
import { CUSTOM_WIDGET_IDS, defaultCustomLayout } from '../state/customLayout.js'
import './CustomLayout.css'

export default function CustomLayout({ tabs, themeControl, quote, space, status, slots = {}, customEditor }) {
  const settings = customEditor?.settings ?? defaultCustomLayout()
  const editing = customEditor?.editing ?? false
  return <div className="custom-layout" data-editing={editing} style={{ background: settings.background }}>
    <a className="skip-link" href="#main">본문으로 이동</a>
    <header className="custom-header"><a className="custom-brand" href="#main">Start<span>나만의 공간</span></a>{themeControl}</header>
    <div className="custom-navigation">{tabs}</div>
    <main id="main" tabIndex={-1} aria-label={`${space.name} 공간`}>
      <div className="custom-title"><div><p>사용자 꾸미기</p><h1>{space.name}</h1></div>
        {!editing && <button type="button" className="custom-edit-button" onClick={customEditor?.begin}>꾸미기</button>}
      </div>
      {editing && <CustomEditor editor={customEditor} />}
      <div className="custom-canvas-scroll" role="region" aria-label="위젯 배치" tabIndex={0}>
        <div className="custom-grid">
          {CUSTOM_WIDGET_IDS.map((id) => <CustomWidget key={id} id={id} settings={settings} editing={editing} onChange={customEditor?.change}>
            {id === 'quote' ? quote : slots[id]}
          </CustomWidget>)}
        </div>
      </div>
      {!CUSTOM_WIDGET_IDS.some((id) => settings.widgets[id].visible) && <p className="custom-empty">표시 중인 위젯이 없어요. 꾸미기에서 원하는 위젯을 다시 표시할 수 있어요.</p>}
    </main>
    <footer className="custom-footer">{status}</footer>
  </div>
}
