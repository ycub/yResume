const messages: Record<string, string> = {
  // 首页：头部与批量管理
  '{n} 份简历': '{n} resumes',
  '导入 JSON': 'Import JSON',
  新建简历: 'New resume',
  批量管理: 'Batch manage',
  批量操作: 'Batch actions',
  全选: 'Select all',
  取消全选: 'Deselect all',
  '已选 {n} 份': '{n} selected',
  批量删除: 'Delete selected',
  退出批量管理: 'Exit batch mode',
  已设为主简历: 'Set as master resume',
  已取消主简历: 'Master resume cleared',
  保存主简历设置失败: 'Failed to save master resume setting',

  // 首页：搜索、排序与列表
  搜索简历: 'Search resumes',
  搜索名称或岗位: 'Search name or role',
  清空关键词: 'Clear search',
  排序方式: 'Sort by',
  最近更新: 'Last updated',
  名称排序: 'Name',
  最早更新: 'Oldest updated',
  刷新列表: 'Refresh list',
  '显示 {shown} / {total}': 'Showing {shown} / {total}',
  简历列表: 'Resume list',
  '点「新建简历」开始，或导入已有 JSON。':
    'Click "New resume" to start, or import an existing JSON file.',
  '还没有简历。': 'No resumes yet.',
  没有匹配的简历: 'No matching resumes',
  '换个关键词，或清空搜索后查看全部。': 'Try another keyword, or clear the search to see all.',
  清空搜索: 'Clear search',

  // 首页：相对时间
  刚刚: 'Just now',
  '{n} 分钟前': '{n} min ago',
  '{n} 小时前': '{n} hr ago',
  昨天: 'Yesterday',
  '{n} 天前': '{n} days ago',

  // 首页：导入结果
  '已导入 {n} 份简历': 'Imported {n} resumes',
  '{n} 个文件不是有效的简历 JSON：{names}': '{n} files are not valid resume JSON: {names}',
  '{n} 个文件导入失败：{names}': 'Failed to import {n} files: {names}',
  '、': ', ',
  '{names} 等': '{names}, etc.',

  // 简历卡片
  '选择 {name}': 'Select {name}',
  '取消选择 {name}': 'Deselect {name}',
  '打开 {name}': 'Open {name}',
  主简历: 'Master',
  '更新于 {time}': 'Updated {time}',
  '设为主简历 {name}': 'Set {name} as master',
  '取消主简历 {name}': 'Unset {name} as master',
  '重命名 {name}': 'Rename {name}',
  '复制 {name}': 'Duplicate {name}',
  '删除 {name}': 'Delete {name}',
  删除这份简历: 'Delete this resume',

  // 新建 / 复制简历
  '复制「{name}」': 'Duplicate "{name}"',
  '会连同内容和版式一起复制，随时可以改。':
    'Content and layout are copied too, and you can change them anytime.',
  '文件名用于标识简历，也作为导出文件的名称；内容可以稍后再改。':
    'The file name identifies the resume and is used as the exported file name; you can edit the content later.',
  文件名: 'File name',
  '如：前端-张三': 'e.g. Frontend - John Doe',
  起始内容: 'Starting content',
  取消: 'Cancel',
  创建并进入编辑: 'Create and edit',
  创建失败: 'Failed to create',
  '已套用「{preset}」模板，示例文案记得替换':
    'Applied the "{preset}" template. Remember to replace the sample text.',
  空白简历: 'Blank resume',
  '只有区块骨架，内容全部自己填': 'Section skeleton only, fill in everything yourself',
  '应届生 / 校招': 'New graduate / Campus',
  '教育经历在前，实习与项目补足经历': 'Education first, internships and projects fill out the rest',
  技术社招: 'Experienced engineer',
  '工作经历为主线，技能与教育靠后': 'Work experience leads, skills and education follow',
  '产品 / 运营': 'Product / Operations',
  '按公司排经历，强调数据结果': 'Experience grouped by company, results emphasized',

  // 重命名简历
  重命名简历: 'Rename resume',
  '文件名用于标识简历，也作为导出文件的名称。':
    'The file name identifies the resume and is used as the exported file name.',
  保存: 'Save',
  '已重命名为「{name}」': 'Renamed to “{name}”',
  重命名失败: 'Rename failed',

  // 删除简历
  删除简历: 'Delete resume',
  '删除 {n} 份简历': 'Delete {n} resumes',
  '删除选中的 {n} 份简历？此操作不可恢复（可先导出备份）。':
    'Delete the {n} selected resumes? This cannot be undone (export a backup first if needed).',
  '删除「{name}」？此操作不可恢复（可先导出备份）。':
    'Delete "{name}"? This cannot be undone (export a backup first if needed).',
  删除: 'Delete',
  '保存失败，请重试后再删除': 'Save failed. Try again before deleting.',
  '删除失败 {failed} 份，已删除 {deleted} 份': 'Failed to delete {failed}, deleted {deleted}',
  '已删除 {n} 份简历': 'Deleted {n} resumes',
  '已删除「{name}」': 'Deleted "{name}"',

  // 标题栏
  文件: 'File',
  导入简历: 'Import resume',
  关于: 'About',
  设置: 'Settings',
  最小化: 'Minimize',
  最大化: 'Maximize',
  还原: 'Restore',
  关闭: 'Close',

  // 关于弹窗
  '关于 yResume': 'About yResume',
  本地优先的简历制作工具: 'A local-first resume builder',
  版本: 'Version',
  '读取中…': 'Loading…',
  运行环境: 'Runtime',
  'Windows 桌面版（Tauri）': 'Windows desktop (Tauri)',
  浏览器预览: 'Browser preview',
  技术栈: 'Tech stack',
  许可证: 'License',
  '打开 GitHub 仓库': 'Open GitHub repository',
  'GitHub 仓库': 'GitHub repository',
}

export default messages
