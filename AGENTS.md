<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

## UI SDK

The UI layer is built on ui-sdk (vercel-labs/ui). Before using it, read `node_modules/@ui-sdk/vue/docs/llms.txt`. To build a new custom component, search `node_modules/@ui-sdk/vue/docs/core.md` by heading and read `rendering.md` next to it.

App-specific wrappers live in `src/components/ui`. They keep this app's Tailwind look, so style the parts through their `data-*` state attributes (`data-pressed`, `data-checked`, `data-highlighted`, `data-starting-style`, …) instead of re-implementing behavior.

## 浏览器验收（AI）

改完 UI 后自己验收，不依赖用户手动点击：

1. `vp build` 后启动临时预览：`vp preview --port 4174 --strictPort --host 127.0.0.1`。
2. 用 `agent-browser` 独立会话：先 `agent-browser session id --scope worktree --prefix yresume`，之后每条命令加 `--session <名>`。
3. 视口设为桌面宽度（≥1280）：`agent-browser set viewport 1440 900`。低于 1280 时预览区在「编辑」视图里隐藏，量不到分页。
4. 用合成简历验证，不动用户真实数据：`agent-browser upload "input[type=file]" <json>` 导入，再点卡片进入编辑器。
5. 预览切到分页：点「切换预览模式」；页数用 `agent-browser eval "document.querySelectorAll('[data-testid=preview-page]').length"` 读取。
6. 收尾：`agent-browser close`，并结束预览进程（`Get-NetTCPConnection -LocalPort 4174 -State Listen` 后停对应 PID）。

浏览器预览走 IndexedDB，与桌面端数据隔离；同一 origin 会保留上次导入的数据，换端口即可换 origin。

## 简历数据约定（给 agent）

- 数据目录来自配置 `config.json` 的 `dataDir`，简历是其中的 `resumes/<名称>.json`，普通 JSON 文件。
- `masterResumeId` 指向主简历：包含全部经历的唯一事实来源。生成投递版本时只基于它改写，不得编造事实。
- 应用内置 MCP（默认 `http://127.0.0.1:9527/mcp`，可在 设置 → MCP 中启停与改端口）；工具见 `yresume_get_schema`。`yresume_get_master_resume` 返回主简历，生成版本后用 `yresume_create_resume` 新建，不要覆盖主简历。
