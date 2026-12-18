<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import ItemActions from './ItemActions.vue'
import IconPicker from './IconPicker.vue'
import {
  infoLinkTarget,
  fixedKindOf,
  normalizeInfoIcon,
  isWorkYearsLabel,
  workYears,
  type InfoItem,
  type InfoIconKey,
  type InfoKind,
} from '~/lib/resume-model'
import { resolveTheme } from '../../lib/resume-theme'
import { t } from '~/lib/i18n'

/** 一条头部信息：名称 / 内容（内容自动识别链接） */
const props = defineProps<{
  item: InfoItem
  index: number
  total: number
  /** 主题总开关：不显示名称时把名称输入框压暗，提示它不会出现在简历上 */
  labelsVisible: boolean
  /** 当前主题，供 GitHub 条目的贡献图开关读取 */
  theme?: Record<string, unknown>
  editor: any
}>()

const KINDS = computed<{ value: InfoKind; text: string; hint: string }[]>(() => [
  { value: 'text', text: t('文本'), hint: t('纯文本，PDF 中不可跳转') },
  { value: 'link', text: t('链接'), hint: t('链接形式，PDF 中可点击跳转') },
])

/** GitHub 条目额外提供贡献图开关 */
const isGithub = computed(() => /github/i.test(props.item.label || ''))
/** 工作年限条目：内容填起始年月，展示时自动换算 */
const isWorkYears = computed(() => isWorkYearsLabel(props.item.label || ''))
const resolved = computed(() => resolveTheme(props.theme as any))

/** 常用信息形式固定，不提供文本/链接切换；只有自定义信息可切换 */
const fixedKind = computed(() => fixedKindOf(props.item.label))
const isLink = computed(() => fixedKind.value ?? props.item.kind)

const selectedIcon = computed(() => normalizeInfoIcon(props.item.icon))
const linkHint = computed(() => isLink.value === 'link' && !infoLinkTarget(props.item))
const workYearsHint = computed(() => isWorkYears.value && !workYears(props.item.value))

// 旧数据或改过名称的条目形式可能不再匹配，这里直接钉回固定形式
watchEffect(() => {
  if (fixedKind.value && props.item.kind !== fixedKind.value) props.item.kind = fixedKind.value
})

function setKind(kind: InfoKind) {
  if (props.item.kind === kind) return
  props.editor.snapshot()
  props.item.kind = kind
}

/** 不传 key 即清除手动图标，回到不显示图标 */
function setIcon(key?: InfoIconKey) {
  if (props.item.icon === key) return
  props.editor.snapshot()
  if (key === undefined) delete props.item.icon
  else props.item.icon = key
}

function setShowContrib(value: boolean) {
  if (resolved.value.showContrib === value) return
  props.editor.setTheme({ showContrib: value })
}

function remove() {
  // removeInfo 内部已经记过快照，这里不要再 snapshot 一次
  props.editor.removeInfo(props.index)
}
</script>
<template>
  <div
    class="group rounded-md px-2 py-2 transition-colors hover:bg-muted/40 focus-within:bg-muted/40"
  >
    <div class="flex min-h-8 flex-wrap items-center gap-x-1.5 gap-y-1">
      <IconPicker :value="selectedIcon" :label="item.label" @select="setIcon" @clear="setIcon()" />
      <Input
        v-model="item.label"
        class="h-8 w-20 shrink-0 text-xs"
        :class="labelsVisible ? '' : 'opacity-50'"
        :placeholder="t('名称')"
        :title="item.label"
        :aria-label="t('信息名称')"
      />
      <ToggleGroup
        v-if="!fixedKind"
        type="single"
        :model-value="item.kind"
        size="xs"
        variant="outline"
        :aria-label="t('信息形式')"
        class="h-6 shrink-0"
        @update:model-value="(v) => v && setKind(v as InfoKind)"
      >
        <ToggleGroupItem
          v-for="k in KINDS"
          :key="k.value"
          :value="k.value"
          class="px-1.5 text-[11px]"
          :title="k.hint"
          :aria-label="k.value === 'link' ? t('链接形式') : t('文本形式')"
          >{{ k.text }}</ToggleGroupItem
        >
      </ToggleGroup>
      <div class="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
        <label
          v-if="isGithub"
          class="flex cursor-pointer items-center gap-1 whitespace-nowrap text-[11px] text-muted-foreground"
          :title="t('简历头部下方显示 GitHub 贡献图')"
        >
          {{ t('贡献图') }}
          <Switch
            :model-value="resolved.showContrib"
            :aria-label="t('显示 GitHub 贡献图')"
            @update:model-value="(v: boolean) => setShowContrib(v)"
          />
        </label>
        <ItemActions
          size="icon-xs"
          suffix="信息"
          remove-label="删除信息"
          :can-up="index > 0"
          :can-down="index < total - 1"
          class="opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
          @up="editor.moveInfo(index, index - 1)"
          @down="editor.moveInfo(index, index + 1)"
          @remove="remove"
        />
      </div>
    </div>

    <div class="mt-1.5">
      <Input
        v-model="item.value"
        class="h-8 w-full text-xs"
        :placeholder="isLink === 'link' ? t('内容（自动识别链接）') : t('内容')"
        :title="item.value"
        :aria-label="t('信息内容')"
      />
      <div v-if="linkHint || workYearsHint" class="mt-1 text-[11px] leading-4 text-amber-700">
        <span v-if="linkHint" data-link-hint>{{
          t('未识别到有效链接，PDF 中不会生成可点击链接')
        }}</span>
        <span v-else-if="workYearsHint">{{ t('填 YYYY-MM 自动换算；也可手填「应届」') }}</span>
      </div>
    </div>
  </div>
</template>
