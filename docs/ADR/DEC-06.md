# DEC-06：项目内 Skill 为唯一事实源，内置 CLI 副本与根运行时一致

- **状态**：已采纳
- **对应需求**：`FR-12`
- **守护测试**：`tests/skill-bundle.test.mjs`、`tests/skill-sync-hardening.test.mjs`、`tests/skill-symlink-hardening.test.mjs`、`tests/skill-realpath-hardening.test.mjs`

## 背景

用户希望配套的 `sdd-tdd-scaffold` Skill 也随本仓库分发，方便其他开发者 clone 后直接获取，无需另外寻找用户级安装或 zip 包。
Skill 为便于独立分发需要内置一份 CLI 副本（`scripts/cli/`），而本仓库根目录已有同一套 CLI 运行时（`bin/`、`src/`、`assets/`、`scripts/check-traceability.mjs`、`package.json`）。
若两处手工维护，CLI 升级后极易出现「Skill 内置旧版、仓库新版」的漂移，导致其他开发者按 Skill 生成的骨架与文档不一致。

## 决策

1. 以项目内 `.workbuddy/skills/sdd-tdd-scaffold/` 作为 Skill 的**唯一事实源**，随仓库提交推送；以 WorkBuddy 打开本仓库时即自动识别为项目级技能。
2. Skill 内置 CLI 副本与仓库根运行时保持**逐文件字节一致**，由 `tests/skill-bundle.test.mjs` 在 `npm run verify` 中自动校验，禁止手工只改其中一处。
3. 提供 `npm run skill:sync`（`scripts/sync-skill.mjs` → `src/skill.mjs`），零依赖地把项目内 Skill 同步到 WorkBuddy 用户级技能目录；支持 `SKILL_HOME` 覆盖、幂等重跑、`--dry-run` 与已有外部目录冲突保护（显式 `--force` 才覆盖）。

## 备选方案与否决理由

| 备选 | 否决理由 |
|---|---|
| 只在 README 贴用户级 zip 下载链接 | 其他开发者无法从仓库直接获取，版本与仓库脱节 |
| Skill 内不内置 CLI，改为相对路径指向仓库根 `bin/scaffold.mjs` | Skill 无法独立复制到 `~/.workbuddy/skills/` 分发，脱离仓库即失效 |
| 用构建脚本自动生成 Skill 副本 | 引入生成步骤与忽略规则，反而增加 clone 后缺文件的风险 |

## 后果

- **正向**：仓库即完整交付物；Skill 与 CLI 同步升级，一致性由自动化门禁守护；其他开发者一条命令即可装到用户级目录。
- **代价**：仓库内多一份 CLI 副本（约几百 KB），每次升级 CLI 必须同步更新 Skill 副本，`npm run verify` 会强制拦截遗漏。

## 禁止回退提示

- 禁止删除 `.workbuddy/skills/sdd-tdd-scaffold/` 或只更新根 CLI 而不更新 Skill 内置副本。
- 禁止在 `tests/skill-bundle.test.mjs` 中放宽逐文件一致性断言以绕过同步。
- 禁止让 `sync-skill.mjs` 在未显式 `--force` 时覆盖非本工具管理的既有用户级技能目录。
- 禁止跟随符号链接读写或删除目标目录外文件；重叠检测须解析 realpath（含符号链接别名），管理标记须整行精确匹配规范化目标路径，不得用子串包含判断。
