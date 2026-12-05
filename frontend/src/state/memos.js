import { createId } from './id.js'
import { characterCount } from '../lib/text.js'
import { SIZE_PRESETS, SIZE_LABELS, DEFAULT_SIZE } from '../lib/sizes.js'
import { DEFAULT_THEME_ID, isThemeId } from './themes.js'

export const MEMO_MAX_LENGTH = 5000
export const MEMO_MAX_COUNT = 20
// 색 키만 저장한다. 실제 색은 테마가 --memo-bg-<키> 변수로 정한다.
export const MEMO_COLORS = ['paper', 'yellow', 'pink', 'blue', 'green']
export const MEMO_COLOR_LABELS = { paper: '흰색', yellow: '노랑', pink: '분홍', blue: '파랑', green: '초록' }
export const MEMO_SIZES = SIZE_PRESETS
export const MEMO_SIZE_LABELS = SIZE_LABELS
export const MEMO_VIEWS = ['sheet', 'board']
export const DEFAULT_MEMO_COLOR = 'paper'
export const DEFAULT_MEMO_SIZE = DEFAULT_SIZE
export const DEFAULT_MEMO_VIEW = 'sheet'

export function validateMemoContent(content) {
  if (typeof content !== 'string') throw new Error('메모 내용이 올바르지 않아요.')
  // 넘친 글자를 조용히 잘라 저장하지 않는다.
  if (characterCount(content) > MEMO_MAX_LENGTH) throw new Error(`메모는 ${MEMO_MAX_LENGTH.toLocaleString('ko-KR')}자까지 저장할 수 있어요.`)
  return content
}

export const memoColor = (memo) => MEMO_COLORS.includes(memo?.color) ? memo.color : DEFAULT_MEMO_COLOR

function findSpace(data, spaceId) {
  const space = data.spaces.find((item) => item.id === spaceId)
  if (!space) throw new Error('공간을 찾을 수 없어요.')
  return space
}

function updateMemo(data, spaceId, memoId, change) {
  const space = findSpace(data, spaceId)
  if (!space.memos.some((memo) => memo.id === memoId)) throw new Error('메모를 찾을 수 없어요.')
  return {
    ...data,
    spaces: data.spaces.map((item) => item.id !== spaceId ? item : {
      ...item, memos: item.memos.map((memo) => memo.id === memoId ? { ...memo, ...change, updatedAt: new Date().toISOString() } : memo),
    }),
  }
}

export function hasMemo(data, spaceId, memoId) {
  return data.spaces.some((space) => space.id === spaceId && space.memos.some((memo) => memo.id === memoId))
}

export function addMemo(data, spaceId, color = DEFAULT_MEMO_COLOR) {
  const space = findSpace(data, spaceId)
  if (space.memos.length >= MEMO_MAX_COUNT) throw new Error(`메모는 공간마다 ${MEMO_MAX_COUNT}개까지 만들 수 있어요.`)
  if (!MEMO_COLORS.includes(color)) throw new Error('지원하지 않는 메모 색상이에요.')
  const memo = { id: createId(), content: '', color, updatedAt: new Date().toISOString() }
  return { data: { ...data, spaces: data.spaces.map((item) => item.id === spaceId ? { ...item, memos: [...item.memos, memo] } : item) }, memo }
}

export function updateMemoContent(data, spaceId, memoId, content) {
  return updateMemo(data, spaceId, memoId, { content: validateMemoContent(content) })
}

// 자동 저장 시점에 대상이 사라졌으면 그대로 둔다. 삭제된 메모·공간을 다시 만들지 않기 위해서다.
export function applyMemoSave(data, { spaceId, memoId, content }) {
  return hasMemo(data, spaceId, memoId) ? updateMemoContent(data, spaceId, memoId, content) : data
}

export function setMemoColor(data, spaceId, memoId, color) {
  if (!MEMO_COLORS.includes(color)) throw new Error('지원하지 않는 메모 색상이에요.')
  return updateMemo(data, spaceId, memoId, { color })
}

export function deleteMemo(data, spaceId, memoId) {
  const space = findSpace(data, spaceId)
  if (!space.memos.some((memo) => memo.id === memoId)) throw new Error('메모를 찾을 수 없어요.')
  const index = space.memos.findIndex((memo) => memo.id === memoId)
  const remaining = space.memos.filter((memo) => memo.id !== memoId)
  const updated = { ...space, memos: remaining }
  if (space.selectedMemoId === memoId) {
    const next = remaining[index] ?? remaining[index - 1]
    if (next) updated.selectedMemoId = next.id
    else delete updated.selectedMemoId
  }
  return {
    ...removeMemoSizes(data, [memoId]),
    spaces: data.spaces.map((item) => item.id === spaceId ? updated : item),
  }
}

export function selectMemo(data, spaceId, memoId) {
  const space = findSpace(data, spaceId)
  if (!space.memos.some((memo) => memo.id === memoId)) throw new Error('메모를 찾을 수 없어요.')
  if (space.selectedMemoId === memoId) return data
  return { ...data, spaces: data.spaces.map((item) => item.id === spaceId ? { ...item, selectedMemoId: memoId } : item) }
}

// 공간 삭제에서도 모든 테마의 해당 메모 크기만 정리한다. 다른 화면 설정은 보존한다.
export function removeMemoSizes(data, memoIds) {
  if (!data.layout) return data
  const layout = Object.fromEntries(Object.entries(data.layout).map(([themeId, theme]) => {
    if (!theme.memo?.sizes) return [themeId, theme]
    const sizes = { ...theme?.memo?.sizes }
    for (const memoId of memoIds) delete sizes[memoId]
    return [themeId, { ...theme, memo: { ...theme?.memo, sizes } }]
  }))
  return { ...data, layout }
}

// 화면 설정(보기 방식·크기)은 내용과 분리해 테마별로 저장한다. 테마를 바꿔도 메모 내용은 그대로다.
export function memoLayout(data, themeId = DEFAULT_THEME_ID) {
  const memo = data.layout?.[themeId]?.memo
  return { view: MEMO_VIEWS.includes(memo?.view) ? memo.view : DEFAULT_MEMO_VIEW, sizes: memo?.sizes ?? {} }
}

export const memoSize = (layout, memoId) => MEMO_SIZES.includes(layout.sizes[memoId]) ? layout.sizes[memoId] : DEFAULT_MEMO_SIZE

function updateMemoLayout(data, themeId, change) {
  if (!isThemeId(themeId)) throw new Error('테마 설정이 올바르지 않아요.')
  const theme = data.layout?.[themeId] ?? {}
  return { ...data, layout: { ...data.layout, [themeId]: { ...theme, memo: { ...memoLayout(data, themeId), ...change } } } }
}

export function setMemoView(data, view, themeId = DEFAULT_THEME_ID) {
  if (!MEMO_VIEWS.includes(view)) throw new Error('지원하지 않는 메모 보기 방식이에요.')
  return updateMemoLayout(data, themeId, { view })
}

export function setMemoSize(data, spaceId, memoId, size, themeId = DEFAULT_THEME_ID) {
  if (!MEMO_SIZES.includes(size)) throw new Error('지원하지 않는 메모 크기예요.')
  if (!hasMemo(data, spaceId, memoId)) throw new Error('메모를 찾을 수 없어요.')
  return updateMemoLayout(data, themeId, { sizes: { ...memoLayout(data, themeId).sizes, [memoId]: size } })
}

// 한 장형 목록에 보일 이름. 별도 제목 필드 없이 첫 줄을 쓴다.
export function memoLabel(memo, index) {
  const firstLine = memo.content.split('\n').find((line) => line.trim())?.trim() ?? ''
  if (!firstLine) return `빈 메모 ${index + 1}`
  const chars = Array.from(firstLine)
  return chars.length > 12 ? `${chars.slice(0, 12).join('')}…` : firstLine
}

// 전체 저장이 성공했을 때 호출한다. 실패했던 메모 초안의 내용이 이번에 기록된 데이터와 같으면
// 실제로 저장된 것이므로 실패 표시를 지운다. 입력 중(pending)·길이 초과(invalid) 초안과
// 기록된 내용과 다른 실패 초안은 그대로 둔다. 대상 메모가 삭제됐으면 초안도 지운다.
export function settleFailedDrafts(drafts, savedData) {
  let changed = false
  const next = {}
  for (const [memoId, draft] of Object.entries(drafts)) {
    if (draft.status === 'failed') {
      const memo = savedData.spaces.find((space) => space.id === draft.spaceId)?.memos.find((item) => item.id === memoId)
      if (!memo || memo.content === draft.content) { changed = true; continue }
    }
    next[memoId] = draft
  }
  return changed ? next : drafts
}

// 저장 데이터 검사용. storage.js의 validateData에서 호출한다.
export function validateMemoFields(memo) {
  validateMemoContent(memo.content)
  if (memo.color !== undefined && !MEMO_COLORS.includes(memo.color)) throw new Error('메모 색상이 올바르지 않아요.')
}

export function validateLayout(layout) {
  if (layout === undefined) return
  if (!layout || typeof layout !== 'object' || Array.isArray(layout)) throw new Error('화면 설정 데이터가 올바르지 않아요.')
  for (const [themeId, theme] of Object.entries(layout)) {
    if (!isThemeId(themeId)) throw new Error('화면 설정의 테마 ID가 올바르지 않아요.')
    if (!theme || typeof theme !== 'object' || Array.isArray(theme)) throw new Error('화면 설정 데이터가 올바르지 않아요.')
    const memo = theme.memo
    if (memo === undefined) continue
    if (!memo || typeof memo !== 'object' || Array.isArray(memo) || (memo.view !== undefined && !MEMO_VIEWS.includes(memo.view))) throw new Error('메모 화면 설정이 올바르지 않아요.')
    if (memo.sizes !== undefined && (!memo.sizes || typeof memo.sizes !== 'object' || Array.isArray(memo.sizes) || Object.values(memo.sizes).some((size) => !MEMO_SIZES.includes(size)))) throw new Error('메모 크기 설정이 올바르지 않아요.')
  }
}
