# SDD 双向追溯矩阵

> 本矩阵连接 [SPEC.md](./SPEC.md) 的需求/决策、[ADR/](./ADR/) 的决策记录、`src/` 锚点与测试。
> **正向**：需求 → 测试 → 代码锚点；**反向**：改动任意代码 → 锚点 → 本矩阵 → 规格与 ADR。
> 由 `npm run trace` 自动校验完整性，禁止手工增删编号后跳过校验。

## 1. 功能需求追溯（FR → 测试 → 代码）

| ID | 需求摘要 | 守护测试 | 代码锚点 |
|---|---|---|---|
| `FR-01` | `create` 生成技术栈无关 SDD 骨架 | `tests/cli-create.test.mjs` | `src/generate.mjs`、`src/templates.mjs` |
| `FR-02` | 生成通用追溯校验脚本 | `tests/trace-check.test.mjs` | `src/templates.mjs`、`src/trace-check.mjs` |
| `FR-03` | `init` 增量接入不覆盖 | `tests/cli-init.test.mjs` | `src/generate.mjs` |
| `FR-04` | 内置项目级 superpowers 技能 | `tests/cli-options.test.mjs` | `src/generate.mjs`、`src/templates.mjs` |
| `FR-05` | 非空目录保护与 `--force` | `tests/cli-options.test.mjs` | `src/generate.mjs` |
| `FR-06` | `--dry-run` 预演 | `tests/cli-options.test.mjs` | `src/generate.mjs`、`bin/scaffold.mjs` |
| `FR-07` | 参数化与名称校验 | `tests/cli-create.test.mjs` | `bin/scaffold.mjs` |
| `FR-08` | 可选 `--preset ts` | `tests/cli-options.test.mjs` | `src/templates.mjs`、`src/generate.mjs` |
| `FR-09` | 已有 `package.json` 注入 `trace` | `tests/cli-init.test.mjs` | `src/generate.mjs` |
| `FR-10` | `install` 全局安装与别名注册 | `tests/cli-install.test.mjs` | `src/install.mjs`、`bin/scaffold.mjs` |
| `FR-11` | 当前目录默认语义 | `tests/cli-cwd.test.mjs` | `bin/scaffold.mjs` |
| `FR-12` | 随仓库分发配套 Skill 与一键同步 | `tests/skill-bundle.test.mjs`、`tests/skill-sync-hardening.test.mjs`、`tests/skill-symlink-hardening.test.mjs`、`tests/skill-realpath-hardening.test.mjs` | `src/skill.mjs` |

## 2. 架构决策追溯（DEC → ADR → 测试 → 代码）

| ID | 决策摘要 | 守护测试 | 代码锚点与 ADR |
|---|---|---|---|
| `DEC-01` | 零第三方依赖 | `tests/cli-create.test.mjs` | `bin/scaffold.mjs`、`docs/ADR/DEC-01.md` |
| `DEC-02` | 模板单一事实源 | `tests/cli-create.test.mjs` | `src/templates.mjs`、`docs/ADR/DEC-02.md` |
| `DEC-03` | `init` 默认不覆盖 | `tests/cli-init.test.mjs` | `src/generate.mjs`、`docs/ADR/DEC-03.md` |
| `DEC-04` | 配置驱动多语言校验 | `tests/trace-check.test.mjs` | `src/trace-check.mjs`、`docs/ADR/DEC-04.md` |
| `DEC-05` | 自包含副本 + PATH shim | `tests/cli-install.test.mjs` | `src/install.mjs`、`docs/ADR/DEC-05.md` |
| `DEC-06` | 项目内 Skill 唯一事实源与副本一致 | `tests/skill-bundle.test.mjs`、`tests/skill-sync-hardening.test.mjs`、`tests/skill-symlink-hardening.test.mjs`、`tests/skill-realpath-hardening.test.mjs` | `src/skill.mjs`、`docs/ADR/DEC-06.md` |

## 3. 反向溯源方法

1. 在 `src/` 找到改动处的 `@spec` / `@decision` / `@guard` 注释。
2. 按编号查 `docs/SPEC.md` 与对应 `docs/ADR/DEC-xx.md`，确认是「扩展」还是「修订」。
3. 按本节矩阵找到守护测试，先写失败用例（RED），再改实现。
4. 提交备注附 `[FR-xx][DEC-xx]`，让 `git log` 也能反查决策出处。
