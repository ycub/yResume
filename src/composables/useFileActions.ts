import { ref } from 'vue'

const pending = ref(false)

export function requestImportResume(): void {
  pending.value = true
}

/** 首页消费一次「导入简历」请求 */
export function useImportResumeRequest() {
  return pending
}
