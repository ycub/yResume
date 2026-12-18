<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown } from '@lucide/vue'
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerInput,
  ColorPickerSlider,
  ColorPickerSliderThumb,
  ColorPickerSwatch,
} from '@ui-sdk/vue/color-picker'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { NativeSelect, numberOptions } from '@/components/ui/native-select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Slider } from '@/components/ui/slider'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible'
import { type ResumeData } from '~/lib/resume-model'
import { t } from '~/lib/i18n'
import {
  ACCENT_PRESETS,
  DENSITY_PRESETS,
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_OPTIONS,
  LINE_HEIGHT_MAX,
  LINE_HEIGHT_MIN,
  LINE_HEIGHT_STEP,
  PAGE_MARGIN_OPTIONS,
  PARAGRAPH_SPACING_OPTIONS,
  RESUME_LAYOUTS,
  SECTION_HEADING_ALIGNS,
  SECTION_HEADING_FONTS,
  SECTION_HEADING_STYLES,
  SECTION_SPACING_OPTIONS,
  resolveTheme,
  type DensityPreset,
  type ResumeFontFamily,
  type ResumeLayout,
  type ResumeTheme,
  type SectionHeadingAlign,
  type SectionHeadingFont,
  type SectionHeadingStyle,
} from '~/lib/resume-theme'

const props = defineProps<{
  data: ResumeData
  editor: {
    setTheme: (patch: Partial<ResumeTheme>) => void
  }
}>()

const resolved = computed(() => resolveTheme(props.data.theme))
function set(patch: Partial<ResumeTheme>) {
  props.editor.setTheme(patch)
}

// 整体密度 = 行高 + 区块距 + 段落距 的一键组合
const activePreset = computed(() => {
  const r = resolved.value
  return (
    DENSITY_PRESETS.find(
      (p) =>
        Math.abs(p.lineHeight - r.lineHeight) < 0.001 &&
        p.sectionSpacing === r.sectionSpacing &&
        p.paragraphSpacing === r.paragraphSpacing,
    )?.key ?? ''
  )
})

function applyPreset(p: DensityPreset) {
  set({
    lineHeight: p.lineHeight,
    sectionSpacing: p.sectionSpacing,
    paragraphSpacing: p.paragraphSpacing,
  })
}

function resetStyle() {
  set({
    fontFamily: 'system',
    fontSize: 13,
    lineHeight: 1.8,
    pageMargin: 16,
    sectionSpacing: 27,
    paragraphSpacing: 7,
    accent: '#1f2937',
    layout: 'single',
    sectionHeadingStyle: 'underline',
    sectionHeadingAlign: 'left',
    sectionHeadingBold: true,
    sectionHeadingFont: 'inherit',
  })
}

// 主题常量里的 label 是 getter，包一层 computed 才能在切换语言后重新取到
const headingStyleOptions = computed(() =>
  SECTION_HEADING_STYLES.map((o) => ({ value: o.value, label: o.label })),
)
const headingFontOptions = computed(() =>
  SECTION_HEADING_FONTS.map((o) => ({
    value: o.value,
    label: o.label,
    style: o.css ? { fontFamily: o.css } : undefined,
  })),
)

const fontOptions = computed(() =>
  FONT_FAMILY_OPTIONS.map((f) => ({
    value: f.value,
    label: f.label,
    style: { fontFamily: f.css },
  })),
)
const fontSizeOptions = numberOptions(FONT_SIZE_OPTIONS, 'px')
const marginOptions = numberOptions(PAGE_MARGIN_OPTIONS, 'mm')
const sectionOptions = numberOptions(SECTION_SPACING_OPTIONS, 'px')
const paragraphOptions = numberOptions(PARAGRAPH_SPACING_OPTIONS, 'px')
</script>

<template>
  <div class="space-y-4 text-xs">
    <Collapsible default-open class="space-y-2">
      <CollapsibleTrigger>
        {{ t('布局') }}
        <ChevronDown
          class="size-3.5 shrink-0 text-muted-foreground transition-transform"
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div class="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <Label class="text-xs font-normal whitespace-nowrap text-muted-foreground">{{
            t('版式')
          }}</Label>
          <ToggleGroup
            type="single"
            :model-value="resolved.layout"
            size="sm"
            variant="outline"
            :aria-label="t('版式')"
            class="justify-self-end"
            @update:model-value="(v) => v && set({ layout: v as ResumeLayout })"
          >
            <ToggleGroupItem
              v-for="l in RESUME_LAYOUTS"
              :key="l.value"
              :value="l.value"
              class="px-3 text-xs"
              >{{ l.label }}</ToggleGroupItem
            >
          </ToggleGroup>
        </div>
      </CollapsiblePanel>
    </Collapsible>

    <Collapsible default-open class="space-y-2">
      <CollapsibleTrigger>
        {{ t('区块标题') }}
        <ChevronDown
          class="size-3.5 shrink-0 text-muted-foreground transition-transform"
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div class="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <Label
            for="style-heading-style"
            class="text-xs font-normal whitespace-nowrap text-muted-foreground"
            >{{ t('样式') }}</Label
          >
          <NativeSelect
            id="style-heading-style"
            :model-value="resolved.sectionHeadingStyle"
            :options="headingStyleOptions"
            @update:model-value="(v) => set({ sectionHeadingStyle: v as SectionHeadingStyle })"
          />
        </div>
        <div class="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <Label class="text-xs font-normal whitespace-nowrap text-muted-foreground">{{
            t('对齐')
          }}</Label>
          <ToggleGroup
            type="single"
            :model-value="resolved.sectionHeadingAlign"
            size="sm"
            variant="outline"
            :aria-label="t('区块标题对齐')"
            class="justify-self-end"
            @update:model-value="(v) => v && set({ sectionHeadingAlign: v as SectionHeadingAlign })"
          >
            <ToggleGroupItem
              v-for="a in SECTION_HEADING_ALIGNS"
              :key="a.value"
              :value="a.value"
              class="px-2.5 text-xs"
              >{{ a.label }}</ToggleGroupItem
            >
          </ToggleGroup>
        </div>
        <div class="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <Label
            for="style-heading-font"
            class="text-xs font-normal whitespace-nowrap text-muted-foreground"
            >{{ t('字体') }}</Label
          >
          <NativeSelect
            id="style-heading-font"
            :model-value="resolved.sectionHeadingFont"
            :options="headingFontOptions"
            @update:model-value="(v) => set({ sectionHeadingFont: v as SectionHeadingFont })"
          />
        </div>
        <div class="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <Label class="text-xs font-normal whitespace-nowrap text-muted-foreground">{{
            t('加粗')
          }}</Label>
          <Switch
            :model-value="resolved.sectionHeadingBold"
            :aria-label="t('区块标题加粗')"
            class="justify-self-end"
            @update:model-value="(v: boolean) => set({ sectionHeadingBold: v })"
          />
        </div>
      </CollapsiblePanel>
    </Collapsible>

    <Collapsible default-open class="space-y-2">
      <CollapsibleTrigger>
        {{ t('正文') }}
        <ChevronDown
          class="size-3.5 shrink-0 text-muted-foreground transition-transform"
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div class="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <Label
            for="style-density"
            class="text-xs font-normal whitespace-nowrap text-muted-foreground"
            >{{ t('整体密度') }}</Label
          >
          <ToggleGroup
            type="single"
            :model-value="activePreset"
            size="sm"
            variant="outline"
            :aria-label="t('整体密度')"
            class="justify-self-end"
            @update:model-value="(v) => v && applyPreset(DENSITY_PRESETS.find((p) => p.key === v)!)"
          >
            <ToggleGroupItem
              v-for="p in DENSITY_PRESETS"
              :key="p.key"
              :value="p.key"
              class="px-2.5 text-xs"
              >{{ p.label }}</ToggleGroupItem
            >
          </ToggleGroup>
        </div>
        <div class="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <Label
            for="style-font-family"
            class="text-xs font-normal whitespace-nowrap text-muted-foreground"
            >{{ t('字体') }}</Label
          >
          <NativeSelect
            id="style-font-family"
            :model-value="resolved.fontFamily"
            :options="fontOptions"
            @update:model-value="(v) => set({ fontFamily: v as ResumeFontFamily })"
          />
        </div>
        <div class="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <Label
            for="style-font-size"
            class="text-xs font-normal whitespace-nowrap text-muted-foreground"
            >{{ t('字号') }}</Label
          >
          <NativeSelect
            id="style-font-size"
            :model-value="resolved.fontSize"
            :options="fontSizeOptions"
            @update:model-value="(v) => set({ fontSize: Number(v) })"
          />
        </div>
        <div class="flex items-center gap-2">
          <Label
            for="style-line-height"
            class="shrink-0 text-xs font-normal text-muted-foreground"
            >{{ t('行高') }}</Label
          >
          <Slider
            id="style-line-height"
            :model-value="[resolved.lineHeight]"
            :min="LINE_HEIGHT_MIN"
            :max="LINE_HEIGHT_MAX"
            :step="LINE_HEIGHT_STEP"
            :aria-label="t('行高')"
            class="min-w-0 flex-1"
            @update:model-value="(v) => v && set({ lineHeight: v[0] })"
          />
          <span class="w-8 text-right tabular-nums">{{ resolved.lineHeight }}</span>
        </div>
      </CollapsiblePanel>
    </Collapsible>

    <Collapsible default-open class="space-y-2">
      <CollapsibleTrigger>
        {{ t('间距') }}
        <ChevronDown
          class="size-3.5 shrink-0 text-muted-foreground transition-transform"
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div class="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <Label
            for="style-page-margin"
            class="text-xs font-normal whitespace-nowrap text-muted-foreground"
            >{{ t('页边距') }}</Label
          >
          <NativeSelect
            id="style-page-margin"
            :model-value="resolved.pageMargin"
            :options="marginOptions"
            @update:model-value="(v) => set({ pageMargin: Number(v) })"
          />
        </div>
        <div class="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <Label
            for="style-section-spacing"
            class="text-xs font-normal whitespace-nowrap text-muted-foreground"
            >{{ t('区块距') }}</Label
          >
          <NativeSelect
            id="style-section-spacing"
            :model-value="resolved.sectionSpacing"
            :options="sectionOptions"
            @update:model-value="(v) => set({ sectionSpacing: Number(v) })"
          />
        </div>
        <div class="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <Label
            for="style-paragraph-spacing"
            class="text-xs font-normal whitespace-nowrap text-muted-foreground"
            >{{ t('段落距') }}</Label
          >
          <NativeSelect
            id="style-paragraph-spacing"
            :model-value="resolved.paragraphSpacing"
            :options="paragraphOptions"
            @update:model-value="(v) => set({ paragraphSpacing: Number(v) })"
          />
        </div>
      </CollapsiblePanel>
    </Collapsible>

    <Collapsible default-open class="space-y-2">
      <CollapsibleTrigger>
        {{ t('强调色') }}
        <ChevronDown
          class="size-3.5 shrink-0 text-muted-foreground transition-transform"
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div class="grid w-fit grid-cols-6 gap-1.5">
          <button
            v-for="c in ACCENT_PRESETS"
            :key="c"
            type="button"
            class="size-6 rounded-full border border-border"
            :class="resolved.accent.toLowerCase() === c ? 'ring-ring ring-2 ring-offset-1' : ''"
            :style="{ background: c }"
            :aria-label="t('强调色 {color}', { color: c })"
            @click="set({ accent: c })"
          />
          <ColorPicker
            :value="resolved.accent"
            :aria-label="t('自定义强调色')"
            space="hsv"
            format="hex"
            @value-change="(v: string) => set({ accent: v })"
          >
            <Popover>
              <PopoverTrigger
                variant="ghost"
                class="relative size-6 rounded-full border border-border p-0"
              >
                <ColorPickerSwatch
                  class="block size-full rounded-full bg-[var(--color-picker-color)]"
                />
                <span class="sr-only">{{ t('自定义强调色') }}</span>
              </PopoverTrigger>
              <PopoverContent side="bottom" align="end" class="w-60 space-y-2 p-3">
                <ColorPickerArea class="h-28 w-full rounded-md bg-[var(--color-area-background)]">
                  <ColorPickerAreaThumb class="cp-thumb" />
                </ColorPickerArea>
                <ColorPickerSlider
                  channel="hue"
                  class="h-3 w-full rounded-full bg-[var(--color-slider-background)]"
                >
                  <ColorPickerSliderThumb class="cp-thumb" />
                </ColorPickerSlider>
                <ColorPickerInput
                  :aria-label="t('强调色')"
                  class="h-8 w-full rounded-md border border-border bg-transparent px-2 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </PopoverContent>
            </Popover>
          </ColorPicker>
        </div>
      </CollapsiblePanel>
    </Collapsible>

    <div class="flex justify-end border-t border-border pt-3">
      <Button
        variant="link"
        size="xs"
        class="text-muted-foreground hover:text-foreground"
        @click="resetStyle"
      >
        {{ t('恢复默认样式') }}
      </Button>
    </div>
  </div>
</template>

<style scoped>
.cp-thumb {
  width: 14px;
  height: 14px;
  border-radius: 9999px;
  border: 2px solid #fff;
  box-shadow: 0 0 0 1px rgb(0 0 0 / 0.25);
  background: var(--color-picker-color);
  translate: -50% -50%;
}
</style>
