<script setup lang="ts">
import { computed, ref } from 'vue'
import { toast } from '~/lib/toast'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { flushActiveAutosave } from '~/composables/useAutosave'
import { deleteResume, type ResumeMeta } from '~/lib/resume-repo'
import { clearSuppressedSaves, suppressSaves } from '~/lib/save-suppression'
import { useResumeTabs } from '~/composables/useResumeTabs'
import { t } from '~/lib/i18n'

const props = defineProps<{
  open: boolean
  target: ResumeMeta | null
  targets?: ResumeMeta[]
}>()
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'deleted'): void
}>()

const deleting = ref(false)
const { removeTab } = useResumeTabs()
const items = computed(() =>
  props.targets?.length ? props.targets : props.target ? [props.target] : [],
)
const batch = computed(() => items.value.length > 1)
const title = computed(() =>
  batch.value ? t('删除 {n} 份简历', { n: items.value.length }) : t('删除简历'),
)
const description = computed(() =>
  batch.value
    ? t('删除选中的 {n} 份简历？此操作不可恢复（可先导出备份）。', { n: items.value.length })
    : t('删除「{name}」？此操作不可恢复（可先导出备份）。', { name: props.target?.id ?? '' }),
)

async function submit() {
  if (deleting.value || !items.value.length) return
  deleting.value = true
  const failed: string[] = []
  let deleted = 0
  const ids = items.value.map((item) => item.id)
  try {
    await flushActiveAutosave()
  } catch (e) {
    deleting.value = false
    toast.error(e instanceof Error ? e.message : t('保存失败，请重试后再删除'))
    return
  }
  suppressSaves(ids)
  try {
    for (const item of items.value) {
      try {
        await deleteResume(item.id)
        removeTab(item.id)
        deleted++
      } catch {
        failed.push(item.id)
      }
    }
    if (deleted) emit('deleted')
    if (failed.length) {
      toast.error(
        t('删除失败 {failed} 份，已删除 {deleted} 份', { failed: failed.length, deleted }),
      )
      if (!deleted) return
    } else {
      toast.success(
        batch.value
          ? t('已删除 {n} 份简历', { n: deleted })
          : t('已删除「{name}」', { name: items.value[0].id }),
      )
    }
    emit('update:open', false)
  } finally {
    clearSuppressedSaves(ids)
    deleting.value = false
  }
}
</script>

<template>
  <AlertDialog :open="open" @update:open="(v: boolean) => emit('update:open', v)">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ title }}</AlertDialogTitle>
        <AlertDialogDescription>{{ description }}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="deleting">{{ t('取消') }}</AlertDialogCancel>
        <Button variant="destructive" :disabled="deleting || !items.length" @click="submit">
          {{ t('删除') }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
