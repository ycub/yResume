import {
  currentMonitor,
  getCurrentWindow,
  LogicalPosition,
  LogicalSize,
} from '@tauri-apps/api/window'
import { isDesktopRuntime, isMobileRuntime } from './storage'

const DEFAULT = {
  width: 1440,
  height: 900,
  minWidth: 768,
  minHeight: 560,
}

const MARGIN = 24

export type WindowGeometry = {
  x: number
  y: number
  width: number
  height: number
  minWidth: number
  minHeight: number
}

export function calculateWindowGeometry(
  workArea: { x: number; y: number; width: number; height: number },
  chrome: { width: number; height: number } = { width: 0, height: 0 },
): WindowGeometry {
  const usableWidth = Math.max(240, workArea.width - MARGIN * 2 - chrome.width)
  const usableHeight = Math.max(200, workArea.height - MARGIN * 2 - chrome.height)

  const minWidth = Math.min(DEFAULT.minWidth, usableWidth)
  const minHeight = Math.min(DEFAULT.minHeight, usableHeight)
  const width = Math.max(minWidth, Math.min(DEFAULT.width, usableWidth))
  const height = Math.max(minHeight, Math.min(DEFAULT.height, usableHeight))

  return {
    x: Math.round(workArea.x + (workArea.width - width - chrome.width) / 2),
    y: Math.round(workArea.y + (workArea.height - height - chrome.height) / 2),
    width,
    height,
    minWidth,
    minHeight,
  }
}

async function windowChrome(): Promise<{ width: number; height: number }> {
  const window = getCurrentWindow()
  const [inner, outer, scale] = await Promise.all([
    window.innerSize(),
    window.outerSize(),
    window.scaleFactor(),
  ])
  const factor = scale || 1
  return {
    width: Math.max(0, (outer.width - inner.width) / factor),
    height: Math.max(0, (outer.height - inner.height) / factor),
  }
}

export async function adaptiveWindowGeometry(): Promise<WindowGeometry> {
  if (!isDesktopRuntime()) {
    return calculateWindowGeometry({ x: 0, y: 0, width: 1920, height: 1080 })
  }

  const [monitor, chrome] = await Promise.all([currentMonitor(), windowChrome()])
  if (!monitor) {
    return calculateWindowGeometry({ x: 0, y: 0, width: 1920, height: 1080 }, chrome)
  }

  const scale = monitor.scaleFactor || 1
  const size = monitor.workArea.size.toLogical(scale)
  const origin = monitor.workArea.position.toLogical(scale)
  return calculateWindowGeometry(
    {
      x: origin.x,
      y: origin.y,
      width: size.width,
      height: size.height,
    },
    chrome,
  )
}

export async function applyAdaptiveWindowSize(): Promise<void> {
  // 移动端窗口是全屏的，不需要也通常不支持设尺寸/位置
  if (!isDesktopRuntime() || isMobileRuntime()) return
  const geometry = await adaptiveWindowGeometry()
  const window = getCurrentWindow()
  await window.setMinSize(new LogicalSize(geometry.minWidth, geometry.minHeight))
  await window.setSize(new LogicalSize(geometry.width, geometry.height))
  await window.setPosition(new LogicalPosition(geometry.x, geometry.y))
}
