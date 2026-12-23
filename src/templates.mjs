/**
 * 稳定规则模板单一事实源（DEC-02）。
 * 所有长期不变的 SDD + TDD 规则文本只在此处维护，由 CLI 生成到目标项目；
 * 判断力规则（头脑风暴、需求分析与评审结论）由用户级 Skill 在运行时执行。
 *
 * @spec FR-01
 * @spec FR-02
 * @spec FR-04
 * @spec FR-08
 * @decision DEC-02
 * @guard tests/cli-create.test.mjs
 * @guard tests/trace-check.test.mjs
 */
import { readFileSync } from 'node:fs';

/** 在模板文本中安全替换项目名的占位符 */
function fill(text, name, description) {
  return text
    .replaceAll('{{PROJECT_NAME}}', name)
    .replaceAll('{{PROJECT_DESCRIPTION}}', description);
}

/** 生成 AGENTS.md：参与人（含 AI Agent）的完整协作契约 */
export function generateAgentsMd(name) {
  return fill(`# AGENTS.md — 给参与本项目 AI Agent 的阅读与协作规范

> 本文件是项目入口契约。任何 AI Agent 在修改本仓库代码前，必须先完整阅读本文件、
> \`docs/SPEC.md\`（SDD 唯一事实源）、\`docs/TRACEABILITY.md\`（双向追溯矩阵）、
> \`docs/DESIGN.md\`（立意与背景）与 \`docs/PLAN.md\`（实施计划）。

## 1. 项目定位

\`{{PROJECT_NAME}}\`：{{PROJECT_DESCRIPTION}}

## 2. 必须遵守的工作流（TDD 铁律）

1. **先立项，后写代码**：需求变更先更新 \`docs/DESIGN.md\` 与 \`docs/PLAN.md\`。
2. **RED → GREEN → REFACTOR → Commit**，一个循环只解决一个行为：
   - 先写描述期望行为的测试，运行测试确认**失败原因是功能尚未实现**；
   - 再写最少代码让测试转绿，不提前实现未测特性；
   - 在测试保护下重构，重构后必须仍全绿；
   - 每个循环独立提交，提交信息采用中英双语格式（见 §2.4）。
3. **测试前写出的业务代码一律删除**，从测试重新推导实现。
4. **禁止**：先实现后补测试、只凑覆盖率的空测试、跳过 RED 直接提交、隐瞒失败。
5. 提交前必须执行项目验证命令（如 \`npm run verify\`），且必须包含 \`npm run trace\` 或 \`node scripts/check-traceability.mjs\`。
6. **禁止类型强行断言**（TS 项目）：禁用 \`as\` 与 \`<T>\` 断言，详见 §2.1。
7. **代码必须补充注释**：方便人为阅读理解，规则详见 §2.2。
8. **用户纠正自动沉淀为开发规则**：见 §2.3，每次收到可泛化的纠正/补充都必须更新本文件。
9. **提交备注必须含中文版并附需求标识**：见 §2.4，方便国内开发者阅读与溯源。
10. **SDD 变更门禁**：改代码前必须完成需求溯源，防止无据改动与错改专门写法；见 §2.5。

### 2.1 类型安全规则（强制，TS 项目）

- **禁止** \`as T\`、\`as unknown as T\`、\`<T>value\` 等任何强制类型断言；禁止在配置里放宽该 ESLint 规则。
- 允许的替代手段（按优先级）：类型守卫、\`in\` 窄化、泛型与显式类型标注、\`satisfies\`、先判空/判类型再使用。
- 仅测试「运行时非法入参校验」时，允许带说明的 \`// @ts-expect-error <原因>\`，不得使用 \`as never\`。

### 2.2 代码注释规则（强制）

- **源码文件头**：说明模块职责、主流程与设计约束。
- **导出 API**：接口字段与导出函数使用 JSDoc，写清语义、默认值、边界条件与失败行为。
- **关键逻辑行内注释**：解释「为什么这样实现」，重点覆盖兼容性决策、并发/防重入、防死循环、错误透传等非显然逻辑。
- **注释语言**：与项目文档一致，使用简体中文；术语、类型名、配置项保留原文。
- **禁止**：逐行复述代码、无信息量注释、与实现不一致的过时注释。修改逻辑时必须同步修正相关注释。
- **SDD 溯源锚点（强制）**：关键逻辑与专门写法上方须标注 \`@spec FR-XX\`、\`@decision DEC-XX\`、\`@guard <tests/xxx.test.*>\`，使任意代码改动都能反查 \`docs/SPEC.md\` 与 \`docs/ADR/\`；新增锚点所用编号必须已在 SPEC 定义，且由追溯校验自动校验。

### 2.3 规则沉淀机制（强制）

- 用户后续提出的每一点纠正与补充，只要能抽象为通用开发规则，必须**总结并写入本文件**（§2 或对应章节），并按需同步 \`docs/DESIGN.md\`、\`docs/PLAN.md\`、\`README.md\`。
- 规则更新与代码修改一并提交；回复中简要说明沉淀了哪条规则。
- 评审与迭代时也需核对新规则是否被遵守，避免规则只停留在文档中。

### 2.4 Git 提交备注规范（强制）

- **格式**：\`<type>(<scope>): <English summary> | <中文摘要> [FR-xx][DEC-xx]\`
  - 保留 Conventional Commits 英文前缀（\`feat\` / \`fix\` / \`test\` / \`refactor\` / \`docs\` / \`chore\` / \`merge\`），兼容工具链与历史检索；
  - \`|\` 后必须附简体中文摘要，方便国内开发者阅读；中英文摘要语义须一致；
  - 涉及具体需求或决策的提交须附 \`[FR-xx]\` / \`[DEC-xx]\` 标识，多个 ID 逐个列出，不使用范围省略号；纯文档/工程基线提交可省略标识。
- **正文（可选）**：复杂变更在空行后用中文说明动机、关键决策与影响范围。
- **历史策略**：已推送的公开仓库提交不改写历史、不 force push；新规则适用于此后所有提交。

### 2.5 SDD 变更门禁（强制）

任何代码改造前必须按顺序完成以下四步，不允许跳过：

1. **定位溯源**：在 \`docs/TRACEABILITY.md\` 中定位改动代码对应的 \`FR-xx\` / \`DEC-xx\`，阅读 \`docs/SPEC.md\` 中该需求条目与 \`docs/ADR/DEC-xx.md\`（若涉及专门写法）全文。
2. **判断意图**：明确本次是「按规格扩展」还是「修订规格」。若触及 ADR 的「禁止回退提示」或核心不变量，视为规格修订，必须先停下来征询用户确认，禁止静默改写专门写法。
3. **先改规格，后改代码**：规格修订时先更新 \`docs/SPEC.md\`（旧条目标 \`SUPERSEDED\`、**新增新 ID，不复用不重排**）、对应 ADR、\`docs/TRACEABILITY.md\` 与 \`docs/PLAN.md\`，评审通过后再动代码；局部实现优化也须核对 \`@spec\` / \`@decision\` / \`@guard\` 锚点是否同步。
4. **测试先行与提交绑定**：按 TDD 先写绑定该 ID 的失败测试（RED），再实现（GREEN）；提交备注按 §2.4 附 \`[FR-xx][DEC-xx]\`。

**自动化门禁**：\`node scripts/check-traceability.mjs\`（或 \`npm run trace\`）校验 SPEC 定义、ADR 一一对应、源码锚点合法性、\`@guard\` 文件存在性、测试覆盖与双向矩阵完整性；已接入项目验证命令。校验失败即视为规则违规，禁止提交。

### 2.6 头脑风暴默认策略

- **新增需求默认先头脑风暴，用户可随时跳过**：新增需求或规格修订时，先提问澄清需求、探索至少 2 个替代方案与取舍、分块确认设计，再落入 \`docs/SPEC.md\` 与 ADR，之后进入 §2.5 门禁与 TDD；用户说「跳过头脑风暴，按 X 规格直接做」时可直接实施。规格已明确的缺陷修复、机械重构与文档同步无需头脑风暴。
- 若项目内置 \`.workbuddy/skills/superpowers/\` 工程方法论技能，以本项目目录为工作区打开时由 WorkBuddy 自动识别，团队成员无需本地安装；技能不可用时按本文件内联纪律执行，不阻断开发。技能只提供方法论，不替代 SPEC/ADR/TRACEABILITY。

## 3. 常用命令（按项目实际工具链补充）

| 命令 | 作用 |
|---|---|
| \`node scripts/check-traceability.mjs\` | SDD 追溯校验（SPEC / ADR / 锚点 / 测试 / 矩阵一致性） |
| 项目测试命令 | 运行全量测试（如 \`npm test\` / \`pytest\` / \`go test\`） |
| 项目验证命令 | 提交前总校验，必须包含追溯校验 |

## 4. 目录约定

\`\`\`
docs/SPEC.md                # SDD 唯一事实源：FR / OUT / DEC 稳定编号
docs/ADR/DEC-xx.md          # 每项专门写法的架构决策记录
docs/TRACEABILITY.md        # 双向追溯矩阵（需求 ↔ 测试 ↔ 代码）
docs/DESIGN.md              # 立意、API 契约、背景与已知限制（引用 SPEC ID）
docs/PLAN.md                # 可执行的 TDD 任务清单（绑定 FR/DEC）
scripts/check-traceability.mjs # SDD 追溯自动校验（零依赖）
sdd.config.json             # 追溯校验配置（源目录/测试目录/扩展名/命名模式）
AGENTS.md                   # 本文件
README.md                   # 面向人的使用说明
\`\`\`

## 5. 核心不变量（随项目立项补充）

> 立项后在本节列出本项目不可随意破坏的核心不变量，每条与 \`docs/SPEC.md\` 的 ID 对应，
> 编号映射见 \`docs/TRACEABILITY.md\`；修改前按 §2.5 完成溯源，禁止静默回退专门写法。

## 6. 测试约定

- 禁止真实网络与不可逆外部副作用；测试必须断言具体行为而非仅凑覆盖率。
- 每个测试文件顶部声明对应的 TDD 循环编号与行为描述，并标注所覆盖的 \`@spec FR-xx\`（或用例名以 \`FR-xx\` 开头），供追溯校验识别。
- 注释行中的 \`@spec\` / \`@decision\` / \`@guard\` 锚点视为正式契约；字符串里的伪锚点不算数。

## 7. 评审与迭代

- 每完成一个循环做三段式评审：① **规格符合度**（逐 ID 核对 \`docs/SPEC.md\` 与 \`docs/TRACEABILITY.md\`）② **决策守护**（核对 \`docs/ADR/\` 的专门写法是否被无意违反、源码锚点是否同步）③ **代码质量**（可读性 / DRY / YAGNI）；提交前核对 §2 全部规则。
- 评审问题按 Critical（阻断）/ Major / Minor 分级；Critical 必须修复后验证全绿才允许继续。
- 新增特性时先按 §2.5 修订 \`docs/SPEC.md\`（新增 ID）、对应 ADR、\`docs/TRACEABILITY.md\`、\`docs/DESIGN.md\` 与 \`docs/PLAN.md\`，再开新 TDD 循环，并同步更新本文件。
`, name, name);
}

/** 生成 SPEC.md：唯一事实源骨架，不带任何业务条目 */
export function generateSpecMd() {
  return `# 规格说明书（SDD 唯一事实源）

> **SDD 约定**：本文件是项目需求的唯一事实源。
> \`FR-xx\` 为功能需求，\`OUT-xx\` 为非目标，\`DEC-xx\` 为架构决策（详见 \`docs/ADR/\`）。
> **ID 一旦分配永久不复用、不重排**；需求变更时以 \`SUPERSEDED\` 标注旧条目并新增新 ID，
> 禁止原地改写语义后沿用旧 ID（否则代码锚点与追溯矩阵会失真）。
> 任何代码改造前必须按 \`AGENTS.md\` §2.5 完成需求溯源。

## 1. 功能需求（FR）

| ID | 需求描述 | 验收要点 |
|---|---|---|
| <!-- 新增 FR-01 起，逐条填写；每个 FR 必须同时具备：SPEC 条目、ADR/锚点、测试、矩阵行 --> |

## 2. 非目标（OUT）

| ID | 非目标 |
|---|---|
| <!-- 按需填写 OUT-01 起 --> |

## 3. 架构决策索引（DEC）

每个「反直觉但有意为之」的专门写法都有独立 ADR，禁止在未修订决策的情况下「顺手优化」。

| ID | 决策标题 | 守护测试 |
|---|---|---|
| <!-- 新增 DEC-01 起，每条对应 docs/ADR/DEC-xx.md --> |

## 4. 追溯关系

\`FR-xx\` / \`DEC-xx\` → \`docs/TRACEABILITY.md\`（双向矩阵）→ 测试文件与源码中的 \`@spec\` / \`@decision\` 锚点 → 中英双语提交备注中的 \`[FR-xx][DEC-xx]\` 标记。自动化校验命令：\`node scripts/check-traceability.mjs\`（或 \`npm run trace\`）。

## 5. 新增第一个需求时的操作清单

1. 按 \`AGENTS.md\` §2.6 完成头脑风暴（除非用户明确跳过）。
2. 在本文件新增 \`FR-01\`（以及必要的 \`OUT-xx\` / \`DEC-xx\`）并创建对应 \`docs/ADR/DEC-xx.md\`。
3. 在 \`docs/TRACEABILITY.md\` 补矩阵行，在源码注释补 \`@spec\` / \`@decision\` / \`@guard\` 锚点。
4. 先写失败测试（RED，用例名或文件头带 \`FR-01\`），再实现（GREEN），最后提交（附 \`[FR-01]\`）。
5. 运行 \`node scripts/check-traceability.mjs\` 确认全链一致。
`;
}

/** 生成 ADR 目录说明与模板 */
export function generateAdrReadme() {
  return `# 架构决策记录（ADR）

> 每个「反直觉但有意为之」的专门写法独立一页 \`DEC-xx.md\`，编号与 \`docs/SPEC.md\` 一一对应。
> 本目录初始为空；当出现需要防错改的专门写法时新建页面。

## 页面模板

\`\`\`markdown
# DEC-XX：决策标题

- **背景**：为什么会遇到这个非显然问题。
- **决策**：最终采用的写法与理由。
- **备选与否决**：考虑过哪些替代方案，为何不采用。
- **后果**：带来的约束或代价。
- **禁止回退提示**：明确写出「禁止把本写法改回 XXX」，防止后续「顺手优化」。
- **守护测试**：\`tests/xxx.test.*\`（须同时体现在 \`docs/SPEC.md\` 决策索引中）。
\`\`\`
`;
}

/** 生成双向追溯矩阵骨架 */
export function generateTraceabilityMd() {
  return `# SDD 双向追溯矩阵

> 本矩阵连接 [SPEC.md](./SPEC.md) 的需求/决策、[ADR/](./ADR/) 的决策记录、源码锚点与测试。
> **正向**：需求 → 测试 → 代码锚点；**反向**：改动任意代码 → 锚点 → 本矩阵 → 规格与 ADR。
> 由 \`node scripts/check-traceability.mjs\`（或 \`npm run trace\`）自动校验完整性，禁止手工增删编号后跳过校验。

## 1. 功能需求追溯（FR → 测试 → 代码）

| ID | 需求摘要 | 守护测试 | 代码锚点 |
|---|---|---|---|
| <!-- 逐条填写 FR-xx，守护测试列须含真实存在的 tests/xxx.test.* 路径 --> |

## 2. 架构决策追溯（DEC → ADR → 测试 → 代码）

| ID | 决策摘要 | 守护测试 | 代码锚点与 ADR |
|---|---|---|---|
| <!-- 逐条填写 DEC-xx，守护测试须与 SPEC 决策索引一致 --> |

## 3. 反向溯源方法

1. 在源码中找到改动处的 \`@spec\` / \`@decision\` / \`@guard\` 注释。
2. 按编号查 \`docs/SPEC.md\` 与对应的 \`docs/ADR/DEC-xx.md\`，确认是「扩展」还是「修订」。
3. 按 \`docs/PLAN.md\` 与本节矩阵找到守护测试，先写失败用例（RED），再改实现。
4. 提交备注附 \`[FR-xx][DEC-xx]\`，让 \`git log\` 也能反查决策出处。
`;
}

/** 生成 DESIGN.md：立意与背景 */
export function generateDesignMd(name, description) {
  return fill(`# 立意与立案：{{PROJECT_NAME}}

> 唯一事实源见 [SPEC.md](./docs/SPEC.md)；本文件只记录立意、架构与由来，不重复定义需求 ID。

## 1. 立意（Why）

{{PROJECT_DESCRIPTION}}

## 2. 工程纪律

本项目采用 SDD（规格驱动开发）+ TDD（测试驱动开发）双轮模式：
- 所有需求以 \`FR-xx\` / \`OUT-xx\` / \`DEC-xx\` 稳定编号沉淀在 \`docs/SPEC.md\`；
- 专门写法以 ADR 记录，防止后续重构时无意回退；
- 每次实现先 RED 后 GREEN，提交前执行追溯校验与全量验证。

## 3. 公共 API 契约（立项后补充）

## 4. 架构（立项后补充）

## 5. 迭代路线（绑定 SPEC ID）

| 循环 | 目标 | 守护测试 |
|---|---|---|
| 1 | 待立项 | 待补充 |

## 6. 已知限制
`, name, description);
}

/** 生成 PLAN.md：可执行 TDD 任务清单模板 */
export function generatePlanMd() {
  return `# 实施计划（SDD + TDD）

> **SDD 约束**：任务编号 \`T01\`… 稳定不复用；每个任务标注对应的 \`FR-xx\` / \`DEC-xx\`（见 [SPEC.md](./SPEC.md)），
> 代码改造前按 \`AGENTS.md\` §2.5 完成需求溯源。

## 阶段 1：立项

### T01：立意、规格与计划
- 文件：\`docs/SPEC.md\`、\`docs/DESIGN.md\`、\`docs/PLAN.md\`、\`AGENTS.md\`、\`README.md\`
- 对应：按需填写
- 验证：需求 ID 唯一、每项有追溯矩阵行与守护测试

## 阶段 2：TDD 实现循环

### T02：循环 1 — <行为描述>
- 文件：\`tests/<case>.test.*\`、源码文件
- 对应：\`FR-01\`
- 验证：测试先 RED，实现后 GREEN；追溯校验通过；提交 \`test(1): <English> | <中文> [FR-01]\`

## 阶段 3：评审与收尾

### T03：三段式评审与合并
- 对应：全部 FR / DEC
- 验证：规格符合度 / 决策守护 / 代码质量三段式评审，全量验证全绿，工作区干净
`;
}

/** 生成 README.md */
export function generateReadmeMd(name, description) {
  return fill(`# {{PROJECT_NAME}}

{{PROJECT_DESCRIPTION}}

## 开发规范

本项目按 SDD（规格驱动开发）+ TDD（测试驱动开发）模式维护：

- 需求唯一事实源：[docs/SPEC.md](./docs/SPEC.md)（\`FR-xx\` / \`OUT-xx\` / \`DEC-xx\` 稳定编号）
- 专门写法决策依据：[docs/ADR/](./docs/ADR/)
- 双向追溯矩阵：[docs/TRACEABILITY.md](./docs/TRACEABILITY.md)
- AI Agent 与开发人员协作契约：[AGENTS.md](./AGENTS.md)
- 立意与计划：[docs/DESIGN.md](./docs/DESIGN.md)、[docs/PLAN.md](./docs/PLAN.md)

## 追溯校验

\`\`\`bash
node scripts/check-traceability.mjs
\`\`\`

若项目有 \`package.json\`，也可使用 \`npm run trace\`（已自动注入）；提交前请运行项目全量验证命令。
`, name, description);
}

/** 生成通用追溯校验配置说明文件 */
export function generateSddConfig() {
  return JSON.stringify(
    {
      srcDir: 'src',
      testDir: 'tests',
      sourceExtensions: [
        '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
        '.py', '.go', '.java', '.rs', '.kt', '.cs', '.rb', '.php', '.c', '.cpp', '.h', '.swift',
      ],
      testFilePattern: '(\\.test\\.|\\.spec\\.|_test\\.|test_)',
    },
    null,
    2,
  ) + '\n';
}

/** 生成独立可运行的追溯校验脚本：核心来自 src/trace-check.mjs（单一事实源） */
export function generateTraceCheckScript() {
  const core = readFileSync(new URL('./trace-check.mjs', import.meta.url), 'utf8')
    // 剥离宿主项目自身的溯源锚点，避免生成脚本把宿主 FR/DEC 带入新项目
    .split(/\r?\n/)
    .filter((line) => !/@(?:spec|decision|guard)\s+(?:FR|DEC|tests)-?/.test(line))
    .join('\n');
  return `${core.trimEnd()}

// CLI 入口：默认校验当前项目根目录，可传入目标目录参数
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = process.argv[2] ? resolve(process.argv[2]) : resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const result = checkTraceability(target);
  if (result.ok) {
    console.log('SDD 追溯校验通过：FR / DEC / ADR / 源码锚点 / 测试 / 矩阵一致');
  } else {
    console.error(\`SDD 追溯校验失败（\${result.errors.length} 项）：\`);
    for (const error of result.errors) console.error(\`  - \${error}\`);
    process.exit(1);
  }
}
`;
}

/** 生成可选 TypeScript 工程基线（仅 --preset ts 时启用） */
export function generateTsPreset(name) {
  return [
    {
      path: 'package.json',
      content: JSON.stringify({
        name,
        version: '0.1.0',
        description: 'SDD + TDD TypeScript project',
        license: 'MIT',
        type: 'module',
        scripts: {
          test: 'vitest run',
          typecheck: 'tsc --noEmit',
          lint: 'eslint src tests',
          trace: 'node scripts/check-traceability.mjs',
          build: 'tsup',
          verify: 'npm run typecheck && npm run lint && npm test && npm run build && npm run trace',
        },
        devDependencies: {
          '@types/node': '^22.0.0',
          eslint: '^9.0.0',
          tsup: '^8.0.0',
          typescript: '^5.6.0',
          'typescript-eslint': '^8.0.0',
          vitest: '^3.0.0',
        },
      }, null, 2) + '\n',
    },
    {
      path: 'tsconfig.json',
      content: JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          types: ['vitest/globals', 'node'],
        },
        include: ['src', 'tests'],
      }, null, 2) + '\n',
    },
    {
      path: 'vitest.config.ts',
      content: "import { defineConfig } from 'vitest/config';\n\nexport default defineConfig({ test: { globals: true } });\n",
    },
    {
      path: 'tsup.config.ts',
      content: "import { defineConfig } from 'tsup';\n\nexport default defineConfig({ entry: ['src/index.ts'], format: ['esm', 'cjs'], dts: true, clean: true });\n",
    },
    {
      path: 'eslint.config.mjs',
      content: "import tseslint from 'typescript-eslint';\n\nexport default tseslint.config(\n  ...tseslint.configs.recommended,\n  {\n    rules: {\n      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],\n    },\n  },\n);\n",
    },
    {
      path: '.gitignore',
      content: 'node_modules/\ndist/\ncoverage/\n*.log\n.DS_Store\n',
    },
    {
      path: 'src/index.ts',
      content: `/**\n * {{PROJECT_NAME}} 入口模块。\n * 立项后按 SPEC.md 的 FR-xx 逐条添加 @spec / @decision / @guard 锚点。\n */\nexport {};\n`,
    },
    {
      path: 'tests/smoke.test.ts',
      content: `// 工程基线自检：正式需求测试须以 FR-xx 开头或在文件头标注 @spec FR-xx\nimport { describe, expect, it } from 'vitest';\n\ndescribe('工程基线', () => {\n  it('测试运行器可用', () => {\n    expect(true).toBe(true);\n  });\n});\n`,
    },
  ].map((item) => ({ path: item.path, content: fill(item.content, name, '') }));
}
