# ADR 页面模板与「禁止回退提示」写法

每个「反直觉但有意为之」的专门写法独立一页 `docs/ADR/DEC-xx.md`，编号与 `docs/SPEC.md` 架构决策索引一一对应。

## 模板

```markdown
# DEC-XX：决策标题

- **背景**：遇到的非显然问题，以及为什么常规做法会失败。
- **决策**：最终采用的写法与理由。
- **备选与否决**：考虑过的替代方案及否决依据。
- **后果**：带来的约束或代价。
- **禁止回退提示**：明确写出「禁止把本写法改回 XXX」，防止后续「顺手优化」。
- **守护测试**：`tests/xxx.test.*`（须同时体现在 `docs/SPEC.md` 决策索引中）。
```

## 示例（来自 sdd-scaffold-cli）

```markdown
# DEC-03：`init` 默认不覆盖已有文件，保护旧项目技术栈

- **背景**：旧项目已有 AGENTS.md、README.md、package.json 或自定义规则；静默覆盖会破坏既有约定。
- **决策**：逐文件检测，仅写入不存在的路径并报告「跳过」；`--force` 才允许覆盖；package.json 仅注入缺失的 scripts.trace。
- **备选与否决**：先备份再全量覆盖 —— 对旧项目侵入过强，否决。
- **后果**：用户需自行合并已有 AGENTS.md 中的特有规则（CLI 输出中明确提示）。
- **禁止回退提示**：禁止让 `init` 默认覆盖已有文件，禁止改写已有 `scripts.trace`。
- **守护测试**：`tests/cli-init.test.mjs`
```

## 配套要求

- 源码关键写法上方加 `@spec FR-xx` / `@decision DEC-xx` / `@guard tests/xxx.test.*` 注释锚点；
- `docs/TRACEABILITY.md` 维护双向矩阵：FR/DEC ↔ 测试 ↔ 代码锚点；
- `node scripts/check-traceability.mjs` 自动校验 ID 唯一性、ADR 一一对应、锚点合法性、逐 FR 真实用例绑定、矩阵完整性及防绕过。
