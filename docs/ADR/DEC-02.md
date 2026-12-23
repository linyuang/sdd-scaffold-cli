# DEC-02：稳定规则固化在模板单一事实源，Skill 只承载判断力规则

- **背景**：规则若同时写在 Skill 与 CLI 模板中，更新一处容易遗漏另一处，导致双源漂移。
- **决策**：`src/templates.mjs` 是稳定规则的唯一文本来源；Skill 的 `SKILL.md` 只描述「何时调用 CLI、调用后执行哪些判断力步骤」，不复述完整规则正文，详细规则通过链接指向生成项目的 `AGENTS.md` 或 Skill `references/`。
- **备选与否决**：Skill 内嵌完整 AGENTS.md 副本 —— 维护成本高且易漂移，否决。
- **后果**：规则升级只需改 CLI 模板并同步 Skill 内嵌的 CLI 副本；Skill 保持轻量。
- **禁止回退提示**：禁止在 Skill 中复制整份稳定规则正文，也禁止在 CLI 中编写业务需求分析逻辑。
- **守护测试**：`tests/cli-create.test.mjs`（校验生成内容包含全部稳定规则章节）
