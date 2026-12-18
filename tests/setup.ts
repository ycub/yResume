// jsdom 没有 Web Animations / Popover API；ui-sdk 的退场动画会读取它们
if (!Element.prototype.getAnimations) {
  Element.prototype.getAnimations = () => []
}
if (!('showPopover' in Element.prototype)) {
  ;(Element.prototype as any).showPopover = () => {}
  ;(Element.prototype as any).hidePopover = () => {}
}

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {}
}

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}
