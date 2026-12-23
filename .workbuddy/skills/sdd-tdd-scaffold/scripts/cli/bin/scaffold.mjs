#!/usr/bin/env node
/**
 * SDD + TDD 工程纪律脚手架 CLI 入口（DEC-01：零第三方依赖，仅用 Node 内置模块）。
 * 支持 create（当前目录新建项目）、init（旧项目增量接入）与 install（全局别名注册）。
 * 默认目标为当前工作目录，避免用户每次拼相对路径（FR-11）。
 *
 * @spec FR-06
 * @spec FR-10
 * @spec FR-11
 * @decision DEC-01
 * @decision DEC-05
 * @guard tests/cli-options.test.mjs
 * @guard tests/cli-cwd.test.mjs
 * @guard tests/cli-install.test.mjs
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPlan, buildPlan } from '../src/generate.mjs';
import { DEFAULT_ALIAS, installGlobal } from '../src/install.mjs';

const CLI_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const HELP = `sdd-scaffold-cli — 技术栈无关的 SDD + TDD 工程纪律脚手架

用法:
  sdd install [alias] [选项]    全局安装并注册别名（默认 sdd）
  sdd create [name] [选项]      在当前目录下创建 <name> 子目录（省略或 . 则就地生成）
  sdd init [选项]               在当前目录增量接入已有项目（默认当前目录）
  node bin/scaffold.mjs <命令>  未全局安装时可直接用 node 调用

选项:
  --name <pkg>          项目名（符合 npm 包名规则，默认取目录名）
  --description <text>  项目简介
  --preset ts           可选：生成 TypeScript + Vitest + ESLint + tsup 基线
  --no-superpowers      不内置 .workbuddy/skills/superpowers/
  --dry-run             仅打印将创建/跳过的文件清单，不落盘
  --force               允许覆盖同名生成文件
  --dir <dir>           显式指定目标目录（与位置参数互斥）
  --bin-dir <dir>       install 专用：指定别名 shim 写入目录
  --install-dir <dir>   install 专用：指定运行时副本安装目录
  --help                查看帮助
`;

/** 解析命令行参数，返回 command 与选项对象；未指定目录时默认当前工作目录（FR-11） */
export function parseArgs(argv) {
  const args = [...argv];
  const command = ['create', 'init', 'install'].includes(args[0]) ? args.shift() : 'init';
  const options = {
    command,
    targetDir: undefined,
    name: undefined,
    description: undefined,
    preset: 'none',
    superpowers: true,
    dryRun: false,
    force: false,
    alias: DEFAULT_ALIAS,
    binDir: undefined,
    installDir: undefined,
    assetsDir: resolve(CLI_DIR, 'assets/superpowers'),
  };
  let positionalProvided = false;
  let dirProvided = false;

  /** 选项必须显式带值，避免把下一个选项误当值或静默回退到默认值 */
  const nextValue = (flag, index) => {
    const value = args[index + 1];
    if (value === undefined || value.startsWith('-')) throw new Error(`选项 ${flag} 缺少值`);
    return value;
  };

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    switch (arg) {
      case '--name': options.name = nextValue(arg, i); i += 1; break;
      case '--description': options.description = nextValue(arg, i); i += 1; break;
      case '--dir': options.targetDir = nextValue(arg, i); dirProvided = true; i += 1; break;
      case '--bin-dir': options.binDir = nextValue(arg, i); i += 1; break;
      case '--install-dir': options.installDir = nextValue(arg, i); i += 1; break;
      case '--preset': options.preset = nextValue(arg, i); i += 1; break;
      case '--no-superpowers': options.superpowers = false; break;
      case '--dry-run': options.dryRun = true; break;
      case '--force': options.force = true; break;
      case '--help':
      case '-h': options.help = true; break;
      default:
        if (!arg.startsWith('-') && command === 'create' && !positionalProvided) {
          options.targetDir = arg;
          positionalProvided = true;
        } else if (!arg.startsWith('-') && command === 'install' && !positionalProvided) {
          options.alias = arg;
          positionalProvided = true;
        } else {
          throw new Error(`未知参数：${arg}`);
        }
    }
  }

  if (command === 'install') {
    // install 只处理安装位置与别名，拒绝项目生成选项，避免误用（FR-10）
    if (options.preset !== 'none' || options.targetDir !== undefined || options.name !== undefined
      || options.description !== undefined || options.superpowers === false || dirProvided) {
      throw new Error('install 命令仅支持 [alias]、--bin-dir、--install-dir、--dry-run、--force');
    }
    return options;
  }
  if (options.preset !== 'none' && options.preset !== 'ts') {
    throw new Error(`不支持的 --preset：${options.preset}（可选：ts）`);
  }
  if (options.command === 'init' && options.preset !== 'none') {
    throw new Error('--preset 仅 create 命令可用（init 不改动既有项目技术栈）');
  }
  // 位置参数与 --dir 同时给出会造成目标歧义，直接拒绝而非暗中择一（FR-11）
  if (positionalProvided && dirProvided) {
    throw new Error('位置参数与 --dir 互斥，请只指定其一');
  }
  options.targetDir = resolve(options.targetDir ?? '.');
  return options;
}

/** 执行 CLI 并返回进程退出码 */
export function main(argv = process.argv.slice(2)) {
  try {
    const options = parseArgs(argv);
    if (options.help) {
      process.stdout.write(HELP);
      return 0;
    }
    if (options.command === 'install') {
      const result = installGlobal({ sourceDir: CLI_DIR, ...options });
      if (!result.ok) {
        for (const error of result.errors) process.stderr.write(`错误：${error}\n`);
        return 1;
      }
      const verb = result.dryRun ? '将安装' : '已安装';
      process.stdout.write(`${result.dryRun ? '[dry-run] ' : ''}${verb}别名 ${options.alias}\n`);
      process.stdout.write(`  -> 运行时副本：${result.installDir}\n`);
      for (const shim of result.shims) process.stdout.write(`  + ${shim}\n`);
      if (result.hint) process.stdout.write(`  ! ${result.hint}\n`);
      else process.stdout.write('  ✓ bin 目录已在 PATH 中，可直接执行 alias 命令\n');
      return 0;
    }
    const plan = buildPlan(options);
    const result = applyPlan(plan, options);
    const verb = result.dryRun ? '将创建' : '已创建';
    process.stdout.write(`${result.dryRun ? '[dry-run] ' : ''}${options.command} ${plan.targetDir}\n`);
    for (const file of result.created) process.stdout.write(`  + ${file}\n`);
    if (result.patchedPackage) {
      process.stdout.write(`  ~ package.json（${result.dryRun ? '将注入' : '已注入'} scripts.trace）\n`);
    }
    for (const file of result.skipped) process.stdout.write(`  = 跳过（已存在）${file}\n`);
    for (const warn of result.warnings) process.stdout.write(`  ! ${warn}\n`);
    process.stdout.write(`${verb} ${result.created.length} 个文件，跳过 ${result.skipped.length} 个文件\n`);
    return 0;
  } catch (error) {
    process.stderr.write(`错误：${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
