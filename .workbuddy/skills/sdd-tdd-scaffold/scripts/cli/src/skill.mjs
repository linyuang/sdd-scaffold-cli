/**
 * 配套 Skill 分发与一键同步（FR-12 / DEC-06）。
 *
 * 项目内 `.workbuddy/skills/sdd-tdd-scaffold/` 是 Skill 唯一事实源；本模块将其零依赖地
 * 同步到 WorkBuddy 用户级技能目录，避免其他开发者再手工寻找 zip 或记忆仓库路径。
 * 默认保护已有外部同名技能目录，必须显式 --force 才覆盖（DEC-06 禁止回退提示）；
 * 同时以 realpath 拒绝目标与事实源重叠（含符号链接别名），防止误把 SKILL_HOME 指向项目内而自毁。
 *
 * @spec FR-12
 * @decision DEC-06
 * @decision DEC-01
 * @guard tests/skill-bundle.test.mjs
 * @guard tests/skill-sync-hardening.test.mjs
 * @guard tests/skill-symlink-hardening.test.mjs
 * @guard tests/skill-realpath-hardening.test.mjs
 */
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SKILL_NAME = 'sdd-tdd-scaffold';
const MANAGED_MARKER = '.sdd-skill-managed';

/** 归一化路径用于重叠检测与标记指纹：去引号、统一盘符大小写与 Git Bash /c/... 形式 */
export function normalizeSkillPath(value) {
  return String(value)
    .trim()
    .replace(/^"(.*)"$/, '$1')
    .replace(/\\/g, '/')
    .replace(/^\/([a-z])\//i, '$1:/')
    .replace(/\/+$/, '')
    .toLowerCase();
}

/** 解析用户级技能根目录；SKILL_HOME 为空时回退默认位置，兼容 Git Bash 盘符路径 */
export function defaultSkillsHome(env = process.env) {
  const raw = typeof env.SKILL_HOME === 'string' ? env.SKILL_HOME.trim() : '';
  if (!raw) return resolve(join(homedir(), '.workbuddy/skills'));
  const normalized = raw
    .replace(/^"(.*)"$/, '$1')
    .replace(/\\/g, '/')
    .replace(/^\/([a-z])\//i, '$1:/');
  return resolve(normalized);
}

/** 定位 Skill 源目录：仓库根用 .workbuddy/skills/，内置 CLI 副本回退到上级 Skill 根 */
function resolveSkillSource(root) {
  const candidates = [
    join(root, '.workbuddy/skills', SKILL_NAME),
    resolve(root, '../..'),
  ];
  return candidates.find((dir) => existsSync(join(dir, 'SKILL.md'))) ?? candidates[0];
}

/** 判断两个目录是否相同或互为祖先，防止同步目标覆盖事实源自身 */
function overlaps(a, b) {
  const na = normalizeSkillPath(a);
  const nb = normalizeSkillPath(b);
  return na === nb || nb.startsWith(`${na}/`) || na.startsWith(`${nb}/`);
}

/** 解析符号链接真实路径；路径尚不存在时解析最近存在的祖先再拼接，避免别名绕过重叠检测 */
function realpathWithFallback(p) {
  try {
    return realpathSync(p);
  } catch (err) {
    if (err.code !== 'ENOENT') return p;
    const parent = dirname(p);
    if (parent === p) return p;
    return join(realpathWithFallback(parent), basename(p));
  }
}

/** 用 lstat 判断路径存在性（能识别悬空软链，existsSync 对悬空软链返回 false） */
function lstatOrNull(p) {
  try {
    return lstatSync(p);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

/** 清理目标下因删除陈旧文件而残留的空目录（不删目标根目录） */
function pruneEmptyDirs(dir, rootDir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (lstatOrNull(full)?.isDirectory()) pruneEmptyDirs(full, rootDir);
  }
  if (resolve(dir) !== resolve(rootDir) && readdirSync(dir).length === 0) rmdirSync(dir);
}

/** 递归收集相对路径文件清单；遇符号链接立即抛错，杜绝跟随删除或写穿目标外文件 */
function listFiles(dir, prefix = '') {
  const result = [];
  for (const name of readdirSync(dir)) {
    const rel = prefix ? `${prefix}/${name}` : name;
    const full = join(dir, name);
    const stat = lstatSync(full);
    if (stat.isSymbolicLink()) throw new Error(`禁止同步包含符号链接的目录：${rel}`);
    if (stat.isDirectory()) result.push(...listFiles(full, rel));
    else result.push(rel);
  }
  return result;
}

/** 安全扫描目录，把符号链接异常转为可读的错误信息 */
function safeListFiles(dir) {
  try {
    return { files: listFiles(dir), error: null };
  } catch (err) {
    return { files: [], error: err.message };
  }
}

/** 校验目录是否确实由本工具同步生成：标记须整行精确匹配本目标的规范化路径指纹 */
function isManagedByUs(target, normTarget) {
  const marker = join(target, MANAGED_MARKER);
  if (!existsSync(marker) || lstatSync(marker).isSymbolicLink() || !statSync(marker).isFile()) return false;
  const expectedLine = `${SKILL_NAME} managed by sdd-scaffold-cli @ ${normTarget}`;
  return readFileSync(marker, 'utf8')
    .split(/\r?\n/)
    .some((line) => line.trim() === expectedLine);
}

/**
 * 将项目内 Skill 同步到用户级技能目录。
 *
 * @param {{ skillsHome?: string, root?: string, dryRun?: boolean, force?: boolean }} options
 * @returns {{ ok: boolean, errors: string[], dryRun: boolean, target: string, copied: string[] }}
 */
export function syncSkill(options = {}) {
  const root = resolve(options.root ?? CLI_ROOT);
  const skillsHome = typeof options.skillsHome === 'string' && options.skillsHome.trim()
    ? resolve(options.skillsHome.trim().replace(/^"(.*)"$/, '$1').replace(/\\/g, '/').replace(/^\/([a-z])\//i, '$1:/'))
    : defaultSkillsHome();
  const source = resolveSkillSource(root);
  const target = join(skillsHome, SKILL_NAME);
  const normTarget = normalizeSkillPath(target);
  const dryRun = Boolean(options.dryRun);
  const force = Boolean(options.force);

  if (!existsSync(join(source, 'SKILL.md'))) {
    return { ok: false, errors: [`项目内缺少 Skill 资产：${source}`], dryRun, target, copied: [] };
  }
  // 目标与事实源重叠时，无论是否 --force 都拒绝，避免删除唯一事实源（DEC-06）
  const targetStat = lstatOrNull(target);
  if (targetStat?.isSymbolicLink()) {
    return { ok: false, errors: [`同步目标是符号链接，拒绝写入：${target}`], dryRun, target, copied: [] };
  }
  if (overlaps(realpathWithFallback(source), realpathWithFallback(target))) {
    return { ok: false, errors: ['同步目标与项目内 Skill 事实源重叠，拒绝执行以防自毁'], dryRun, target, copied: [] };
  }
  if (existsSync(target) && !isManagedByUs(target, normTarget) && !force) {
    return {
      ok: false,
      errors: [`目标已存在非本工具管理的技能目录 ${target}，如需覆盖请显式加 --force`],
      dryRun,
      target,
      copied: [],
    };
  }

  const sourceScan = safeListFiles(source);
  if (sourceScan.error) {
    return { ok: false, errors: [sourceScan.error], dryRun, target, copied: [] };
  }
  const files = sourceScan.files.filter((rel) => rel !== MANAGED_MARKER);
  const targetScan = existsSync(target) ? safeListFiles(target) : { files: [], error: null };
  if (targetScan.error) {
    return { ok: false, errors: [targetScan.error], dryRun, target, copied: [] };
  }
  if (dryRun) {
    return { ok: true, errors: [], dryRun, target, copied: files };
  }

  // 逐文件覆盖并清理陈旧文件，不整目录删除，进一步降低误删风险
  const desired = new Set(files);
  for (const rel of targetScan.files) {
    if (!desired.has(rel)) rmSync(join(target, rel), { force: true });
  }
  if (targetStat) pruneEmptyDirs(target, target);
  for (const rel of files) {
    const dst = join(target, rel);
    mkdirSync(dirname(dst), { recursive: true });
    copyFileSync(join(source, rel), dst);
  }
  writeFileSync(join(target, MANAGED_MARKER), `${SKILL_NAME} managed by sdd-scaffold-cli @ ${normTarget}\n`, 'utf8');
  return { ok: true, errors: [], dryRun, target, copied: files };
}

/** 直接执行时的最小 CLI 入口（--dry-run / --force） */
export function main(argv = process.argv.slice(2)) {
  const result = syncSkill({
    dryRun: argv.includes('--dry-run'),
    force: argv.includes('--force'),
  });
  if (!result.ok) {
    process.stderr.write(`${result.errors.join('\n')}\n`);
    return 1;
  }
  const action = result.dryRun ? '预演同步' : '已同步';
  process.stdout.write(`${action} ${SKILL_NAME} → ${result.target}（${result.copied.length} 个文件）\n`);
  return 0;
}
