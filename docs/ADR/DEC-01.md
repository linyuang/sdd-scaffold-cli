# DEC-01：零第三方依赖，仅用 Node 内置模块实现

- **背景**：CLI 要在任意用户机器、任意技术栈项目上直接运行，目标环境可能没有 npm 安装权限或网络。
- **决策**：全部实现只用 `node:fs` / `node:path` / `node:url` / `node:os` / `node:test`，无 `package.json` 运行时依赖；`node bin/scaffold.mjs` 即可执行。
- **备选与否决**：`commander` + `fs-extra` —— 增加安装步骤与供应链风险，否决。
- **后果**：二进制体积为零、启动快、可随 Skill 单目录分发；参数解析需手写但保持精简。
- **禁止回退提示**：禁止引入运行时第三方依赖；新增能力优先用 Node 内置模块解决。
- **守护测试**：`tests/cli-create.test.mjs`
