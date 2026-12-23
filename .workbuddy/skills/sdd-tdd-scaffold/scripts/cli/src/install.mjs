/**
 * 全局安装与别名注册（FR-10 / FR-06 / DEC-05）。
 *
 * 设计约束：采用「自包含运行时副本 + PATH 目录轻量 shim」，保证源仓库移动后命令仍可用；
 * 不修改系统环境变量（避免 Windows PATH 截断与越权写入），仅给出诊断提示。
 * 零第三方依赖，仅使用 Node 内置模块（DEC-01）。
 *
 * @spec FR-06
 * @spec FR-10
 * @decision DEC-01
 * @decision DEC-05
 * @guard tests/cli-install.test.mjs
 * @guard tests/review-install-hardening.test.mjs
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SHIM_MARKER = 'sdd-scaffold-cli shim';
const RUNTIME_ENTRIES = ['bin', 'src', 'assets', 'package.json'];

/** 默认全局命令别名 */
export const DEFAULT_ALIAS = 'sdd';

/** 别名仅允许字母开头与字母/数字/下划线/连字符，杜绝路径穿越 */
const ALIAS_RE = /^[a-zA-Z][a-zA-Z0-9_-]*$/;

/** 校验并规范化别名；非法时抛出清晰错误（FR-10） */
export function validateAlias(alias) {
  if (typeof alias !== 'string' || !ALIAS_RE.test(alias)) {
    throw new TypeError(`别名非法：${String(alias)}（仅允许字母开头，由字母、数字、-、_ 组成）`);
  }
  return alias;
}

/** 归一化路径用于 PATH 比较：去引号、兼容 Windows 盘符大小写与 Git Bash 的 /c/... 形式 */
function normalizePath(value) {
  return String(value)
    .trim()
    .replace(/^"(.*)"$/, '$1')
    .replace(/\\/g, '/')
    .replace(/^\/([a-z])\//i, '$1:/')
    .replace(/\/+$/, '')
    .toLowerCase();
}

/** 判断目录是否位于给定环境变量的 PATH 中（FR-10） */
export function isInPath(dir, env = process.env, platform = process.platform) {
  // 绝对路径直接归一化，避免在 Windows 上 resolve('/opt/...') 被加上宿主盘符导致跨平台判定失真
  const raw = String(dir);
  const isAbsoluteLike = raw.startsWith('/') || raw.startsWith('\\') || /^[a-zA-Z]:[\\/]/.test(raw);
  const target = normalizePath(isAbsoluteLike ? raw : resolve(dir));
  const entries = String(env.PATH ?? env.Path ?? '')
    .split(platform === 'win32' ? ';' : ':')
    .filter(Boolean);
  return entries.some((entry) => normalizePath(entry) === target);
}

/** 探测 npm 全局 bin 目录；失败时返回 null，不影响安装流程 */
function npmGlobalBin(env, platform, spawn) {
  try {
    const result = spawn('npm', ['prefix', '-g'], { env, encoding: 'utf8' });
    if (result.status !== 0 || !result.stdout) return null;
    const prefix = result.stdout.trim();
    return platform === 'win32' ? prefix : join(prefix, 'bin');
  } catch {
    return null;
  }
}

/**
 * 选择 bin 目录：显式 --bin-dir > SDD_BIN_DIR > PATH 中已存在的目录 > 已存在的候选。
 * 未命中 PATH 时仍返回候选目录，由调用方输出修复提示。
 */
export function chooseBinDir({ binDir, env = process.env, platform = process.platform, home = homedir(), spawn = spawnSync } = {}) {
  if (binDir) return { binDir: resolve(binDir), inPath: isInPath(binDir, env, platform) };
  if (env.SDD_BIN_DIR) {
    const custom = resolve(env.SDD_BIN_DIR);
    return { binDir: custom, inPath: isInPath(custom, env, platform) };
  }
  const candidates = [
    npmGlobalBin(env, platform, spawn),
    join(home, '.local/bin'),
    platform === 'win32' && env.APPDATA ? join(env.APPDATA, 'npm') : null,
    platform !== 'win32' ? '/usr/local/bin' : null,
  ].filter((item) => typeof item === 'string' && item.length > 0);
  const unique = [...new Set(candidates.map((item) => resolve(item)))];
  const ranked = [
    unique.find((dir) => isInPath(dir, env, platform) && existsSync(dir)),
    unique.find((dir) => isInPath(dir, env, platform)),
    unique.find((dir) => existsSync(dir)),
    unique[0],
  ].filter((dir) => typeof dir === 'string');
  const chosen = ranked[0] ?? join(home, '.local/bin');
  return { binDir: chosen, inPath: isInPath(chosen, env, platform) };
}

/**
 * 生成跨平台别名 shim。Windows 同时写 .cmd（cmd/PowerShell）与无扩展名 bash shim（Git Bash）；
 * POSIX 写可执行 sh 脚本。所有 shim 均带标记，便于幂等识别与覆盖保护。
 *
 * @returns {Array<{ path: string, content: string, mode?: number }>}
 */
export function buildShims({ alias, entryPath, platform = process.platform }) {
  validateAlias(alias);
  const posixEntry = String(entryPath).replace(/\\/g, '/');
  const bash = `#!/usr/bin/env sh\n# ${SHIM_MARKER}\nexec node "${posixEntry}" "$@"\n`;
  if (platform === 'win32') {
    const cmd = `@echo off\r\nrem ${SHIM_MARKER}\r\nnode "${entryPath}" %*\r\n`;
    return [
      { path: `${alias}.cmd`, content: cmd },
      { path: alias, content: bash },
    ];
  }
  return [{ path: alias, content: bash, mode: 0o755 }];
}

/** 生成 PATH 修复提示，不自动改写系统环境变量（DEC-05） */
export function pathHint(binDir, platform = process.platform) {
  if (platform === 'win32') {
    return `bin 目录不在 PATH 中，请在 PowerShell 执行一次后重开终端：[Environment]::SetEnvironmentVariable('Path', $env:Path + ';${binDir}', 'User')`;
  }
  return `bin 目录不在 PATH 中，请在 shell 配置中加入：export PATH="${binDir}:$PATH"`;
}

/** 列出运行时文件（纯计算，不写盘；dryRun 与实装共用同一清单来源） */
function listRuntimeFiles(sourceDir, installDir) {
  const files = [];
  for (const entry of RUNTIME_ENTRIES) {
    const src = join(sourceDir, entry);
    const dst = join(installDir, entry);
    if (!existsSync(src)) continue;
    if (entry === 'package.json') {
      files.push({ src, dst, rel: entry });
      continue;
    }
    const walk = (dir, targetDir) => {
      for (const item of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, item.name);
        const target = join(targetDir, item.name);
        if (item.isDirectory()) walk(full, target);
        else if (item.isFile() || item.isSymbolicLink()) {
          files.push({ src: full, dst: target, rel: relative(installDir, target).replace(/\\/g, '/') });
        }
      }
    };
    walk(src, dst);
  }
  return files;
}

/** 递归复制目录内容到安装目录，仅写入运行时所需文件 */
function copyRuntime(sourceDir, installDir) {
  const files = listRuntimeFiles(sourceDir, installDir);
  for (const { src, dst } of files) {
    mkdirSync(dirname(dst), { recursive: true });
    copyFileSync(src, dst);
  }
  return files.map((file) => file.rel);
}

/** 收集 Windows 下可能遮蔽 shim 的同名命令（按 PATHEXT 优先级） */
function conflictCandidates(alias, platform, env) {
  const names = [alias];
  if (platform === 'win32') {
    const exts = String(env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean);
    for (const ext of exts) names.push(`${alias}${ext.toLowerCase()}`);
  }
  return [...new Set(names)];
}

/**
 * 执行全局安装计划；dryRun 时只计算不写盘。
 * @returns {{ ok: boolean, errors: string[], dryRun: boolean, installDir: string, binDir: string, inPath: boolean, hint: string|null, copied: string[], shims: string[] }}
 */
export function installGlobal(options = {}) {
  const sourceDir = resolve(options.sourceDir ?? CLI_ROOT);
  const installDir = resolve(options.installDir ?? join(homedir(), '.sdd-scaffold-cli'));
  const alias = validateAlias(options.alias ?? DEFAULT_ALIAS);
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const spawn = options.spawn ?? spawnSync;
  const dryRun = options.dryRun === true;
  const force = options.force === true;

  const binDir = options.binDir
    ? { binDir: resolve(options.binDir), inPath: isInPath(options.binDir, env, platform) }
    : chooseBinDir({ env, platform, home: options.home ?? homedir(), spawn });

  const entryPath = join(installDir, 'bin/scaffold.mjs');
  const shims = buildShims({ alias, entryPath, platform });
  const errors = [];

  // Windows 下 .exe/.bat/.com 优先级高于 .cmd，必须一并检测，避免 shim 被外部命令遮蔽
  for (const name of conflictCandidates(alias, platform, env)) {
    const target = join(binDir.binDir, name);
    if (!force && existsSync(target)) {
      const content = readFileSync(target, 'utf8');
      if (!content.includes(SHIM_MARKER)) {
        errors.push(`目标 bin 目录已存在同名命令：${target}（使用 --force 覆盖，或换一个别名）`);
      }
    }
  }
  if (errors.length > 0) return { ok: false, errors, dryRun, installDir, binDir: binDir.binDir, inPath: binDir.inPath, hint: null, copied: [], shims: [] };

  const copied = dryRun
    ? listRuntimeFiles(sourceDir, installDir).map((file) => file.rel)
    : copyRuntime(sourceDir, installDir);
  if (!dryRun) {
    mkdirSync(binDir.binDir, { recursive: true });
    for (const shim of shims) {
      const target = join(binDir.binDir, shim.path);
      writeFileSync(target, shim.content, 'utf8');
      if (shim.mode !== undefined) chmodSync(target, shim.mode);
    }
  }

  return {
    ok: true,
    errors: [],
    dryRun,
    installDir,
    binDir: binDir.binDir,
    inPath: binDir.inPath,
    hint: binDir.inPath ? null : pathHint(binDir.binDir, platform),
    copied,
    shims: shims.map((shim) => join(binDir.binDir, shim.path)),
  };
}
