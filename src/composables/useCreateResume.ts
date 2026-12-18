import { ref } from 'vue'

const pendingCreate = ref(false)

export function requestCreateResume(): void {
  pendingCreate.value = true
}

/** 首页监听它，消费一次「新建简历」请求 */
export function useCreateResumeRequest() {
  return pendingCreate
}
