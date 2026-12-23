# DEC-05：全局别名采用「自包含副本 + PATH shim」

- **对应需求**：`FR-10`、`FR-11`
- **状态**：已采纳

## 背景

CLI 最初要求 `node bin/scaffold.mjs create <相对路径>`，每次都要先进入 CLI 目录、再按实际项目位置拼相对路径，使用成本高。用户希望「全局安装 + 别名注册」，进入任意目录即可直接敲 `sdd create my-app` 或 `sdd init`。

可选方案：

1. **仅依赖 `npm install -g`**：`package.json` 已有 `bin` 字段，但本机 `npm prefix -g` 为 `D:\environment\nodejs\node_global`，不在 PATH；且全局安装后的包仍可能与源仓库目录耦合，跨机器分发需要 npm registry。
2. **仅写 PATH shim 指向源仓库**：实现最简，但源仓库目录一旦移动或删除，全局命令立即失效。
3. **自包含副本 + PATH shim（本决策）**：把 `bin/`、`src/`、`assets/`、`package.json` 复制到用户安装目录，再在 PATH 中的 bin 目录写轻量 shim 指向副本。

## 决策

- 提供 `sdd install [alias]`（默认别名 `sdd`），执行两步：
  1. 将 CLI 运行时自包含复制到安装根目录（默认 `os.homedir()/.sdd-scaffold-cli`，可用 `--install-dir` 覆盖）；
  2. 在选定 bin 目录生成别名 shim：Windows 同时生成 `<alias>.cmd`（cmd/PowerShell）与 `<alias>`（Git Bash），POSIX 生成可执行 `<alias>`。
- bin 目录按优先级自动探测：显式 `--bin-dir` / `SDD_BIN_DIR` → 已在 PATH 的 npm 全局 bin → 已在 PATH 的 `~/.local/bin`、`%APPDATA%\npm`、`/usr/local/bin` → npm 全局 bin（并提示补 PATH）。
- 保留 `package.json` 的 `bin: { "sdd": "./bin/scaffold.mjs" }`，兼容 `npm install -g` 标准路径。
- 别名限制为 `[a-zA-Z][a-zA-Z0-9_-]*`，防止路径穿越；同名 shim 若指向外部程序则默认报错，显式 `--force` 才覆盖。

## 后果

- **收益**：零依赖、免管理员权限、源目录移动后仍可用；任意工作目录下 `sdd create my-app` / `sdd init` 即开即用；同时支持 npm 全局安装路径。
- **代价**：CLI 升级后需重新执行 `sdd install` 同步副本；不擅自改写用户系统 PATH 环境变量，若探测到的 bin 目录不在 PATH 需按提示手动添加一次。

## 禁止回退提示

- 禁止改回「必须进入 CLI 目录才能运行」或「`create` 强制要求显式目标目录」。
- 禁止在 `install` 中自动写入 Windows 注册表 / 用户环境变量（避免 PATH 截断与越权修改），只允许输出诊断提示。
- 禁止让 shim 直接指向源仓库 `bin/scaffold.mjs` 造成目录移动即失效。

## 守护测试

`tests/cli-install.test.mjs`（`FR-10` / `DEC-05`）、`tests/cli-cwd.test.mjs`（`FR-11`）。
