# sdd-scaffold-cli

把 SDD（规格驱动开发）+ TDD（测试驱动开发）的**长期稳定规则**固化成命令行工具，一句话为新项目或旧项目装好完整工程纪律。不限制技术栈。

配套 Skill：`sdd-tdd-scaffold`（调用本 CLI 生成骨架，再执行头脑风暴、需求溯源、TDD 循环与三段式评审等判断力步骤）已随本仓库分发于 `.workbuddy/skills/sdd-tdd-scaffold/`，clone 即可获取，详见下方「获取配套 Skill」。

## 快速开始

```bash
# 一次性全局安装并注册 sdd 别名（免管理员权限，之后任意目录可直接调用）
node bin/scaffold.mjs install

# 进入任意目录，直接在当前目录下创建项目（无需拼相对路径）
sdd create my-project
sdd create my-ts-lib --preset ts      # 可选 TypeScript 基线
sdd init                              # 进入已有项目目录，就地增量接入

# 未全局安装时，也可用 node 直接调用
node bin/scaffold.mjs create my-project --description "项目简介"
node bin/scaffold.mjs init --dir ../legacy-project
node bin/scaffold.mjs create my-project --dry-run
```

也可通过 `npm install -g .` 使用标准 npm 全局 bin（`sdd`）。

## 全局安装说明

`sdd install [alias]` 会把 CLI 运行时复制到 `~/.sdd-scaffold-cli/`，再在 PATH 中的 bin 目录写轻量 shim（Windows 同时生成 `.cmd` 与 Git Bash shim，POSIX 生成可执行 sh）。可指定 `--bin-dir <dir>`、`--install-dir <dir>`、`--dry-run`、`--force`。若探测到的 bin 目录尚未加入 PATH，命令会输出对应平台的添加提示，不会擅自修改系统环境变量。

## 命令与选项

| 命令 | 说明 |
|---|---|
| `create [name]` | 在当前目录下创建 `<name>` 子目录；省略或 `.` 时就地生成；遇非空目录默认拒绝，需 `--force` |
| `init [--dir <dir>]` | 增量接入已有项目（默认当前目录），只写缺失文件 |
| `install [alias]` | 全局安装并注册别名（默认 `sdd`），支持 `--bin-dir` / `--install-dir` / `--dry-run` / `--force` |
| `--name <pkg>` | 项目名（符合 npm 包名规则），默认取目录名 |
| `--description <text>` | 项目简介，默认 `SDD + TDD 工程项目` |
| `--preset ts` | 仅 `create` 可用，生成 TypeScript + Vitest + ESLint + tsup 基线 |
| `--no-superpowers` | 不内置 `.workbuddy/skills/superpowers/` |
| `--dry-run` | 仅打印将创建/跳过的文件清单 |
| `--force` | 允许覆盖同名生成文件 |
| `--help` | 查看帮助 |

## 生成内容

```
AGENTS.md                      # AI Agent 协作契约与全部稳定规则
docs/SPEC.md                   # SDD 唯一事实源（FR/OUT/DEC 稳定 ID 约定）
docs/ADR/README.md             # 架构决策记录模板
docs/TRACEABILITY.md           # 双向追溯矩阵模板
docs/DESIGN.md                 # 立意与背景
docs/PLAN.md                   # TDD 实施计划模板
README.md                      # 面向人的使用说明
sdd.config.json                # 追溯校验配置（多语言可配）
scripts/check-traceability.mjs # 通用追溯校验门禁（零依赖）
.workbuddy/skills/superpowers/ # 项目级工程方法论技能（可关闭）
```

校验任意项目：`node scripts/check-traceability.mjs <project-dir>`；已有 `package.json` 的项目会自动补齐 `scripts.trace`。

## 获取配套 Skill

配套 Skill 与本仓库同源分发，其他开发者无需另外寻找 zip 或本地安装：

```bash
# 方式 1：以本仓库为 WorkBuddy 工作区打开，自动识别项目级技能
#         或直接复制 .workbuddy/skills/sdd-tdd-scaffold/ 到自己的 ~/.workbuddy/skills/

# 方式 2：一键同步到 WorkBuddy 用户级技能目录（默认 ~/.workbuddy/skills/sdd-tdd-scaffold）
npm run skill:sync -- --dry-run     # 先预览
npm run skill:sync                  # 首次若已有同名技能目录需加 --force
npm run skill:sync -- --force
```

支持 `SKILL_HOME` 环境变量覆盖目标技能根目录；内置 CLI 副本与仓库根运行时逐文件一致，由 `npm run verify` 自动守护（见 [DEC-06](./docs/ADR/DEC-06.md)）。

## 自检

```bash
npm run verify   # node --test + SDD 追溯校验
```

规则与协作见 [AGENTS.md](./AGENTS.md)，唯一事实源见 [docs/SPEC.md](./docs/SPEC.md)，立意见 [docs/DESIGN.md](./docs/DESIGN.md)。
