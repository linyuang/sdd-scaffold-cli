#!/usr/bin/env node
/**
 * SDD + TDD 工程纪律脚手架 CLI 入口（DEC-01：零第三方依赖，仅用 Node 内置模块）。
 * 支持 create（新建项目）与 init（旧项目增量接入），默认不绑定技术栈。
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPlan, buildPlan } from '../src/generate.mjs';

const CLI_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const HELP = `sdd-scaffold-cli — 技术栈无关的 SDD + TDD 工程纪律脚手架

用法:
  node bin/scaffold.mjs create <dir> [选项]   新建项目骨架
  node bin/scaffold.mjs init [选项]           增量接入已有项目（默认当前目录）

选项:
  --name <pkg>          项目名（符合 npm 包名规则，默认取目录名）
  --description <text>  项目简介
  --preset ts           可选：生成 TypeScript + Vitest + ESLint + tsup 基线
  --no-superpowers      不内置 .workbuddy/skills/superpowers/
  --dry-run             仅打印将创建/跳过的文件清单，不落盘
  --force               允许覆盖同名生成文件
  --dir <dir>           init 的目标目录（默认当前目录）
  --help                查看帮助
`;

/** 解析命令行参数，返回 command 与选项对象 */
export function parseArgs(argv) {
  const args = [...argv];
  const command = args[0] === 'create' || args[0] === 'init' ? args.shift() : 'init';
  const options = {
    command,
    targetDir: command === 'create' ? args.find((a) => !a.startsWith('-')) : undefined,
    name: undefined,
    description: undefined,
    preset: 'none',
    superpowers: true,
    dryRun: false,
    force: false,
    assetsDir: resolve(CLI_DIR, 'assets/superpowers'),
  };

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (command === 'create' && options.targetDir === undefined && !arg.startsWith('-')) {
      options.targetDir = arg;
    } else if (arg === '--name') {
      options.name = args[++i];
    } else if (arg === '--description') {
      options.description = args[++i];
    } else if (arg === '--dir') {
      options.targetDir = args[++i];
    } else if (arg === '--preset') {
      options.preset = args[++i];
    } else if (arg === '--no-superpowers') {
      options.superpowers = false;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--force') {
      options.force = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (command === 'create' && options.targetDir === undefined && !arg.startsWith('-')) {
      options.targetDir = arg;
    } else {
      throw new Error(`未知参数：${arg}`);
    }
  }

  options.targetDir = resolve(options.targetDir ?? '.');
  if (options.preset !== 'none' && options.preset !== 'ts') {
    throw new Error(`不支持的 --preset：${options.preset}（可选：ts）`);
  }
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
    if (options.command === 'create' && !argv.includes(options.targetDir) && !argv.includes('.')) {
      // create 未显式给目录时由 parseArgs 兜底到当前目录，但 create 要求显式目录
      const positional = argv.filter((a) => !a.startsWith('-') && !['create', '--name', '--description', '--preset', '--dir'].includes(a));
      if (positional.length === 0) throw new Error('create 命令需要指定目标目录');
    }
    const plan = buildPlan(options);
    const result = applyPlan(plan, options);
    const verb = result.dryRun ? '将创建' : '已创建';
    process.stdout.write(`${result.dryRun ? '[dry-run] ' : ''}${options.command} ${plan.targetDir}\n`);
    for (const file of result.created) process.stdout.write(`  + ${file}\n`);
    if (result.patchedPackage) process.stdout.write(`  ~ package.json（注入 scripts.trace）\n`);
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
