import { bindViewport, type ViewportState } from '@ui-sdk/core'
import { onBeforeUnmount, onMounted, shallowRef } from 'vue'

const initialState: ViewportState = {
  keyboard: 0,
  keyboardInset: 0,
  width: 0,
  height: 0,
  offsetTop: 0,
  offsetLeft: 0,
  scale: 1,
  safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
}

export function useViewport() {
  const viewport = shallowRef<ViewportState>(initialState)
  let stop: (() => void) | undefined

  onMounted(() => {
    stop = bindViewport(document.documentElement, {
      onChange: (next) => {
        viewport.value = next
        document.documentElement.style.setProperty('--app-height', `${window.innerHeight}px`)
      },
    })
  })

  onBeforeUnmount(() => stop?.())

  return viewport
}
