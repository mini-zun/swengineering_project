import { useEffect, useEffectEvent, useRef, useState } from 'react'
import SpaceTabs from './components/spaces/SpaceTabs.jsx'
import Quote from './components/quote/Quote.jsx'
import { useQuotes } from './hooks/useQuotes.js'
import Clock from './components/clock/Clock.jsx'
import Calendar from './components/calendar/Calendar.jsx'
import { useToday } from './hooks/useToday.js'
import MemoWidget from './components/memos/MemoWidget.jsx'
import { useMemos } from './hooks/useMemos.js'
import { memoLayout } from './state/memos.js'
import { DEFAULT_THEME_ID, setSpaceTheme } from './state/themes.js'
import { themeName, themeOptions } from './themes/catalog.js'
import { AVAILABLE_THEME_IDS, THEME_RENDERERS } from './themes/renderers.js'
import { ThemeButton, ThemeDialog } from './components/themes/ThemePicker.jsx'
import { createSpace, renameSpace, deleteSpace } from './state/spaces.js'
import DdayWidget from './components/dday/DdayWidget.jsx'
import { addDday, updateDday, deleteDday, ddaysOf } from './state/ddays.js'
import { loadData, saveData } from './storage/storage.js'
import { SiteLinks } from './components/links/SiteLinks.jsx'
import { TodoList } from './components/todos/TodoList.jsx'
import { FocusTimer } from './components/timer/FocusTimer.jsx'
import { changeProductivity, focusState } from './state/productivity.js'
import { FOCUS_CHECKPOINT_INTERVAL_MS } from './lib/productivity.js'
import { useThemeEditing } from './hooks/useThemeEditing.js'
import ThemeEditingProvider from './components/editing/ThemeEditingProvider.jsx'
import ThemeEditorControls from './components/editing/ThemeEditorControls.jsx'

function initialize() {
  const result = loadData()
  return { ...result, recovery: result.data?.focus?.activeSession?.status === 'running'
    ? { checkpoint: result.data.focus.checkpoint } : null,
  status: result.error ? 'error' : result.fresh || result.migrated ? 'new' : 'saved' }
}

export default function App() {
  const [session, setSession] = useState(initialize)
  // 오늘 날짜는 여기서 한 번만 구해 시계·달력·디데이에 같은 값을 내려준다.
  const todayKey = useToday()
  const data = session.data
  const focus = data ? focusState(data) : null
  // 저장된 선택값과 실제 표시 테마를 구분한다. 화면이 아직 없는 테마를 고른 공간은 기본 디자인으로 보여 주고,
  // 그동안의 크기·메모 보기 변경은 표시 중인 테마의 설정에 쓴다.
  const themes = data ? themeOptions(data, data.activeSpaceId, AVAILABLE_THEME_IDS) : null
  const themeId = themes?.displayedId
  const [dateFilter, setDateFilter] = useState(null)
  const selectedDate = dateFilter && dateFilter.spaceId === data?.activeSpaceId ? dateFilter.date : null
  const [themeDialogOpen, setThemeDialogOpen] = useState(false)
  const linkInput = useRef(null)
  const todoInput = useRef(null)
  // 테마별 CSS가 자기 범위에만 적용되도록 표시 중인 테마 ID를 문서에 알린다.
  useEffect(() => {
    if (!themeId) return
    document.documentElement.dataset.theme = themeId
    return () => { delete document.documentElement.dataset.theme }
  }, [themeId])
  // 자동 저장처럼 렌더 사이에 일어나는 변경이 서로 덮어쓰지 않도록 가장 최근 데이터를 따로 들고 있는다.
  const latest = useRef(session.data)
  useEffect(() => { latest.current = session.data }, [session.data])
  const memos = useMemos(commit, themeId, data)
  const quotes = useQuotes(commit)
  const editor = useThemeEditing(data, themeId, commit)
  useEffect(() => {
    if (session.status !== 'new') return
    // StrictMode 재실행이나 첫 입력 시 이전 저장 예약을 취소한다.
    const timer = setTimeout(() => {
      const result = saveData(session.data)
      setSession({ ...session, status: result.error ? 'failed' : 'saved', saveError: result.error })
    }, 0)
    return () => clearTimeout(timer)
  }, [session])
  // next는 새 데이터 또는 최신 데이터를 받아 새 데이터를 돌려주는 함수다.
  function commit(next) {
    if (!latest.current) return { error: '원본 보호를 위해 저장을 중단했어요. 데이터를 다시 불러와 주세요.' }
    const nextData = typeof next === 'function' ? next(latest.current) : next
    latest.current = nextData
    // 저장 실패 시에도 최신 입력을 메모리에 유지해 재시도한다.
    const result = saveData(nextData)
    setSession((current) => ({ ...current, data: nextData, error: null, status: result.error ? 'failed' : 'saved', saveError: result.error }))
    if (!result.error) {
      memos.markSaved(nextData)
      quotes.markSaved(nextData)
    }
    return result
  }
  function dispatch(action) {
    return commit((current) => changeProductivity(current, action))
  }
  const checkpoint = useEffectEvent(() => {
    commit((current) => ({ ...current, focus: { ...focusState(current), checkpoint: Date.now() } }))
  })
  const running = focus?.activeSession?.status === 'running' && !session.recovery
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => checkpoint(), FOCUS_CHECKPOINT_INTERVAL_MS)
    const onHidden = () => { if (document.visibilityState === 'hidden') checkpoint() }
    const onPageHide = () => checkpoint()
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [running])
  if (session.error) return <main className="recovery"><h1>저장한 데이터를 불러오지 못했어요</h1>
    <p role="alert">{session.error}</p><p>원본 보호를 위해 편집과 자동 저장을 멈췄어요. 기존 데이터는 변경하지 않았어요.</p>
    <button onClick={() => setSession(initialize())}>다시 불러오기</button></main>
  const activeSpace = data.spaces.find((space) => space.id === data.activeSpaceId)
  const Layout = THEME_RENDERERS[themeId]
  return <><ThemeEditingProvider editor={editor}><Layout space={activeSpace} themeId={themeId}
    themeControl={<><ThemeButton themeName={themeName(themeId)} onOpen={() => setThemeDialogOpen(true)} /><ThemeEditorControls editor={editor} space={activeSpace} /></>}
    widgetSizes={editor.draft.sizes}
    onWidgetSizeChange={(widgetId, size) => { if (editor.editing) editor.change((current) => ({ ...current, sizes: { ...current.sizes, [widgetId]: size } })) }}
    slots={{
      links: <SiteLinks ref={linkInput} key={activeSpace.id} spaceId={activeSpace.id} links={activeSpace.links}
        showAddTile={themeId !== DEFAULT_THEME_ID}
        onRetry={() => commit((current) => current)}
        onAdd={(spaceId, value) => dispatch({ type: 'link/add', spaceId, ...value })}
        onEdit={(spaceId, id, value) => dispatch({ type: 'link/edit', spaceId, id, ...value })}
        onDelete={(spaceId, id) => dispatch({ type: 'link/delete', spaceId, id })} />,
      todos: <TodoList ref={todoInput} key={activeSpace.id} spaceId={activeSpace.id} todos={activeSpace.todos}
        selectedDate={selectedDate} onClearDate={() => setDateFilter(null)}
        onRetry={() => commit((current) => current)}
        onAdd={(spaceId, value) => dispatch({ type: 'todo/add', spaceId, ...value })}
        onToggle={(spaceId, id, done) => dispatch({ type: 'todo/toggle', spaceId, id, done })}
        onEdit={(spaceId, id, value) => dispatch({ type: 'todo/edit', spaceId, id, ...value })}
        onDelete={(spaceId, id) => dispatch({ type: 'todo/delete', spaceId, id })}
        onClearCompleted={(spaceId) => dispatch({ type: 'todo/clear', spaceId })} />,
      timer: <FocusTimer spaceId={activeSpace.id} spaceName={activeSpace.name} spaces={data.spaces}
        onRetry={() => {
          const result = commit((current) => current)
          if (!result.error) setSession((current) => ({ ...current, recovery: null }))
          return result
        }}
        activeSession={focus.activeSession} sessions={focus.sessions} dailyGoalMinutes={focus.dailyGoalMinutes}
        onStart={(spaceId) => dispatch({ type: 'focus/start', spaceId })}
        onPause={() => dispatch({ type: 'focus/pause' })}
        onResume={() => dispatch({ type: 'focus/resume' })}
        onStop={() => dispatch({ type: 'focus/stop' })}
        onGoalChange={(minutes) => dispatch({ type: 'focus/goal', minutes })}
        recovery={session.recovery} onRecover={(choice) => {
          const result = choice === 'stop'
            ? dispatch({ type: 'focus/stop', now: session.recovery.checkpoint })
            : commit((current) => ({ ...current, focus: { ...focusState(current), checkpoint: Date.now() } }))
          if (!result.error) setSession((current) => ({ ...current, recovery: null }))
          return result
        }} />,
      clock: <Clock />,
      calendar: <Calendar key={activeSpace.id} todayKey={todayKey} selectedDate={selectedDate}
        onSelectDate={(date) => setDateFilter({ spaceId: activeSpace.id, date })} />,
      dday: <DdayWidget ddays={ddaysOf(data)} todayKey={todayKey}
        onAdd={(fields) => commit((current) => addDday(current, fields))}
        onUpdate={(id, fields) => commit((current) => updateDday(current, id, fields))}
        onDelete={(id) => commit((current) => deleteDday(current, id))}
        onRetry={() => commit((current) => current)} />,
      memos: <MemoWidget space={activeSpace} layout={{ ...memoLayout(data, themeId), sizes: { ...memoLayout(data, themeId).sizes, ...editor.draft.memoSizes } }} memos={memos} persisted={session.status === 'saved'} />,
    }}
    tabs={<SpaceTabs spaces={data.spaces} activeSpaceId={data.activeSpaceId} themeOptions={themes.options}
      onSelect={(id) => {
        if (!data.spaces.some((space) => space.id === id)) return
        if (id !== data.activeSpaceId) { if (!editor.canLeave()) return; editor.discard() }
        // 이전 공간의 대기 중인 메모를 원래 공간에 먼저 저장한다.
        if (id !== data.activeSpaceId) setDateFilter(null)
        memos.flush(data.activeSpaceId)
        commit((current) => ({ ...current, activeSpaceId: id }))
      }}
      onCreate={(name, selectedThemeId) => {
        if (!AVAILABLE_THEME_IDS.includes(selectedThemeId)) throw new Error('사용 가능한 테마를 선택해 주세요.')
        if (!editor.canLeave()) throw new Error('화면 편집을 적용하거나 취소한 뒤 공간을 만들어 주세요.')
        memos.flush(data.activeSpaceId)
        // 공간과 테마를 함께 저장해 재시도가 새 ID의 공간을 추가하지 않게 한다.
        const result = commit((current) => {
          const next = createSpace(current, name)
          return setSpaceTheme(next, next.activeSpaceId, selectedThemeId)
        })
        // 검증 예외 때는 유지하고, 저장 실패여도 새 공간이 반영된 뒤에는 해제한다.
        setDateFilter(null)
        editor.discard()
        return result
      }}
      onRename={(id, name) => commit((current) => renameSpace(current, id, name))}
      onDelete={(id) => {
        if (id === data.activeSpaceId && !editor.canLeave()) throw new Error('화면 편집을 유지했어요. 적용하거나 취소한 뒤 삭제해 주세요.')
        setDateFilter(null); commit((current) => deleteSpace(current, id)); memos.forgetSpace(id); quotes.discard(id)
        if (id === data.activeSpaceId) editor.discard()
      }} />}
    quote={<Quote key={activeSpace.id} value={activeSpace.quote}
      draft={quotes.drafts[activeSpace.id] ?? null}
      onEdit={() => quotes.edit(activeSpace.id, activeSpace.quote)}
      onDraftChange={(content) => quotes.edit(activeSpace.id, content)}
      onCancel={() => quotes.discard(activeSpace.id)}
      onSave={() => quotes.save(activeSpace.id)} />}
    // SCRUM-54: 평소에는 하단 저장 문구를 표시하지 않고, 저장 실패 안내와 재시도만 보여 준다.
    status={<div className="save-status" role="status">
      {session.status === 'failed' && <><span>저장하지 못했어요. 새로고침하면 저장하지 못한 내용이 사라질 수 있어요. {session.saveError}</span>
        <button onClick={() => { memos.retryAll(); commit((current) => current) }}>저장 재시도</button></>}
    </div>} /></ThemeEditingProvider>
    {themeDialogOpen && <ThemeDialog spaceName={activeSpace.name} selectedId={themes.selectedId} selectedName={themeName(themes.selectedId)}
      fallback={themes.fallback} options={themes.options} onClose={() => setThemeDialogOpen(false)}
      saveError={session.status === 'failed' ? session.saveError : null}
      onRetry={() => { memos.retryAll(); return commit((current) => current) }}
      onSelect={(selectedThemeId) => {
        if (selectedThemeId !== themeId && !editor.canLeave()) return { error: null }
        // SCRUM-50: 취소하면 선택·입력·저장을 모두 그대로 둔다. 사용자와 합의한 경고 정책.
        if (selectedThemeId !== themeId && (linkInput.current?.hasUnsubmittedInput() || todoInput.current?.hasUnsubmittedInput()) &&
          !window.confirm('테마를 바꾸면 아직 제출하지 않은 바로가기·할 일 입력은 사라져요. 저장된 내용과 메모·문구 초안·집중 시간은 유지돼요. 테마를 바꿀까요?')) return { error: null }
        // 대기 중인 메모 저장을 원래 공간에 먼저 처리한 뒤 선택만 바꾼다. 내용 데이터는 건드리지 않는다.
        memos.flush(activeSpace.id)
        const result = commit((current) => setSpaceTheme(current, activeSpace.id, selectedThemeId))
        if (selectedThemeId !== themeId) editor.discard()
        // 저장 실패는 공통 저장 상태(saveError)로 안내하고 재시도한다. 선택은 메모리에 유지된다.
        return { ...result, saveFailed: Boolean(result.error) }
      }} />}
  </>
}
