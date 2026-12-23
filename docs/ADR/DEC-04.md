# DEC-04：追溯校验配置驱动 + 多语言自动识别，不绑定 TS

- **背景**：需求是「不限制技术栈，让旧项目也能使用此 CLI」，而原 `check-traceability.mjs` 硬编码 `src/**/*.ts` 与 `tests/**/*.test.ts`。
- **决策**：读取可选 `sdd.config.json`（`srcDir`、`testDir`、`sourceExtensions`、`testFilePattern`），缺省时自动探测 `src`/`tests` 目录并按文件扩展名集合扫描；注释锚点兼容 `//`、`*`、`/*`、`#`；测试用例识别兼容 `it(`、`test(`、`def test_`、`func Test`、`#[test]`。防绕过规则全部保留。
- **备选与否决**：为每种语言写独立校验器 —— 维护成本过高，否决。
- **后果**：Python/Go/Java/Rust/JS/TS 项目只要遵守锚点与矩阵约定即可接入；特殊布局通过 `sdd.config.json` 配置。
- **禁止回退提示**：禁止把扫描范围硬编码回 `.ts`；禁止放宽防绕过检查。
- **守护测试**：`tests/trace-check.test.mjs`
