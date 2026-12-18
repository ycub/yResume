<script setup lang="ts">
import { ref, watch } from 'vue'
import { toast } from '~/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { createResume, resumeFileNameError, type ResumeMeta } from '~/lib/resume-repo'
import { RESUME_PRESETS, presetById, type ResumePreset } from '~/lib/resume-presets'
import { t } from '~/lib/i18n'

const props = defineProps<{ open: boolean; from: ResumeMeta | null }>()
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'created', id: string): void
}>()

const name = ref('')
const preset = ref<ResumePreset['id']>('blank')
const busy = ref(false)

// 每次打开都重置：复制时预填「原名-copy」，新建时留空并回到空白模板
watch(
  () => props.open,
  (open) => {
    if (!open) return
    name.value = props.from ? `${props.from.id}-copy` : ''
    preset.value = 'blank'
  },
  { immediate: true },
)

function choosePreset(p: ResumePreset) {
  preset.value = p.id
}

// 输入法选词时的回车不能当提交
function onEnter(e: KeyboardEvent) {
  if (!e.isComposing) submit()
}

async function submit() {
  const fileName = name.value.trim()
  const invalid = resumeFileNameError(fileName)
  if (invalid) {
    toast.error(invalid)
    return
  }
  busy.value = true
  try {
    const id = await createResume(fileName, {
      preset: preset.value,
      from: props.from?.id,
    })
    emit('update:open', false)
    if (!props.from && preset.value !== 'blank') {
      toast.success(
        t('已套用「{preset}」模板，示例文案记得替换', {
          preset: t(presetById(preset.value).label),
        }),
      )
    }
    emit('created', id)
  } catch (e: any) {
    toast.error(e?.message || t('创建失败'))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="(v: boolean) => emit('update:open', v)">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader
        ><DialogTitle>{{
          from ? t('复制「{name}」', { name: from.id }) : t('新建简历')
        }}</DialogTitle>
        <DialogDescription>{{
          from
            ? t('会连同内容和版式一起复制，随时可以改。')
            : t('文件名用于标识简历，也作为导出文件的名称；内容可以稍后再改。')
        }}</DialogDescription></DialogHeader
      >
      <div class="grid gap-3 py-2">
        <Field>
          <FieldLabel class="text-xs font-normal text-muted-foreground">{{
            t('文件名')
          }}</FieldLabel>
          <Input v-model="name" :placeholder="t('如：前端-张三')" @keydown.enter="onEnter" />
        </Field>

        <template v-if="!from">
          <div class="grid gap-1">
            <span class="text-xs font-normal text-muted-foreground">{{ t('起始内容') }}</span>
            <div class="grid grid-cols-2 gap-2 pt-0.5" role="group" :aria-label="t('起始内容')">
              <button
                v-for="p in RESUME_PRESETS"
                :key="p.id"
                type="button"
                class="rounded-md border px-3 py-2 text-left transition-colors"
                :class="
                  preset === p.id
                    ? 'border-[#1f2937] bg-[#f4f5f7]'
                    : 'border-[#e3e5e8] bg-white hover:border-[#c7cdd6]'
                "
                :aria-pressed="preset === p.id"
                @click="choosePreset(p)"
              >
                <span class="block text-sm text-[#111827]">{{ t(p.label) }}</span>
                <span class="mt-0.5 block text-[11px] leading-snug text-[#6b7280]">{{
                  t(p.hint)
                }}</span>
              </button>
            </div>
          </div>
        </template>
      </div>
      <DialogFooter
        ><Button variant="outline" @click="emit('update:open', false)">{{ t('取消') }}</Button
        ><Button :disabled="busy" @click="submit">{{ t('创建并进入编辑') }}</Button></DialogFooter
      >
    </DialogContent>
  </Dialog>
</template>
