import { computed, ref, unref, type Ref } from 'vue'

export function useUndo<T>(data: Ref<T>) {
  const stack = ref<string[]>([])
  const redoStack = ref<string[]>([])
  const canUndo = computed(() => stack.value.length > 0)
  const canRedo = computed(() => redoStack.value.length > 0)
  let lastKey = ''
  let lastAt = 0
  /**
   * key + 时间窗内的重复快照合并成一步：滑杆拖动 / 连续输入不会每下都压栈。
   * 不传 key 时每次独立成步（结构操作如增删/移动）。
   */
  function snapshot(key = '', windowMs = 0) {
    const now = Date.now()
    if (key && key === lastKey && now - lastAt < windowMs) {
      lastAt = now
      return
    }
    stack.value.push(JSON.stringify(unref(data)))
    if (stack.value.length > 50) stack.value.shift()
    redoStack.value = []
    lastKey = key
    lastAt = now
  }
  function undo() {
    const prev = stack.value.pop()
    if (prev === undefined) return
    redoStack.value.push(JSON.stringify(unref(data)))
    data.value = JSON.parse(prev) as T
    lastKey = ''
  }
  function redo() {
    const next = redoStack.value.pop()
    if (next === undefined) return
    stack.value.push(JSON.stringify(unref(data)))
    data.value = JSON.parse(next) as T
    lastKey = ''
  }
  function reset() {
    stack.value = []
    redoStack.value = []
    lastKey = ''
  }
  return { canUndo, canRedo, snapshot, undo, redo, reset, stack }
}
