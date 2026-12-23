# sdd-scaffold-cli

把 SDD（规格驱动开发）+ TDD（测试驱动开发）的**长期稳定规则**固化成命令行工具，一句话为新项目或旧项目装好完整工程纪律。不限制技术栈。

配套用户级 Skill：`sdd-tdd-scaffold`（调用本 CLI 生成骨架，再执行头脑风暴、需求溯源、TDD 循环与三段式评审等判断力步骤）。

## 快速开始

```bash
# 新建项目（默认技术栈无关，只生成 SDD 文档骨架 + 通用追溯门禁）
node bin/scaffold.mjs create ../my-project --name my-project --description "项目简介"

# 接入已有项目（增量写入，绝不覆盖既有文件）
node bin/scaffold.mjs init --dir ../legacy-project

# 可选：显式指定 TypeScript 工程基线（含禁 as 断言 ESLint、Vitest、tsup）
node bin/scaffold.mjs create ../my-ts-lib --name my-ts-lib --preset ts

# 预演，不落盘
node bin/scaffold.mjs create ../my-project --dry-run
```

## 命令与选项

| 命令 | 说明 |
|---|---|
| `create <dir>` | 生成新项目 SDD 骨架；遇非空目录默认拒绝，需 `--force` |
| `init [--dir <dir>]` | 增量接入已有项目（默认当前目录），只写缺失文件 |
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

## 自检

```bash
npm run verify   # node --test + SDD 追溯校验
```

规则与协作见 [AGENTS.md](./AGENTS.md)，唯一事实源见 [docs/SPEC.md](./docs/SPEC.md)，立意见 [docs/DESIGN.md](./docs/DESIGN.md)。
