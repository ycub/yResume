import { afterEach, describe, expect, it } from 'vite-plus/test'
import { isDesktopRuntime, isMobileRuntime, isTauriRuntime } from '../src/lib/storage'

const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'

function setUA(ua: string) {
  Object.defineProperty(window.navigator, 'userAgent', { value: ua, configurable: true })
}

describe('isMobileRuntime', () => {
  afterEach(() => setUA(DESKTOP_UA))

  it('桌面 UA 视为非移动', () => {
    setUA(DESKTOP_UA)
    expect(isMobileRuntime()).toBe(false)
  })

  it('Tauri 运行时与桌面运行时分别判断', () => {
    setUA(DESKTOP_UA)
    expect(isTauriRuntime()).toBe(false)
    expect(isDesktopRuntime()).toBe(false)
    ;(window as any).__TAURI_INTERNALS__ = {}
    expect(isTauriRuntime()).toBe(true)
    expect(isDesktopRuntime()).toBe(true)
    delete (window as any).__TAURI_INTERNALS__
  })

  it('Android / iOS UA 视为移动', () => {
    setUA('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36')
    expect(isMobileRuntime()).toBe(true)
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15')
    expect(isMobileRuntime()).toBe(true)
  })
})
