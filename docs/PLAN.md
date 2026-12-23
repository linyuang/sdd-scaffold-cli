# 实施计划（SDD + TDD）

> **SDD 约束**：任务编号 `T01`…`T06` 稳定不复用；每个任务标注对应的 `FR-xx` / `DEC-xx`（见 [SPEC.md](./SPEC.md)），
> 代码改造前按 `AGENTS.md` §2.5 完成需求溯源。

## 阶段 1：立项

### T01：立意、规格与计划
- 文件：`docs/SPEC.md`、`docs/DESIGN.md`、`docs/PLAN.md`、`docs/ADR/DEC-01..04.md`、`docs/TRACEABILITY.md`、`AGENTS.md`、`README.md`
- 对应：`FR-01`…`FR-09`、`DEC-01`…`DEC-04`
- 验证：需求 ID 唯一、每项有追溯矩阵行；提交 `docs: establish sdd spec and plan | 确立 SDD 规格与实施计划`

## 阶段 2：TDD 实现循环

### T02：循环 1 — `create` 文档骨架与参数校验
- 文件：`tests/cli-create.test.mjs`、`src/templates.mjs`、`src/generate.mjs`、`bin/scaffold.mjs`
- 对应：`FR-01`、`FR-07`、`DEC-01`、`DEC-02`
- 验证：`npm test tests/cli-create.test.mjs` 先 RED，实现后 GREEN；提交 `test(1): generate stack-agnostic sdd skeleton | 生成技术栈无关的 SDD 骨架 [FR-01][FR-07][DEC-01][DEC-02]`

### T03：循环 2 — 通用多语言追溯校验与防绕过
- 文件：`tests/trace-check.test.mjs`、`src/trace-check.mjs`、`scripts/check-traceability.mjs`
- 对应：`FR-02`、`DEC-04`
- 验证：`npm test tests/trace-check.test.mjs` 先 RED，实现后 GREEN；提交 `test(2): enforce generic traceability check | 实现通用追溯校验与防绕过 [FR-02][DEC-04]`

### T04：循环 3 — `init` 增量接入与 `package.json` 脚本注入
- 文件：`tests/cli-init.test.mjs`、`src/generate.mjs`、`bin/scaffold.mjs`
- 对应：`FR-03`、`FR-09`、`DEC-03`
- 验证：`npm test tests/cli-init.test.mjs` 先 RED，实现后 GREEN；提交 `test(3): adopt existing projects safely | 安全增量接入已有项目 [FR-03][FR-09][DEC-03]`

### T05：循环 4 — `--dry-run` / `--force` / `--preset ts` / superpowers 开关
- 文件：`tests/cli-options.test.mjs`、`src/templates.mjs`、`src/generate.mjs`、`bin/scaffold.mjs`
- 对应：`FR-04`、`FR-05`、`FR-06`、`FR-08`
- 验证：`npm test tests/cli-options.test.mjs` 先 RED，实现后 GREEN；提交 `test(4): support dry-run, force, ts preset and skill toggle | 补齐预演与可选模板 [FR-04][FR-05][FR-06][FR-08]`

### T05b：循环 5 — 三段式评审加固
- 文件：`tests/review-hardening.test.mjs`、`bin/scaffold.mjs`、`src/generate.mjs`、`src/templates.mjs`、`src/trace-check.mjs`
- 对应：`FR-02`、`FR-08`、`DEC-01`、`DEC-04`
- 验证：`npm test tests/review-hardening.test.mjs` 先 RED（6 项失败），实现后 29/29 GREEN 且 `npm run verify` 全绿；提交 `test(5): harden traceability gate and cli boundaries | 加固追溯门禁与参数边界 [FR-02][FR-08][DEC-01][DEC-04]`

## 阶段 3：评审与收尾

### T05c：循环 6 — 当前目录默认语义
- 文件：`tests/cli-cwd.test.mjs`、`bin/scaffold.mjs`
- 对应：`FR-11`
- 验证：`npm test tests/cli-cwd.test.mjs` 先 RED，实现后 GREEN；提交 `test(6): default to current working directory | 支持当前目录直接创建项目 [FR-11]`

### T05d：循环 7 — `install` 全局安装与别名注册
- 文件：`tests/cli-install.test.mjs`、`src/install.mjs`、`bin/scaffold.mjs`、`package.json`
- 对应：`FR-10`、`DEC-05`、`FR-06`
- 验证：`npm test tests/cli-install.test.mjs` 先 RED，实现后 GREEN；提交 `test(7): register global sdd alias | 支持全局安装与 sdd 别名注册 [FR-10][FR-06][DEC-05]`

### T05e：循环 8 — 安装门禁三段式评审加固
- 文件：`tests/review-install-hardening.test.mjs`、`src/install.mjs`、`tests/cli-create.test.mjs`、`tests/review-hardening.test.mjs`
- 对应：`FR-10`、`DEC-05`、`DEC-01`
- 验证：`npm test tests/review-install-hardening.test.mjs` 先 RED（5 项失败），实现后 50/50 GREEN 且 `npm run verify` 全绿；提交 `test(8): harden global install gate | 加固全局安装冲突检测与 PATH 归一化 [FR-10][DEC-05][DEC-01]`

### T05f：循环 9 — 随仓库分发配套 Skill 与一键同步
- 文件：`.workbuddy/skills/sdd-tdd-scaffold/`、`src/skill.mjs`、`scripts/sync-skill.mjs`、`tests/skill-bundle.test.mjs`、`package.json`
- 对应：`FR-12`、`DEC-06`
- 验证：`npm test tests/skill-bundle.test.mjs` 先 RED（缺少 `src/skill.mjs`），实现后 56/56 GREEN 且 `npm run verify` 全绿；提交 `feat(skill): bundle sdd-tdd-scaffold skill in repository | 将配套 Skill 纳入仓库随代码分发 [FR-12][DEC-06]`

### T05g：循环 10 — Skill 同步安全加固（评审驱动）
- 文件：`src/skill.mjs`、`tests/skill-sync-hardening.test.mjs`、`tests/cli-create.test.mjs`、`tests/review-hardening.test.mjs`、`docs/DESIGN.md`
- 对应：`FR-12`、`DEC-06`、`DEC-01`
- 验证：`npm test tests/skill-sync-hardening.test.mjs` 先 RED（缺少 `normalizeSkillPath`），实现后 63/63 GREEN 且 `npm run verify` 全绿；提交 `test(10): harden skill sync gate | 加固 Skill 同步防自毁与冲突保护 [FR-12][DEC-06][DEC-01]`

### T05h：循环 11 — Skill 同步软链越界与标记指纹加固（评审驱动）
- 文件：`src/skill.mjs`、`tests/skill-symlink-hardening.test.mjs`、`docs/SPEC.md`、`docs/TRACEABILITY.md`、`docs/ADR/DEC-06.md`
- 对应：`FR-12`、`DEC-06`、`DEC-01`
- 验证：`npm test tests/skill-symlink-hardening.test.mjs` 先 RED（2 项失败），实现后 68/68 GREEN 且 `npm run verify` 全绿；提交 `test(11): block symlink escape and tighten skill marker | 阻断软链越界并收紧技能标记指纹 [FR-12][DEC-06][DEC-01]`

### T05i：循环 12 — realpath 重叠检测与软链边界加固（评审驱动）
- 文件：`src/skill.mjs`、`tests/skill-realpath-hardening.test.mjs`、`docs/SPEC.md`、`docs/TRACEABILITY.md`、`docs/ADR/DEC-06.md`
- 对应：`FR-12`、`DEC-06`
- 验证：`npm test tests/skill-realpath-hardening.test.mjs` 先 RED（3 项失败），实现后 72/72 GREEN 且 `npm run verify` 全绿；提交 `test(12): resolve realpath before skill sync overlap check | 以 realpath 加固 Skill 同步重叠检测 [FR-12][DEC-06]`

### T06：三段式评审与远端推送
- 对应：全部 FR / DEC
- 验证：`npm run verify`（test + trace）全绿、三段式评审无 Critical/Major、推送 `main` 与开发分支至 GitHub。
