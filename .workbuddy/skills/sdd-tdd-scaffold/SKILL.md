---
name: sdd-tdd-scaffold
description: "为任意技术栈的新建项目或既有项目建立 SDD（规格驱动开发）+ TDD（测试驱动开发）工程纪律：调用内置零依赖 CLI 生成稳定文档骨架与追溯门禁，再执行头脑风暴、需求溯源、RED-GREEN 循环、三段式评审与规则沉淀。当用户要新建项目、给旧项目接入 SDD/TDD 工作流、提到「按 SDD+TDD 模式创建」「让项目自带开发规则」「sdd-tdd-scaffold」时触发。"
agent_created: true
---

# SDD + TDD 项目创建与迭代工作流

> 本技能 = **内置 CLI（固化长期不变的确定性规则）** + **判断力规则（本文件与 `references/`）**。
> 稳定规则全文见 CLI 生成的 `AGENTS.md`；本技能不复述全文，避免双源漂移。
> 本技能随 `sdd-scaffold-cli` 仓库的 `.workbuddy/skills/sdd-tdd-scaffold/` 一并分发，clone 即可获取，
> 也可在仓库内执行 `npm run skill:sync` 一键同步到 WorkBuddy 用户级技能目录。

## 何时使用

- 新建任意技术栈项目，并要求自带 SDD + TDD 纪律；
- 为既有项目增量接入 SDD + TDD 纪律（不改动原技术栈）；
- 在已接入的项目中推进新需求、修订规格或做代码评审。

## 执行步骤

### 1. 判定场景并调用内置 CLI

内置 CLI 位于 `scripts/cli/`，**零第三方依赖**，只需 Node ≥ 18。若已执行全局安装，可直接用 `sdd` 别名；否则使用本技能目录下的绝对路径调用，不依赖外部仓库路径。

- **一次性全局安装（推荐）**：
  ```bash
  node <skill-dir>/scripts/cli/bin/scaffold.mjs install
  ```
  自包含复制运行时到 `~/.sdd-scaffold-cli/`，并在 PATH 中的 bin 目录注册 `sdd` 别名（Windows 同时写 `.cmd` 与 Git Bash shim）；不改系统环境变量，若 bin 目录不在 PATH 会输出提示。
- **新建项目**（进入目标父目录后直接执行，无需拼相对路径）：
  ```bash
  sdd create my-app --description "<简介>"
  # 未全局安装时等价写法：
  node <skill-dir>/scripts/cli/bin/scaffold.mjs create my-app --description "<简介>"
  ```
  在当前目录下创建 `my-app` 子目录；省略名称或 `create .` 则就地生成。默认技术栈无关，仅生成 `AGENTS.md`、`docs/SPEC.md`、`docs/ADR/README.md`、`docs/TRACEABILITY.md`、`docs/DESIGN.md`、`docs/PLAN.md`、`README.md`、`sdd.config.json`、`scripts/check-traceability.mjs` 与项目级 `.workbuddy/skills/superpowers/`。仅在用户明确要求 TypeScript 工程基线时追加 `--preset ts`；默认不加。
- **既有项目接入**：进入项目目录后先运行 `sdd init --dry-run` 预览，再去掉 `--dry-run` 执行（未全局安装时用 `node <skill-dir>/scripts/cli/bin/scaffold.mjs init --dir <dir>`）。`init` 只写缺失文件，绝不覆盖既有文档、源码或 `scripts.trace`；若已有 `AGENTS.md`，在回复中提醒用户手动合并稳定规则章节。
- 详细选项见 `references/cli-usage.md`。

### 2. 执行 CLI 之外的判断力规则

CLI 不替用户写需求或业务代码。创建/接入完成后，按以下纪律推进，逐条细则见 `references/workflow.md`：

1. **头脑风暴决策门（默认先头脑风暴，可跳过）**：新增需求或规格修订时，先提问澄清 → 给出至少 2 个替代方案与取舍 → 分块确认设计 → 落入 `docs/SPEC.md` 的新 `FR-xx` / `OUT-xx` / `DEC-xx` 与 `docs/ADR/DEC-xx.md`，再进入步骤 3。用户说「跳过头脑风暴，按 X 规格直接做」时直接实施；规格已明确的缺陷修复、机械重构、文档同步无需头脑风暴。
2. **SDD 变更门禁**：改代码前按项目 `AGENTS.md` §2.5 定位 `docs/TRACEABILITY.md` 与 `docs/SPEC.md`，判断「扩展」还是「修订」；触及 ADR「禁止回退提示」必须先征询确认；修订时先改规格与矩阵、后改代码，ID 只增不改不复用。
3. **TDD 铁律**：一个循环只解决一个行为，先写绑定 `FR-xx` 的失败测试（RED），再写最少代码转绿（GREEN），在测试保护下重构，每个循环独立提交；测试前写出的业务代码一律删除。
4. **三段式评审**：每循环核对 ① 规格符合度 ② 决策守护（专门写法是否被无意回退）③ 代码质量；Critical 阻断推进。
5. **规则沉淀与提交规范**：用户每一点可泛化的纠正/补充必须写入项目 `AGENTS.md` 并同步相关文档；提交备注使用 `<type>(<scope>): <English> | <中文> [FR-xx][DEC-xx]`，不改写已推送历史。

### 3. 每轮验证

- 运行 `node scripts/check-traceability.mjs`（或 `npm run trace`）确认 SPEC / ADR / 源码锚点 / 测试用例 / 双向矩阵一致；
- 运行目标项目自身的全量验证命令（如 `npm run verify`、`pytest`、`go test`），全部通过后才允许提交。

## 规则冲突优先级

若生成项目的 `AGENTS.md` 或 `docs/SPEC.md` 与本技能存在细节差异，以**项目内 `AGENTS.md` 与 `docs/SPEC.md` 为准**；本技能只提供创建与迭代流程，不替代项目规格。

## 资源

- `references/workflow.md`：头脑风暴决策门、SDD 门禁、TDD 循环与三段式评审的可执行细则。
- `references/cli-usage.md`：CLI 全部选项、新项目/旧项目操作示例与故障处理。
- `references/adr-template.md`：ADR 页面模板与「禁止回退提示」写法示例。
- `scripts/cli/`：内置零依赖 CLI 完整副本（含 `assets/superpowers/` 项目级技能源）。
