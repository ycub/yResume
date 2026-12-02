<script setup lang="ts">
import { computed, ref } from 'vue'
import { ImagePlus, Trash2 } from '@lucide/vue'
import {
  FileInput,
  FileInputTrigger,
  type FileInputChange,
  type FileRejection,
} from '@ui-sdk/vue/file-input'
import type { ResumeData } from '../../lib/resume-model'
import { INFO_PRESETS } from '../../lib/resume-model'
import { Input } from '@/components/ui/input'
import MarkdownEditor from './MarkdownEditor.vue'
import { Switch } from '@/components/ui/switch'
import { Field, FieldLabel } from '@/components/ui/field'
import AddPicker from './AddPicker.vue'
import InfoItemCard from './InfoItemCard.vue'
import PhotoCropDialog from './PhotoCropDialog.vue'
import { iconComponent } from '../resume/parts/info-icons'
import { resolveTheme, type ResumeHeaderStyle } from '../../lib/resume-theme'

const props = defineProps<{ data: ResumeData; editor: any }>()
const resolved = computed(() => resolveTheme(props.data.theme))

const photoFiles = ref<File[]>([])
const photoError = ref('')
const PHOTO_MAX_BYTES = 10 * 1024 * 1024
const cropOpen = ref(false)
const cropSrc = ref('')

function readImageDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

async function onPhotoPicked(value: File[]) {
  const file = value[0]
  if (!file) return
  // 读完立刻清空，再次选择同一张图也能触发
  photoFiles.value = []
  photoError.value = ''
  try {
    cropSrc.value = await readImageDataUrl(file)
    cropOpen.value = true
  } catch {
    photoError.value = '图片读取失败，请换一张'
  }
}

function photoAnnouncement(change: FileInputChange) {
  return change.added.length ? '已选择照片，请裁剪' : null
}

function onPhotoRejected(rejected: FileRejection[]) {
  photoError.value = ''
  for (const item of rejected) {
    if (item.reasons.includes('file-type')) {
      photoError.value = '请选择 JPG、PNG 或 WebP 图片'
      return
    }
    if (item.reasons.includes('file-too-large')) {
      photoError.value = '图片不能超过 10MB'
      return
    }
  }
}

function onPhotoCropped(dataUrl: string) {
  props.editor.setPhoto(dataUrl)
  cropOpen.value = false
  cropSrc.value = ''
}

function setShowLabels(value: boolean) {
  if (resolved.value.showInfoLabels === value) return
  props.editor.setTheme({ showInfoLabels: value })
}

function setShowIcons(value: boolean) {
  if (resolved.value.showInfoIcons === value) return
  props.editor.setTheme({ showInfoIcons: value })
}

const HEADER_LAYOUTS: { value: ResumeHeaderStyle; label: string; hint: string }[] = [
  { value: 'left', label: '左对齐', hint: '照片在左' },
  { value: 'center', label: '居中', hint: '照片在上' },
  { value: 'right', label: '右对齐', hint: '照片在右' },
]

function setHeaderStyle(value: ResumeHeaderStyle) {
  if (resolved.value.headerStyle === value) return
  props.editor.setTheme({ headerStyle: value })
}
</script>

<template>
  <div class="space-y-3">
    <PhotoCropDialog
      :open="cropOpen"
      :src="cropSrc"
      @update:open="cropOpen = $event"
      @cropped="onPhotoCropped"
    />
    <Field>
      <FieldLabel class="text-xs font-normal text-muted-foreground">姓名</FieldLabel>
      <Input v-model="data.name" placeholder="姓名" />
    </Field>
    <Field>
      <FieldLabel class="text-xs font-normal text-muted-foreground">照片</FieldLabel>
      <div class="flex items-start gap-3">
        <div class="group relative shrink-0">
          <FileInput
            v-model:value="photoFiles"
            accept="image/jpeg,image/png,image/webp"
            :max-size="PHOTO_MAX_BYTES"
            :announcement="photoAnnouncement"
            @value-change="onPhotoPicked"
            @reject="onPhotoRejected"
          >
            <FileInputTrigger
              type="button"
              class="relative flex size-20 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border text-[11px] leading-none transition-colors focus-visible:ring-2 focus-visible:ring-[#1f2937]/30 focus-visible:outline-none"
              :class="
                data.photo
                  ? 'border-[#e3e5e8] bg-white'
                  : 'border-dashed border-[#c7cdd6] bg-[#fafbfc] text-[#9ca3af] hover:border-[#1f2937] hover:text-[#1f2937]'
              "
              :aria-label="data.photo ? '更换照片' : '上传照片'"
            >
              <template v-if="data.photo">
                <img :src="data.photo" alt="照片预览" class="size-full object-cover" />
                <span
                  class="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                  >更换照片</span
                >
              </template>
              <template v-else>
                <ImagePlus class="size-5" aria-hidden="true" />
                <span>上传照片</span>
              </template>
            </FileInputTrigger>
          </FileInput>
          <button
            v-if="data.photo"
            type="button"
            class="absolute -top-1.5 -right-1.5 z-10 flex size-5 items-center justify-center rounded-full bg-[#1f2937] text-white opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:bg-destructive pointer-coarse:opacity-100"
            aria-label="移除照片"
            title="移除照片"
            @click="editor.setPhoto('')"
          >
            <Trash2 class="size-3" aria-hidden="true" />
          </button>
        </div>
        <div class="flex min-w-0 flex-col items-start gap-1 pt-1">
          <span v-if="photoError" class="text-xs text-destructive">{{ photoError }}</span>
          <span v-else-if="!data.photo" class="text-xs text-muted-foreground"
            >JPG / PNG / WebP，不超过 10MB</span
          >
        </div>
      </div>
    </Field>
    <Field>
      <FieldLabel class="text-xs font-normal text-muted-foreground">求职意向</FieldLabel>
      <Input v-model="data.role" placeholder="如：前端开发工程师" />
    </Field>

    <Field v-if="resolved.layout !== 'columns'">
      <FieldLabel class="text-xs font-normal text-muted-foreground">头部布局</FieldLabel>
      <div class="grid min-w-0 grid-cols-3 gap-1.5" role="group" aria-label="头部布局">
        <button
          v-for="layout in HEADER_LAYOUTS"
          :key="layout.value"
          type="button"
          class="flex min-w-0 flex-col items-center gap-1.5 whitespace-nowrap rounded-md border px-1.5 py-2 text-[11px] leading-none transition-colors"
          :class="
            resolved.headerStyle === layout.value
              ? 'border-[#1f2937] bg-[#f4f5f7] text-[#111827]'
              : 'border-[#e3e5e8] bg-white text-[#6b7280] hover:border-[#c7cdd6]'
          "
          :aria-label="`${layout.label}：${layout.hint}`"
          :aria-pressed="resolved.headerStyle === layout.value"
          @click="setHeaderStyle(layout.value)"
        >
          <span class="layout-glyph" :class="`glyph-${layout.value}`" aria-hidden="true">
            <i class="glyph-avatar"></i>
            <b class="glyph-lines"><em></em><em></em><em></em></b>
          </span>
          <span>{{ layout.label }}</span>
        </button>
      </div>
    </Field>

    <div>
      <p class="mb-1.5 text-xs text-muted-foreground" title="可用右侧箭头调整顺序">更多信息</p>
      <div
        class="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-[#e3e5e8] bg-[#f7f9fc] px-2 py-1.5"
      >
        <label
          class="flex min-w-0 cursor-pointer items-center justify-between gap-1 whitespace-nowrap text-xs text-muted-foreground"
          title="在简历中显示信息图标"
        >
          <span>图标</span>
          <Switch
            :model-value="resolved.showInfoIcons"
            aria-label="显示信息图标"
            @update:model-value="(v: boolean) => setShowIcons(v)"
          />
        </label>
        <label
          class="flex min-w-0 cursor-pointer items-center justify-between gap-1 whitespace-nowrap text-xs text-muted-foreground"
          title="在简历中显示信息名称"
        >
          <span>名称</span>
          <Switch
            :model-value="resolved.showInfoLabels"
            aria-label="显示信息名称"
            @update:model-value="(v: boolean) => setShowLabels(v)"
          />
        </label>
      </div>
      <div class="divide-y divide-border">
        <InfoItemCard
          v-for="(item, i) in data.infos"
          :key="i"
          :item="item"
          :index="i"
          :total="data.infos.length"
          :labels-visible="resolved.showInfoLabels"
          :theme="data.theme"
          :editor="editor"
        />
      </div>
      <AddPicker
        class="mt-2"
        label="添加信息"
        :items="
          INFO_PRESETS.map((p) => ({
            key: p.label,
            label: p.label,
            icon: iconComponent(p.icon),
          }))
        "
        fallback="自定义信息"
        @select="(key) => editor.addInfo(INFO_PRESETS.find((p) => p.label === key))"
        @fallback="editor.addInfo()"
      />
    </div>

    <Field>
      <FieldLabel class="text-xs font-normal text-muted-foreground">一句话总结</FieldLabel>
      <MarkdownEditor v-model="data.summary" class="min-h-20" placeholder="用一段话概括你的优势" />
    </Field>
  </div>
</template>

<style scoped>
.layout-glyph {
  display: flex;
  width: 34px;
  height: 20px;
  align-items: center;
  gap: 4px;
  border: 1px solid #e3e5e8;
  border-radius: 3px;
  background: #fff;
  padding: 2px 3px;
}
.glyph-avatar {
  flex: none;
  width: 8px;
  height: 11px;
  border-radius: 2px;
  background: #cbd5e1;
}
.glyph-lines {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 2px;
}
.glyph-lines em {
  height: 2px;
  border-radius: 1px;
  background: #cbd5e1;
}
.glyph-lines em:nth-child(2) {
  width: 75%;
}
.glyph-lines em:nth-child(3) {
  width: 55%;
}
.glyph-center {
  flex-direction: column;
  justify-content: center;
  gap: 1px;
}
.glyph-center .glyph-avatar {
  width: 9px;
  height: 5px;
}
.glyph-center .glyph-lines {
  width: 100%;
}
.glyph-right {
  flex-direction: row-reverse;
}
button[aria-pressed='true'] .glyph-avatar,
button[aria-pressed='true'] .glyph-lines em {
  background: #1f2937;
}
</style>
