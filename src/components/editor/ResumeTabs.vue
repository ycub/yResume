<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { X } from '@lucide/vue'
import { toast } from '~/lib/toast'
import { flushActiveAutosave } from '~/composables/useAutosave'
import { useResumeTabs } from '~/composables/useResumeTabs'
import { t } from '~/lib/i18n'

const route = useRoute()
const router = useRouter()
const { tabs, removeTab } = useResumeTabs()

const activeId = computed(() => String(route.params.id || ''))
const panelId = (id: string) => `resume-panel-${encodeURIComponent(id)}`
const tabId = (id: string) => `resume-tab-${encodeURIComponent(id)}`
const root = useTemplateRef<HTMLElement>('root')

async function saveBeforeNavigation(): Promise<boolean> {
  try {
    await flushActiveAutosave()
    return true
  } catch (e) {
    toast.error(e instanceof Error ? e.message : t('保存失败，请重试后再切换'))
    return false
  }
}

async function openTab(id: string) {
  if (id === activeId.value) return
  if (!(await saveBeforeNavigation())) return
  await router.push(`/edit/${encodeURIComponent(id)}`)
}

async function closeTab(id: string) {
  if (id === activeId.value && !(await saveBeforeNavigation())) return
  removeTab(id)
  if (id !== activeId.value) return
  const next = tabs.value[0]
  await router.push(next ? `/edit/${encodeURIComponent(next)}` : '/')
}

function onKeydown(event: KeyboardEvent, id: string) {
  const index = tabs.value.indexOf(id)
  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    void closeTab(id)
    return
  }
  const nextIndex =
    event.key === 'ArrowRight'
      ? (index + 1) % tabs.value.length
      : event.key === 'ArrowLeft'
        ? (index - 1 + tabs.value.length) % tabs.value.length
        : -1
  if (nextIndex < 0) return
  event.preventDefault()
  void openTab(tabs.value[nextIndex]).then(() => {
    void nextTick(() => {
      root.value
        ?.querySelector<HTMLButtonElement>(`#${CSS.escape(tabId(tabs.value[nextIndex]))}`)
        ?.focus()
    })
  })
}
</script>

<template>
  <div
    ref="root"
    v-if="tabs.length"
    class="hidden h-10 shrink-0 items-stretch gap-1 overflow-x-auto border-b border-[#e3e5e8] bg-[#f8f9fa] px-2 md:flex"
    role="tablist"
    :aria-label="t('已打开的简历')"
  >
    <div
      v-for="id in tabs"
      :key="id"
      class="group flex shrink-0 items-center rounded-t-md border-b-2 transition-colors"
      :class="
        id === activeId
          ? 'border-[#111827] bg-white'
          : 'border-transparent hover:border-[#d1d5db] hover:bg-white/70'
      "
      @auxclick.middle.prevent="closeTab(id)"
    >
      <button
        type="button"
        role="tab"
        class="max-w-56 truncate px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#c7cdd6]"
        :class="id === activeId ? 'font-medium text-[#111827]' : 'text-[#6b7280]'"
        :id="tabId(id)"
        :aria-controls="panelId(id)"
        :aria-selected="id === activeId"
        :tabindex="id === activeId ? 0 : -1"
        :title="id"
        @click="openTab(id)"
        @keydown="onKeydown($event, id)"
      >
        {{ id }}
      </button>
      <button
        type="button"
        class="mr-1 inline-flex size-8 items-center justify-center rounded text-[#9ca3af] transition-colors hover:bg-[#eceef1] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7cdd6]"
        :aria-label="t('关闭 {name}', { name: id })"
        :title="t('关闭 {name}', { name: id })"
        @click="closeTab(id)"
      >
        <X class="size-3" />
      </button>
    </div>
  </div>
</template>
