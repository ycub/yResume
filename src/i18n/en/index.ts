import common from './common'
import home from './home'
import editor from './editor'
import settings from './settings'
import lib from './lib'

/** 中文原文 → 英文；缺失的条目回退中文原文 */
const en: Record<string, string> = {
  ...common,
  ...home,
  ...editor,
  ...settings,
  ...lib,
}

export default en
