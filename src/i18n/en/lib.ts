const messages: Record<string, string> = {
  // 自动保存
  '待自动保存…': 'Waiting to auto-save…',
  '已自动保存 {time}': 'Auto-saved at {time}',
  '保存失败：{msg}（Ctrl+S 重试）': 'Save failed: {msg} (press Ctrl+S to retry)',
  存储错误: 'Storage error',
  '（{msg}）': ' ({msg})',
  // 简历存储
  '读取简历文件失败（HTTP {status}）': 'Failed to read resume files (HTTP {status})',
  '读取简历失败（HTTP {status}）': 'Failed to read resume (HTTP {status})',
  '保存简历失败（HTTP {status}）': 'Failed to save resume (HTTP {status})',
  '删除简历失败（HTTP {status}）': 'Failed to delete resume (HTTP {status})',
  '浏览器版本使用浏览器内部存储，无需设置数据目录':
    'The browser version stores resumes in the browser; no data folder is needed',
  请填写文件名: 'Enter a file name',
  '文件名不能超过 80 个字符': 'File name cannot exceed 80 characters',
  '文件名不能以 . 开头': 'File name cannot start with a dot',
  '文件名不能包含 \\ / : * ? " < > |': 'File name cannot contain \\ / : * ? " < > |',
  文件名不能包含控制字符: 'File name cannot contain control characters',
  '文件名不能以空格或 . 结尾': 'File name cannot end with a space or a dot',
  '文件名不能使用 Windows 保留名称': 'File name cannot use a reserved Windows name',
  同名简历已存在: 'A resume with this name already exists',
  简历不存在: 'Resume not found',
  // 导出
  浏览器预览无法打开导出目录: 'The browser preview cannot open the export folder',
  '预览内容为空，无法导出': 'Preview is empty, nothing to export',
  'PDF 字体加载失败：{status}': 'Failed to load the PDF font: {status}',
  未找到简历内容: 'Resume content not found',
  '预览未就绪，请稍后重试': 'Preview is not ready yet, try again in a moment',
  '已导出 {name}': 'Exported {name}',
  打开文件: 'Open file',
  打开文件失败: 'Failed to open the file',
  'PDF 导出失败，请重试': 'PDF export failed, please retry',
  '图片导出失败，请重试': 'Image export failed, please retry',
  打开导出目录失败: 'Failed to open the export folder',
  // 编辑器页面
  '保存失败，请重试后再离开': 'Save failed. Try again before leaving',
  '丢弃本次打开编辑器后的全部修改？': 'Discard all changes made since this editor was opened?',
  '已重命名为「{name}」': 'Renamed to “{name}”',
  重命名失败: 'Rename failed',
  // MCP 客户端
  '通用 JSON': 'Generic JSON',
  // 版面
  单栏: 'Single column',
  双栏: 'Two columns',
  单行: 'Single row',
  双列: 'Two columns',
  左: 'Left',
  上: 'Top',
  右: 'Right',
  // 区块标题样式
  下划线: 'Underline',
  色块: 'Color band',
  竖线: 'Vertical bar',
  无装饰: 'Plain',
  左对齐: 'Left',
  居中: 'Center',
  // 字体
  系统默认: 'System default',
  苹方: 'PingFang SC',
  微软雅黑: 'Microsoft YaHei',
  宋体: 'SimSun',
  思源黑体: 'Noto Sans SC',
  思源宋体: 'Noto Serif SC',
  跟随正文: 'Match body text',
  // 整体密度
  紧凑: 'Compact',
  标准: 'Standard',
  宽松: 'Airy',
  // 简历文档
  'GitHub 贡献': 'GitHub contributions',
  '{user} 近一年贡献': 'Contributions by {user} over the past year',
  '近一年 {n} 次贡献': '{n} contributions over the past year',
  '{label}：': '{label}: ',
  // 校验与换算
  请填写姓名: 'Enter your name',
  '{y} 年 {mo} 个月': '{y} yr {mo} mo',
  '{y} 年': '{y} yr',
  '{mo} 个月': '{mo} mo',
  // 渲染任务
  '分页测量失败：简历未渲染': 'Page measurement failed: the resume was not rendered',
  '导出失败：未返回文件路径': 'Export failed: no file path was returned',
}

export default messages
