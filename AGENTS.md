# AGENTS.md — 给参与本项目 AI Agent 的阅读与协作规范

> 本文件是项目入口契约。修改本仓库代码前，必须先完整阅读本文件、`docs/SPEC.md`（SDD 唯一事实源）、
> `docs/TRACEABILITY.md`（双向追溯矩阵）、`docs/DESIGN.md`（立意与背景）与 `docs/PLAN.md`（实施计划）。

## 1. 项目定位

`sdd-scaffold-cli` 是 SDD + TDD 工程纪律的**稳定层固化工具**：技术栈无关地生成新项目骨架，
并允许旧项目增量接入；不做业务需求分析与代码编写（由配套 Skill `sdd-tdd-scaffold` 承担）。
配套 Skill 随本仓库 `.workbuddy/skills/sdd-tdd-scaffold/` 一并分发，其他开发者 clone 即可获取。
远端仓库：`https://github.com/linyuang/sdd-scaffold-cli`；开发分支 `dev/cli` → `main`。

## 2. 必须遵守的工作流（TDD 铁律）

1. **先立项，后写代码**：需求变更先更新 `docs/DESIGN.md` 与 `docs/PLAN.md`。
2. **RED → GREEN → REFACTOR → Commit**，一个循环只解决一个行为：先写失败测试并确认失败原因是功能未实现；再写最少代码转绿；在测试保护下重构；每个循环独立提交。
3. **测试前写出的业务代码一律删除**，从测试重新推导实现。
4. **禁止**：先实现后补测试、只凑覆盖率的空测试、跳过 RED 直接提交、隐瞒失败。
5. 提交前必须执行 `npm run verify`（`test` + `trace`）。
6. **禁止类型强行断言**（若项目含 TS 源码）：禁用 `as` / `<T>`，使用类型守卫与 `in` 窄化。
7. **代码必须补充注释**：简体中文，文件头说明职责，导出 API 带 JSDoc，关键逻辑解释「为什么」。
8. **用户纠正自动沉淀为开发规则**：每一点可泛化纠正都写入本文件并同步相关文档。
9. **提交备注必须含中文版并附需求标识**：`<type>(<scope>): <English summary> | <中文摘要> [FR-xx][DEC-xx]`。
10. **SDD 变更门禁**：改代码前必须完成需求溯源，见 §2.5。

### 2.1 类型安全规则（强制）

- 本项目为纯 ESM JavaScript（零依赖）；若新增 TS 文件则沿用 §2.1 禁断言规则：禁止 `as T`、`<T>value`，改用类型守卫、`in` 窄化、泛型与 `satisfies`。

### 2.2 代码注释规则（强制）

- **源码文件头**：说明模块职责、主流程与设计约束。
- **导出 API**：JSDoc 写清语义、默认值、边界与失败行为。
- **关键逻辑**：解释「为什么」，尤其是防覆盖、防绕过、跨语言识别等非显然逻辑。
- **注释语言**：简体中文；术语、标识符保留原文；禁止逐行复述与过时注释。
- **SDD 溯源锚点（强制）**：关键逻辑上方标注 `@spec FR-xx`、`@decision DEC-xx`、`@guard tests/xxx.test.mjs`，由 `npm run trace` 自动校验。

### 2.3 规则沉淀机制（强制）

- 用户后续提出的每一点纠正与补充，只要能抽象为通用开发规则，必须总结并写入本文件，并按需同步 `docs/DESIGN.md`、`docs/PLAN.md`、`README.md`；规则更新与代码修改一并提交，回复中简要说明沉淀了哪条规则。

### 2.4 Git 提交备注规范（强制）

- **格式**：`<type>(<scope>): <English summary> | <中文摘要> [FR-xx][DEC-xx]`
- 保留 Conventional Commits 英文前缀，`|` 后附简体中文摘要；涉及具体需求/决策的提交逐个列出 ID，不使用范围省略号；纯文档/工程基线提交可省略标识。
- 已推送的公开仓库提交不改写历史、不 force push。

### 2.5 SDD 变更门禁（强制）

1. **定位溯源**：在 `docs/TRACEABILITY.md` 定位对应 `FR-xx` / `DEC-xx`，阅读 `docs/SPEC.md` 与 `docs/ADR/DEC-xx.md` 全文。
2. **判断意图**：区分「按规格扩展」与「修订规格」；触及 ADR「禁止回退提示」时视为修订，先停下来征询用户确认。
3. **先改规格，后改代码**：规格修订时先更新 `docs/SPEC.md`（旧条目 `SUPERSEDED`、新增 ID，不复用不重排）、对应 ADR、矩阵与计划，评审通过后再动代码。
4. **测试先行与提交绑定**：先写绑定 ID 的失败测试（RED），再实现（GREEN），提交附 `[FR-xx][DEC-xx]`。

**自动化门禁**：`npm run trace` 接入 `npm run verify`；校验失败即视为规则违规，禁止提交。

### 2.6 头脑风暴默认策略

- 新增需求或规格修订默认先头脑风暴：提问澄清需求 → 探索至少 2 个替代方案与取舍 → 分块确认设计 → 落入 `SPEC.md` 与 ADR，再进入 §2.5 与 TDD；用户说「跳过头脑风暴，按 X 规格直接做」时可直接实施。规格已明确的缺陷修复、机械重构与文档同步无需头脑风暴。
- 项目级技能 `.workbuddy/skills/superpowers/` 由本 CLI 从 `assets/superpowers/` 生成并随目标项目分发，技能不可用时按本文件内联纪律执行。

## 3. 常用命令

| 命令 | 作用 |
|---|---|
| `npm test` | Node 内置测试运行器全量测试 |
| `npm test tests/trace-check.test.mjs` | 运行单个 TDD 循环测试 |
| `npm run trace` | SDD 追溯校验 |
| `npm run verify` | 提交前总校验（test + trace） |
| `node bin/scaffold.mjs install` | 全局安装并注册 `sdd` 别名（任意目录可调用） |
| `npm run skill:sync` | 将项目内配套 Skill 同步到 WorkBuddy 用户级技能目录（`--dry-run` / `--force`） |
| `node bin/scaffold.mjs --help` | 查看 CLI 用法 |

## 4. 目录约定

```
bin/scaffold.mjs            # CLI 入口（参数解析与命令分发，零依赖）
src/templates.mjs           # 稳定规则模板单一事实源
src/generate.mjs            # 文件生成、冲突检测与 package.json 脚本注入
src/install.mjs             # 自包含副本安装与跨平台别名 shim 生成
src/skill.mjs               # 配套 Skill 一键同步与冲突保护
src/trace-check.mjs         # 通用多语言追溯校验核心
scripts/check-traceability.mjs # 本仓库门禁入口
scripts/sync-skill.mjs      # npm run skill:sync 入口
assets/superpowers/         # 随仓库分发的项目级 superpowers 技能源（生成到目标项目的 .workbuddy/skills/superpowers/）
.workbuddy/skills/sdd-tdd-scaffold/ # 配套 Skill 唯一事实源（含内置 CLI 副本，随仓库分发）
docs/SPEC.md                # SDD 唯一事实源
docs/ADR/DEC-xx.md          # 架构决策记录
docs/TRACEABILITY.md        # 双向追溯矩阵
docs/DESIGN.md / PLAN.md    # 立意与实施计划
AGENTS.md / README.md       # 协作契约与使用说明
sdd.config.json             # 本仓库追溯校验配置
```

## 5. 核心不变量（修改代码时逐条核对）

1. `create` 默认不绑定技术栈、不预置业务 FR/DEC 条目。
2. `init` 默认不覆盖已有文件，不改写已有 `scripts.trace`。
3. CLI 运行时零第三方依赖。
4. 通用追溯校验防绕过规则（伪锚点、假覆盖、幽灵测试、路径穿越）不得放宽。
5. 每个循环先 RED 后 GREEN，双语提交备注附 ID。
6. 全局安装（`FR-10`/`DEC-05`）必须自包含且不改写系统环境变量，shim 不得指向源仓库目录。
7. 项目内 Skill（`FR-12`/`DEC-06`）为唯一事实源，其内置 CLI 副本须与根运行时逐文件一致；升级 CLI 后必须同步更新副本，`npm run verify` 会拦截漂移。

## 6. 测试约定

- 使用 `node:test` + 临时目录夹具，禁止真实网络与外部命令副作用。
- 每个测试文件顶部标注所覆盖的 `@spec FR-xx` 与循环编号，测试用例名以 `FR-xx` 开头或文件头标注锚点，供 `npm run trace` 校验。
- `tests/trace-check.test.mjs` 守护追溯校验脚本本身，不得删减负向用例。

## 7. 评审与迭代

- 每完成一个循环做三段式评审：① 规格符合度（逐 ID 核对 SPEC 与矩阵）② 决策守护（核对 ADR 禁止回退提示与锚点）③ 代码质量（可读性 / DRY / YAGNI）。
- 问题按 Critical（阻断）/ Major / Minor 分级；Critical 必须修复后验证全绿才允许继续。
- 新增特性时先按 §2.5 修订 `docs/SPEC.md`（新增 ID）、对应 ADR、矩阵、DESIGN 与 PLAN，再开新 TDD 循环，并同步更新本文件。
