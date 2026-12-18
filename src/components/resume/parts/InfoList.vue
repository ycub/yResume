<script setup lang="ts">
import { computed } from 'vue'
import { iconOf } from './info-icons'
import { resolveTheme } from '../../../lib/resume-theme'
import { t } from '~/lib/i18n'
import {
  infoLinkTarget,
  visibleInfos,
  type InfoItem,
  type ResumeData,
} from '../../../lib/resume-model'

const props = defineProps<{ data: ResumeData }>()

const list = computed(() =>
  visibleInfos(props.data).filter((item) => item.value.trim() || infoLinkTarget(item)),
)

const resolved = computed(() => resolveTheme(props.data.theme))
const displayValue = (item: InfoItem) => item.value.trim() || infoLinkTarget(item)
const isExternal = (href: string) => /^https?:/i.test(href)

/** 链接形式保留 a[href]，打印出的静态 HTML 里链接仍可跳转 */
function tagOf(item: InfoItem) {
  return infoLinkTarget(item) ? 'a' : 'span'
}

function attrsOf(item: InfoItem) {
  const href = infoLinkTarget(item)
  if (!href) return {}
  return {
    href,
    rel: isExternal(href) ? 'noopener noreferrer' : undefined,
    target: isExternal(href) ? '_blank' : undefined,
  }
}
</script>

<template>
  <div class="r-infos" :aria-label="t('信息')">
    <component
      :is="tagOf(item)"
      v-for="(item, i) in list"
      :key="i"
      class="r-info"
      v-bind="attrsOf(item)"
    >
      <component
        :is="iconOf(item)"
        v-if="resolved.showInfoIcons && iconOf(item)"
        class="r-info-icon"
        aria-hidden="true"
      />
      <span v-if="resolved.showInfoLabels && item.label" class="r-info-label">{{
        t('{label}：', { label: item.label })
      }}</span
      ><span>{{ displayValue(item) }}</span>
    </component>
  </div>
</template>
