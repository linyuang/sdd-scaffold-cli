# 内置 CLI 使用说明

CLI 路径：`<skill-dir>/scripts/cli/bin/scaffold.mjs`，零第三方依赖，只需 Node ≥ 18。执行一次 `install` 后可在任意目录直接敲 `sdd`。

## 命令

| 命令 | 说明 |
|---|---|
| `install [alias]` | 全局安装并注册别名（默认 `sdd`）；自包含副本 + PATH shim，不修改系统环境变量 |
| `create [name]` | 在当前目录下创建 `<name>` 子目录；省略或 `.` 就地生成；非空目录默认拒绝，需 `--force` |
| `init [--dir <dir>]` | 增量接入已有项目（默认当前目录），只写缺失文件 |

## 选项

| 选项 | 说明 |
|---|---|
| `--name <pkg>` | 项目名（符合 npm 包名规则，默认取目录名） |
| `--description <text>` | 项目简介，默认「SDD + TDD 工程项目」 |
| `--preset ts` | 仅 `create` 可用：生成 TypeScript + Vitest + ESLint 禁断言 + tsup 基线，并把 `trace` 接入 `verify` |
| `--no-superpowers` | 不内置 `.workbuddy/skills/superpowers/` |
| `--dry-run` | 仅打印将创建/跳过的文件清单，不落盘 |
| `--force` | 允许覆盖同名生成文件（已有 `scripts.trace` 仍不改写） |
| `--dir <dir>` | 显式指定目标目录（与位置参数互斥；省略时默认当前目录） |
| `--bin-dir <dir>` | `install` 专用：指定别名 shim 写入目录（也可用 `SDD_BIN_DIR`） |
| `--install-dir <dir>` | `install` 专用：指定自包含运行时副本安装目录 |
| `--help` | 查看帮助 |

## 典型场景

```bash
# 0. 一次性全局安装（之后任意目录直接敲 sdd）
node <skill-dir>/scripts/cli/bin/scaffold.mjs install

# 1. 进入父目录后新建 Python 项目（默认技术栈无关，无需相对路径）
sdd create my-py --description "Python 数据服务"

# 2. 已进入空目录时就地生成；或显式启用 TS 基线
sdd init
sdd create my-lib --preset ts

# 3. 旧项目增量接入（先预览再执行）
cd ../legacy
sdd init --dry-run
sdd init
```

## 生成后的验证

- 新项目尚无业务 FR/DEC 时，追溯校验应直接通过（空规格视为合法）。
- 校验命令：`node scripts/check-traceability.mjs`；有 `package.json` 时自动补齐 `scripts.trace`。
- 非 JS 项目通过 `sdd.config.json` 配置 `srcDir` / `testDir` / `sourceExtensions` / `testFilePattern`；注释锚点兼容 `//`、`*`、`/*`、`#`。

## 故障处理

- **目标目录非空**：改用 `init` 增量接入，或显式加 `--force`。
- **已有 AGENTS.md 未覆盖**：CLI 输出 warning，需手动把稳定规则章节（§2.1–§2.6、§7）合并进原有文档。
- **package.json 非法 JSON / 非对象**：CLI 不会崩溃或覆盖，输出 warning 提醒手动添加 `scripts.trace`。
