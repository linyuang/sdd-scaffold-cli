# 立意与立案：sdd-scaffold-cli

> 唯一事实源见 [SPEC.md](./SPEC.md)；本文件只记录立意、架构与由来，不重复定义需求 ID。

## 1. 立意（Why）

用户在 `axios-csrf-retry` 项目中沉淀出一套有效的 SDD + TDD 工程纪律（稳定需求 ID、ADR 防错改、双向追溯矩阵、改前门禁、RED-GREEN 循环、三段式评审、中英双语带 ID 提交、中文注释、规则自动沉淀、头脑风暴默认策略）。
若每次新建或接入项目都靠口头强调，规则会随会话漂移。因此需要把**长期不变的确定性部分**固化成命令行工具，让「一句话建项目即自带完整纪律」成为默认状态。

## 2. 稳定/可变边界（为什么要拆 CLI + Skill）

| 层 | 内容 | 载体 |
|---|---|---|
| 稳定层（长期不变） | 文档骨架、ID 约定、门禁规则、锚点规范、提交规范、评审规范、追溯校验脚本、项目级 superpowers 技能 | 本 CLI（`src/templates.mjs` 单一事实源） |
| 判断层（随需求变化） | 头脑风暴澄清、替代方案比较、具体 FR/OUT/DEC 与 ADR 正文、TDD 循环拆解、评审结论 | 配套 Skill `sdd-tdd-scaffold`（随仓库 `.workbuddy/skills/sdd-tdd-scaffold/` 分发，调用本 CLI + 剩余规则） |

## 3. 公共接口

```bash
# 新建项目（默认技术栈无关，仅 SDD 骨架 + 通用门禁；不传参则在当前目录就地生成）
node bin/scaffold.mjs create [name] [--dir <dir>] [--name <pkg>] [--description <text>] [--preset ts] [--no-superpowers] [--dry-run] [--force]

# 接入已有项目（增量，不覆盖）
node bin/scaffold.mjs init [--dir <dir>] [--name <pkg>] [--description <text>] [--no-superpowers] [--dry-run] [--force]

# 全局安装并注册别名 sdd（任意目录可直接调用 sdd create / sdd init）
node bin/scaffold.mjs install [alias] [--bin-dir <dir>] [--install-dir <dir>] [--dry-run] [--force]

# 校验任意项目追溯链
node scripts/check-traceability.mjs [project-dir]

# 将随仓库分发的配套 Skill 同步到 WorkBuddy 用户级技能目录
npm run skill:sync [-- --dry-run | --force]
```

全局安装后（见 `docs/ADR/DEC-05.md`）：

```bash
sdd create my-app      # 在当前目录下创建 my-app 子目录
sdd init               # 在当前目录就地接入 / 生成骨架
sdd --help
```

## 4. 架构

- `bin/scaffold.mjs`：参数解析与命令分发，零依赖。
- `src/templates.mjs`：全部稳定规则模板的单一事实源（含 `AGENTS.md` 与通用 `check-traceability.mjs` 模板文本）。
- `src/generate.mjs`：生成文件清单、冲突检测、落盘与 `package.json` 脚本注入。
- `src/trace-check.mjs`：通用追溯校验核心（配置驱动、多语言注释锚点、防绕过）；`scripts/check-traceability.mjs` 为薄封装。
- `assets/superpowers/`：随仓库分发的项目级 superpowers 技能文件。
- `src/install.mjs`：自包含副本安装、跨平台 shim 生成与 PATH 诊断（不修改系统环境变量）。
- `.workbuddy/skills/sdd-tdd-scaffold/`：配套 Skill 唯一事实源（含内置 CLI 副本），随仓库分发，打开本仓库即自动识别为项目级技能。
- `src/skill.mjs` + `scripts/sync-skill.mjs`：零依赖地把项目内 Skill 同步到用户级技能目录（幂等、冲突保护）。

## 5. 迭代路线（绑定 SPEC ID）

| 循环 | 目标 | 守护测试 |
|---|---|---|
| 1 | `create` 文档骨架与参数校验 | `tests/cli-create.test.mjs` |
| 2 | 通用追溯校验与防绕过 | `tests/trace-check.test.mjs` |
| 3 | `init` 增量接入与 package.json 注入 | `tests/cli-init.test.mjs` |
| 4 | `--dry-run` / `--force` / `--preset ts` / superpowers 开关 | `tests/cli-options.test.mjs` |
| 5 | 三段式评审加固：选项缺值、逐 FR 用例绑定、生成脚本剥离宿主锚点、矩阵源码锚点核验 | `tests/review-hardening.test.mjs` |
| 6 | 当前目录默认语义：`create <name>` / `create .` / `init` | `tests/cli-cwd.test.mjs` |
| 7 | `install` 全局安装与 `sdd` 别名注册 | `tests/cli-install.test.mjs` |
| 8 | 三段式评审加固：`SDD_BIN_DIR`、PATHEXT 冲突、零依赖清单、PATH 归一化与 dry-run 清单 | `tests/review-install-hardening.test.mjs` |
| 9 | 随仓库分发配套 Skill 与一键同步、内置 CLI 副本一致性守护 | `tests/skill-bundle.test.mjs` |
| 10 | 三段式评审加固：事实源自毁防护、标记指纹、路径归一化与零依赖覆盖 | `tests/skill-sync-hardening.test.mjs` |
| 11 | 三段式评审加固：符号链接越界防护与标记指纹整行精确匹配 | `tests/skill-symlink-hardening.test.mjs` |
| 12 | 三段式评审加固：realpath 重叠检测、悬空软链与空目录清理 | `tests/skill-realpath-hardening.test.mjs` |

## 6. 已知限制

- 追溯校验脚本使用 Node.js 运行（`node scripts/check-traceability.mjs`）；非 JS 项目需本机具备 Node ≥ 18，但不要求该项目使用任何 JS 技术栈。
- 多语言锚点识别依赖「注释行」约定（见 `sdd.config.json`），不支持从复杂字符串字面量或 AST 中解析。
