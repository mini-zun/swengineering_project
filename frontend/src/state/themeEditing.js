import { WIDGET_LABELS, isWidgetSize, widgetSize } from './widgetSizes.js'

export const WIDGET_IDS = Object.keys(WIDGET_LABELS)
// 테마의 기존 영역과 순서를 기본값으로 사용한다. 영역 이름은 저장 ID와 분리한다.
export const THEME_REGIONS = {
  basic: [['hero', '상단', ['clock', 'quote']], ['links', '바로가기 영역', ['links']], ['work', '작업 영역', ['todos', 'memos', 'timer']], ['support', '하단 보조 영역', ['calendar', 'dday']]],
  emotional: [['hero', '상단', ['clock', 'quote']], ['left', '왼쪽 열', ['links', 'todos']], ['right', '오른쪽 열', ['memos']], ['dates', '날짜 영역', ['calendar']], ['support', '하단 보조 영역', ['timer', 'dday']]],
  'memo-board': [['header', '상단 시계 영역', ['clock']], ['left', '왼쪽 열', ['links']], ['middle', '가운데 열', ['todos']], ['right', '오른쪽 열', ['memos']], ['dates', '날짜·문구 영역', ['calendar', 'quote']], ['support', '하단', ['timer', 'dday']]],
  'retro-desktop': [['links', '바로가기 영역', ['links']], ['middle', '가운데 열', ['todos', 'memos', 'quote']], ['right', '오른쪽 열', ['timer', 'calendar', 'dday']], ['taskbar', '하단 시계 영역', ['clock']]],
  'sidebar-cork': [['header', '상단', ['clock']], ['quote', '문구 영역', ['quote']], ['left', '왼쪽 열', ['links', 'todos', 'memos']], ['right', '오른쪽 열', ['timer', 'calendar', 'dday']]],
  'postit-board': [['quote', '상단 문구 영역', ['quote']], ['header', '상단 시계 영역', ['clock']], ['links', '바로가기 영역', ['links']], ['todos', '할 일 영역', ['todos']], ['memos', '메모 영역', ['memos']], ['dday', '디데이 영역', ['dday']], ['lower', '하단', ['timer']], ['dates', '날짜 영역', ['calendar']]],
}
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const color = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
const clone = (value) => structuredClone(value)

export function defaultArrangement(themeId) {
  const regions = THEME_REGIONS[themeId]
  if (!regions) throw new Error('편집할 수 없는 테마예요.')
  return { version: 1, regions: Object.fromEntries(regions.map(([id, , widgets]) => [id, [...widgets]])), hidden: [], styles: {} }
}
export function arrangementOf(data, spaceId, themeId) {
  return clone(data.layout?.[themeId]?.spaces?.[spaceId]?.arrangement ?? defaultArrangement(themeId))
}
export function widgetRegion(settings, widgetId) {
  return Object.keys(settings.regions).find((id) => settings.regions[id].includes(widgetId))
}
export function moveWidget(settings, widgetId, regionId, index) {
  if (!WIDGET_IDS.includes(widgetId) || !Object.hasOwn(settings.regions, regionId)) throw new Error('이동할 위젯·영역을 찾을 수 없어요.')
  const next = clone(settings)
  for (const id of Object.keys(next.regions)) next.regions[id] = next.regions[id].filter((item) => item !== widgetId)
  const target = next.regions[regionId]
  target.splice(Math.max(0, Math.min(target.length, index ?? target.length)), 0, widgetId)
  return next
}
export function validateArrangement(settings, themeId) {
  const defaults = defaultArrangement(themeId)
  if (!record(settings) || settings.version !== 1 || !record(settings.regions) || !Array.isArray(settings.hidden) || !record(settings.styles)) throw new Error('테마 편집 설정이 올바르지 않아요.')
  const regions = Object.keys(defaults.regions)
  if (Object.keys(settings.regions).length !== regions.length || regions.some((id) => !Array.isArray(settings.regions[id]))) throw new Error('테마의 배치 영역이 올바르지 않아요.')
  const items = Object.values(settings.regions).flat()
  if (items.length !== WIDGET_IDS.length || new Set(items).size !== WIDGET_IDS.length || items.some((id) => !WIDGET_IDS.includes(id))) throw new Error('위젯 배치가 중복되거나 누락됐어요.')
  if (new Set(settings.hidden).size !== settings.hidden.length || settings.hidden.some((id) => !WIDGET_IDS.includes(id))) throw new Error('숨김 설정이 올바르지 않아요.')
  for (const [id, style] of Object.entries(settings.styles)) {
    if (!WIDGET_IDS.includes(id) || !record(style)) throw new Error('위젯 스타일이 올바르지 않아요.')
    for (const [key, value] of Object.entries(style)) {
      if (['background', 'color', 'borderColor'].includes(key) ? !color(value) : key === 'border' ? typeof value !== 'boolean' : key === 'radius' ? ![0, 8, 16].includes(value) : true) throw new Error('지원하지 않는 위젯 스타일이에요.')
    }
  }
}
export function validateArrangements(layout) {
  for (const [themeId, theme] of Object.entries(layout ?? {})) {
    for (const settings of Object.values(theme.spaces ?? {})) if (settings.arrangement !== undefined) validateArrangement(settings.arrangement, themeId)
  }
}
export function editingSnapshot(data, spaceId, themeId) {
  const memoIds = data.spaces.find((space) => space.id === spaceId)?.memos.map((memo) => memo.id) ?? []
  const memoSizes = data.layout?.[themeId]?.memo?.sizes ?? {}
  return { arrangement: arrangementOf(data, spaceId, themeId), sizes: Object.fromEntries(WIDGET_IDS.map((id) => [id, clone(widgetSize(data, spaceId, id, themeId))])), memoSizes: Object.fromEntries(memoIds.map((id) => [id, memoSizes[id] ?? 'm'])) }
}
// 콘텐츠는 최신 상태를 쓰고 현재 공간의 편집 설정·메모 크기만 합친다.
export function applyThemeEditing(data, spaceId, themeId, draft) {
  const space = data.spaces.find((item) => item.id === spaceId)
  if (!space) throw new Error('공간을 찾을 수 없어요.')
  validateArrangement(draft.arrangement, themeId)
  if (!record(draft.sizes) || Object.keys(draft.sizes).length !== WIDGET_IDS.length || WIDGET_IDS.some((id) => !isWidgetSize(draft.sizes[id]))) throw new Error('위젯 크기가 올바르지 않아요.')
  if (!record(draft.memoSizes) || Object.values(draft.memoSizes).some((size) => !['s', 'm', 'l'].includes(size))) throw new Error('메모 크기가 올바르지 않아요.')
  const theme = data.layout?.[themeId] ?? {}, settings = theme.spaces?.[spaceId] ?? {}
  const sizes = { ...theme.memo?.sizes }
  for (const memo of space.memos) if (Object.hasOwn(draft.memoSizes, memo.id)) sizes[memo.id] = draft.memoSizes[memo.id]
  return { ...data, layout: { ...data.layout, [themeId]: { ...theme,
    spaces: { ...theme.spaces, [spaceId]: { ...settings, widgets: clone(draft.sizes), arrangement: clone(draft.arrangement) } },
    memo: { ...theme.memo, sizes },
  } } }
}
export function contrastRatio(a, b) {
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((n) => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4).reduce((sum, n, i) => sum + n * [.2126, .7152, .0722][i], 0)
  const x = lum(a), y = lum(b)
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05)
}
