import { WIDGET_LABELS } from './widgetSizes.js'
import { WIDGET_LIMITS } from '../lib/widgetLimits.js'

export const CUSTOM_WIDGET_IDS = ['clock', 'quote', 'links', 'calendar', 'todos', 'memos', 'timer', 'dday']
export const GRID_COLUMNS = 12
export const GRID_GAP = 16
export const GRID_ROW = 32
export const GRID_STEP = GRID_ROW + GRID_GAP
export const DEFAULT_WIDGET_STYLE = { background: '#ffffff', color: '#1c1c1a', borderColor: '#d8dce2', border: true, radius: 16 }
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isColor = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max
const clone = (value) => structuredClone(value)
export const rowPixels = (rows) => rows * GRID_STEP - GRID_GAP
export const minRows = (id) => Math.ceil((WIDGET_LIMITS[id].minHeight + GRID_GAP) / GRID_STEP)
export const maxRows = (id) => Math.floor((WIDGET_LIMITS[id].maxHeight + GRID_GAP) / GRID_STEP)
export const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

export function defaultCustomLayout() {
  const heights = { clock: 5, quote: 5, links: 7, calendar: 8, todos: 10, memos: 12, timer: 12, dday: 8 }
  let y = 0
  const widgets = {}
  for (let i = 0; i < CUSTOM_WIDGET_IDS.length; i += 2) {
    const pair = CUSTOM_WIDGET_IDS.slice(i, i + 2)
    pair.forEach((id, column) => { widgets[id] = { x: column * 6, y, w: 6, h: heights[id], visible: true, style: { ...DEFAULT_WIDGET_STYLE } } })
    y += Math.max(...pair.map((id) => heights[id]))
  }
  return { version: 1, background: '#f3f5f8', widgets }
}

export function customLayout(data, spaceId) {
  return clone(data.layout?.custom?.spaces?.[spaceId]?.editor ?? defaultCustomLayout())
}

// 이동한 카드 이외에는 원래 순서를 유지하고 충돌한 만큼만 아래로 보낸다.
export function arrangeCustomLayout(settings, widgetId, change) {
  if (!CUSTOM_WIDGET_IDS.includes(widgetId)) throw new Error('컴포넌트를 찾을 수 없어요.')
  const next = clone(settings)
  const item = { ...next.widgets[widgetId], ...change }
  item.w = Math.max(4, Math.min(GRID_COLUMNS, Math.round(item.w)))
  item.h = Math.max(minRows(widgetId), Math.min(maxRows(widgetId), Math.round(item.h)))
  item.x = Math.max(0, Math.min(GRID_COLUMNS - item.w, Math.round(item.x)))
  item.y = Math.max(0, Math.min(100000, Math.round(item.y)))
  next.widgets[widgetId] = item
  const placed = item.visible ? [item] : []
  const ordered = CUSTOM_WIDGET_IDS.filter((id) => id !== widgetId).sort((a, b) => settings.widgets[a].y - settings.widgets[b].y || settings.widgets[a].x - settings.widgets[b].x)
  for (const id of ordered) {
    const widget = next.widgets[id]
    if (!widget.visible) continue
    while (placed.some((other) => overlaps(widget, other))) widget.y = Math.max(...placed.filter((other) => overlaps(widget, other)).map((other) => other.y + other.h))
    placed.push(widget)
  }
  return next
}

export function setCustomVisibility(settings, id, visible) {
  if (!CUSTOM_WIDGET_IDS.includes(id)) throw new Error('컴포넌트를 찾을 수 없어요.')
  const next = clone(settings)
  next.widgets[id].visible = visible
  if (!visible) return next
  const widget = next.widgets[id]
  // 숨긴 카드를 되살릴 때는 기존 카드들을 밀지 않고 첫 빈 칸을 찾는다.
  widget.y = 0
  const others = CUSTOM_WIDGET_IDS.filter((key) => key !== id && next.widgets[key].visible).map((key) => next.widgets[key])
  for (;;) {
    for (let x = 0; x <= GRID_COLUMNS - widget.w; x++) {
      widget.x = x
      if (!others.some((other) => overlaps(widget, other))) return next
    }
    widget.y++
  }
}

export function resetCustomLayout(settings, stylesOnly = false) {
  const defaults = defaultCustomLayout()
  const next = clone(settings)
  if (stylesOnly) {
    next.background = defaults.background
    for (const id of CUSTOM_WIDGET_IDS) next.widgets[id].style = { ...DEFAULT_WIDGET_STYLE }
  } else {
    for (const id of CUSTOM_WIDGET_IDS) next.widgets[id] = { ...defaults.widgets[id], style: next.widgets[id].style }
  }
  return next
}

export function validateCustomEditor(settings) {
  if (!isRecord(settings) || settings.version !== 1 || !isColor(settings.background) || !isRecord(settings.widgets) || Object.keys(settings.widgets).length !== CUSTOM_WIDGET_IDS.length) throw new Error('사용자 꾸미기 설정이 올바르지 않아요.')
  const placed = []
  for (const id of CUSTOM_WIDGET_IDS) {
    const widget = settings.widgets[id]
    const style = widget?.style
    if (!isRecord(widget) || !integer(widget.w, 4, 12) || !integer(widget.x, 0, 12 - widget.w) || !integer(widget.y, 0, 100000) || !integer(widget.h, minRows(id), maxRows(id)) || typeof widget.visible !== 'boolean' || !isRecord(style) || ![style.background, style.color, style.borderColor].every(isColor) || typeof style.border !== 'boolean' || ![0, 8, 16].includes(style.radius)) throw new Error(`${WIDGET_LABELS[id]} 꾸미기 설정이 올바르지 않아요.`)
    if (widget.visible) {
      if (placed.some((other) => overlaps(widget, other))) throw new Error('사용자 꾸미기 컴포넌트가 겹쳐 있어요.')
      placed.push(widget)
    }
  }
}

export function validateCustomLayouts(layout) {
  for (const settings of Object.values(layout?.custom?.spaces ?? {})) if (settings.editor !== undefined) validateCustomEditor(settings.editor)
}

export function setCustomLayout(data, spaceId, settings) {
  if (!data.spaces.some((space) => space.id === spaceId)) throw new Error('공간을 찾을 수 없어요.')
  validateCustomEditor(settings)
  const theme = data.layout?.custom ?? {}
  return { ...data, layout: { ...data.layout, custom: { ...theme, spaces: { ...theme.spaces, [spaceId]: { ...theme.spaces?.[spaceId], editor: clone(settings) } } } } }
}

export function contrastRatio(foreground, background) {
  const luminance = (hex) => {
    const rgb = [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255).map((n) => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
  }
  const a = luminance(foreground), b = luminance(background)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}
