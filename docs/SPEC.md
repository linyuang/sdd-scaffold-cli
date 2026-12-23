# 规格说明书（SDD 唯一事实源）

> **SDD 约定**：本文件是本 CLI 需求的唯一事实源。`FR-xx` 为功能需求，`OUT-xx` 为非目标，`DEC-xx` 为架构决策（详见 `docs/ADR/`）。
> **ID 一旦分配永久不复用、不重排**；需求变更时以 `SUPERSEDED` 标注旧条目并新增新 ID。
> 任何代码改造前必须按 `AGENTS.md` §2.5 完成需求溯源。

## 1. 功能需求（FR）

| ID | 需求描述 | 验收要点 |
|---|---|---|
| `FR-01` | `create <dir>` 生成技术栈无关的 SDD 文档骨架 | 生成 `AGENTS.md`、`docs/SPEC.md`、`docs/ADR/README.md`、`docs/TRACEABILITY.md`、`docs/DESIGN.md`、`docs/PLAN.md`、`README.md`、`sdd.config.json`；不含任何业务 FR/DEC 条目 |
| `FR-02` | 生成通用追溯校验脚本 `scripts/check-traceability.mjs` | 支持 `sdd.config.json` 配置目录与扩展名、多语言注释锚点、防绕过（伪锚点/假覆盖/幽灵测试/路径穿越）；不依赖第三方库 |
| `FR-03` | `init` 增量接入已有项目 | 仅写入缺失文件，绝不覆盖、删除或改写既有文件与代码；保留原技术栈 |
| `FR-04` | 可选内置项目级 superpowers 技能 | 默认复制 `.workbuddy/skills/superpowers/`（7 个文件）；`--no-superpowers` 时跳过 |
| `FR-05` | 非空目标目录保护与 `--force` 语义 | `create` 遇非空目录默认报错退出，仅在显式 `--force` 时允许覆盖同名生成文件 |
| `FR-06` | `--dry-run` 预演 | 仅打印将创建/跳过的文件清单，不创建目录、不写任何文件 |
| `FR-07` | `--name` / `--description` 参数化与合法性校验 | 显式 `--name` 须符合 npm 包名规则（小写字母、数字、`-`、`_`、`@scope/`），非法值报清晰错误并退出；缺省由目录名推导时自动清洗为合法包名（兼容大写、空格、中文目录） |
| `FR-08` | 可选 `--preset ts` 生成 TypeScript 工程基线 | 仅在显式指定时生成 `package.json`（含 `trace` 并接入 `verify`）、`tsconfig.json`、`vitest.config.ts`、`tsup.config.ts`、`eslint.config.mjs`（禁 `as` 断言）、`.gitignore`、`src/index.ts` |
| `FR-09` | 已有 `package.json` 注入 `trace` 脚本 | 当目标存在 `package.json` 且无 `scripts.trace` 时，注入 `node scripts/check-traceability.mjs`；已有 `trace` 时保持原样；`--dry-run` 不改写 |
| `FR-10` | `install [alias]` 全局安装与别名注册（默认 `sdd`） | 自包含复制 CLI 运行时到用户安装目录，在 PATH 中的 bin 目录生成跨平台别名 shim（Windows 写 `.cmd` 与 bash shim，POSIX 写可执行 sh）；重复执行幂等；遇外部同名命令默认报错除非 `--force`；支持 `--dry-run`；目标 bin 目录不在 PATH 时输出明确修复提示；不擅自修改系统环境变量 |
| `FR-11` | 当前目录默认语义 | `create <name>` 在当前工作目录下创建 `<name>` 子目录；`create` 无参、`create .` 与 `init` 均在当前目录就地生成；`--dir` 与位置参数互斥；`--name` 缺省时按最终目标目录名推导 |
| `FR-12` | 随仓库分发配套 Skill 资产与一键同步 | 项目内 `.workbuddy/skills/sdd-tdd-scaffold/` 提供完整 Skill（`SKILL.md`、`references/`、内置 CLI 副本与 `assets/superpowers/`），clone 即可获取；`npm run skill:sync` 可将其同步到 WorkBuddy 用户级技能目录（默认 `~/.workbuddy/skills/sdd-tdd-scaffold`，支持 `SKILL_HOME` 覆盖、`--dry-run`、幂等与外部同名目录冲突保护） |

## 2. 非目标（OUT）

| ID | 非目标 |
|---|---|
| `OUT-01` | 不替用户编写业务代码、业务需求或 ADR 决策正文（由 Skill 在头脑风暴后产出） |
| `OUT-02` | 不修改已有项目的构建工具、依赖、源码或测试框架 |
| `OUT-03` | 不自动执行 `git init` / `gh repo create` / `npm install` |

## 3. 架构决策索引（DEC）

| ID | 决策标题 | 守护测试 |
|---|---|---|
| `DEC-01` | 零第三方依赖，仅用 Node 内置模块实现 | `tests/cli-create.test.mjs` |
| `DEC-02` | 稳定规则固化在模板单一事实源，Skill 只承载判断力规则 | `tests/cli-create.test.mjs` |
| `DEC-03` | `init` 默认不覆盖已有文件，保护旧项目技术栈 | `tests/cli-init.test.mjs` |
| `DEC-04` | 追溯校验配置驱动 + 多语言自动识别，不绑定 TS | `tests/trace-check.test.mjs` |
| `DEC-05` | 全局别名采用「自包含副本 + PATH shim」，不依赖 npm 全局前缀、不改系统环境变量 | `tests/cli-install.test.mjs` |
| `DEC-06` | 项目内 Skill 为唯一事实源，内置 CLI 副本与根运行时逐文件一致，禁止手工双份维护 | `tests/skill-bundle.test.mjs`、`tests/skill-sync-hardening.test.mjs`、`tests/skill-symlink-hardening.test.mjs`、`tests/skill-realpath-hardening.test.mjs` |

## 4. 追溯关系

`FR-xx` / `DEC-xx` → `docs/TRACEABILITY.md`（双向矩阵）→ 测试文件与 `src/` 中的 `@spec` / `@decision` / `@guard` 锚点 → 中英双语提交备注中的 `[FR-xx][DEC-xx]` 标记。自动化校验命令：`npm run trace`（已接入 `npm run verify`）。
