import { describe, expect, it } from 'vite-plus/test'
import { calculateWindowGeometry } from '../src/lib/window-size'

describe('窗口自适应尺寸', () => {
  it('大屏使用默认尺寸并居中', () => {
    const geometry = calculateWindowGeometry({ x: 0, y: 0, width: 1920, height: 1080 })

    expect(geometry.width).toBe(1440)
    expect(geometry.height).toBe(900)
    expect(geometry.x).toBe(240)
    expect(geometry.y).toBe(90)
  })

  it('小屏按可用区域缩小，且最小尺寸不超过可用区域', () => {
    const geometry = calculateWindowGeometry({ x: 0, y: 0, width: 800, height: 600 })

    expect(geometry.width).toBe(752)
    expect(geometry.height).toBe(552)
    expect(geometry.minWidth).toBe(752)
    expect(geometry.minHeight).toBe(552)
    expect(geometry.x).toBe(24)
    expect(geometry.y).toBe(24)
  })

  it('多显示器按当前显示器原点居中', () => {
    const geometry = calculateWindowGeometry({ x: -1920, y: 100, width: 1280, height: 720 })

    expect(geometry.width).toBe(1232)
    expect(geometry.height).toBe(672)
    expect(geometry.x).toBe(-1896)
    expect(geometry.y).toBe(124)
  })

  it('扣掉标题栏和边框，外层窗口仍留在工作区内', () => {
    const geometry = calculateWindowGeometry(
      { x: 0, y: 0, width: 1707, height: 912 },
      { width: 15, height: 37 },
    )

    expect(geometry.width).toBe(1440)
    expect(geometry.height).toBe(827)
    expect(geometry.x + geometry.width + 15).toBeLessThanOrEqual(1707 - 24)
    expect(geometry.y + geometry.height + 37).toBeLessThanOrEqual(912 - 24)
  })
})
