/**
 * 文件生成、冲突检测与 package.json 脚本注入（FR-01 / FR-03 / FR-05 / FR-06 / FR-07 / FR-09 / FR-11）。
 * 设计约束：init 默认不覆盖已有文件（DEC-03）；package.json 仅注入缺失的 trace 脚本，
 * 绝不改写既有 scripts.trace，保护旧项目技术栈；--name 缺省时对目录名做清洗（FR-07）。
 *
 * @spec FR-01
 * @spec FR-03
 * @spec FR-04
 * @spec FR-05
 * @spec FR-06
 * @spec FR-07
 * @spec FR-08
 * @spec FR-09
 * @spec FR-11
 * @decision DEC-01
 * @decision DEC-02
 * @decision DEC-03
 * @guard tests/cli-create.test.mjs
 * @guard tests/cli-init.test.mjs
 * @guard tests/cli-options.test.mjs
 * @guard tests/cli-cwd.test.mjs
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  generateAdrReadme,
  generateAgentsMd,
  generateDesignMd,
  generatePlanMd,
  generateReadmeMd,
  generateSddConfig,
  generateSpecMd,
  generateTraceabilityMd,
  generateTraceCheckScript,
  generateTsPreset,
} from './templates.mjs';

/** npm 包名规则（含 @scope/ 形式） */
export const NAME_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;

/** 校验项目名；不合法时抛出带「项目名」字样的 TypeError */
export function validateName(name) {
  if (typeof name !== 'string' || name.length === 0 || name.length > 214 || !NAME_RE.test(name)) {
    throw new TypeError(`项目名非法：${String(name)}（仅允许小写字母、数字、-、_、. 或 @scope/ 前缀）`);
  }
  return name;
}

/**
 * 将目录名清洗为合法包名，仅供 --name 缺省推导使用（FR-07 / FR-11）。
 * 当前目录可能包含大写、空格或中文（如 C:\\Users\\Me\\我的项目），
 * 不应因此拒绝生成 SDD 骨架；显式 --name 仍走严格校验。
 */
export function sanitizeName(raw) {
  const cleaned = String(raw)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')
    .slice(0, 214);
  return cleaned.length > 0 ? cleaned : 'app';
}

/** 目录是否存在可见文件（用于 create 的非空目录保护） */
function isNonEmpty(dir) {
  if (!existsSync(dir)) return false;
  return readdirSync(dir).some((entry) => entry !== '.git');
}

/** 读取 README.md 形式的内置项目级 superpowers 技能文件 */
function collectSuperpowers(assetsDir) {
  if (!assetsDir || !existsSync(assetsDir)) return [];
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        files.push({
          path: `.workbuddy/skills/superpowers/${full.slice(assetsDir.length + 1).replace(/\\/g, '/')}`,
          content: readFileSync(full, 'utf8'),
        });
      }
    }
  };
  walk(assetsDir);
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

/** 合并已有 package.json 的 scripts.trace，不覆盖已有值；非法 JSON 时返回 warning 而不崩溃 */
function patchPackageJson(targetDir) {
  const pkgPath = join(targetDir, 'package.json');
  if (!existsSync(pkgPath)) return { patch: null, warning: null };
  let pkg;
  try {
    pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  } catch {
    return { patch: null, warning: '已有 package.json 不是合法 JSON，未注入 scripts.trace，请手动添加' };
  }
  if (pkg === null || typeof pkg !== 'object' || Array.isArray(pkg)) {
    return { patch: null, warning: '已有 package.json 不是 JSON 对象，未注入 scripts.trace，请手动添加' };
  }
  if (pkg.scripts && typeof pkg.scripts.trace === 'string' && pkg.scripts.trace.length > 0) {
    return { patch: null, warning: null };
  }
  return {
    patch: {
      path: 'package.json',
      content: JSON.stringify(
        { ...pkg, scripts: { ...pkg.scripts, trace: 'node scripts/check-traceability.mjs' } },
        null,
        2,
      ) + '\n',
    },
    warning: null,
  };
}

/**
 * 构造生成计划（纯计算，不落盘）。
 * @returns {{ targetDir: string, toWrite: Array<{path:string,content:string}>, skipped: string[], warnings: string[], packagePatch: object|null }}
 */
export function buildPlan(options) {
  const target = resolve(options.targetDir);
  const name = options.name !== undefined
    ? validateName(options.name)
    : validateName(sanitizeName(basename(target)));
  const description = options.description || 'SDD + TDD 工程项目';
  const command = options.command === 'init' ? 'init' : 'create';

  if (command === 'create' && !options.force && isNonEmpty(target)) {
    throw new Error(`目标目录非空：${target}（使用 --force 允许覆盖同名生成文件，或改用 init 增量接入）`);
  }

  const desired = [
    { path: 'AGENTS.md', content: generateAgentsMd(name) },
    { path: 'README.md', content: generateReadmeMd(name, description) },
    { path: 'docs/SPEC.md', content: generateSpecMd() },
    { path: 'docs/ADR/README.md', content: generateAdrReadme() },
    { path: 'docs/TRACEABILITY.md', content: generateTraceabilityMd() },
    { path: 'docs/DESIGN.md', content: generateDesignMd(name, description) },
    { path: 'docs/PLAN.md', content: generatePlanMd() },
    { path: 'sdd.config.json', content: generateSddConfig() },
    { path: 'scripts/check-traceability.mjs', content: generateTraceCheckScript() },
  ];

  if (options.preset === 'ts') desired.push(...generateTsPreset(name));
  const assetsDir = options.assetsDir ?? resolve(dirname(fileURLToPath(import.meta.url)), '../assets/superpowers');
  if (options.superpowers !== false) desired.push(...collectSuperpowers(assetsDir));

  const toWrite = [];
  const skipped = [];
  for (const file of desired) {
    const exists = existsSync(join(target, file.path));
    if (exists && !options.force) {
      skipped.push(file.path);
      continue;
    }
    // package.json 始终只做 trace 脚本合并，不用模板覆盖
    if (file.path === 'package.json' && exists) {
      skipped.push(file.path);
      continue;
    }
    toWrite.push(file);
  }

  const { patch: packagePatch, warning: packageWarning } = patchPackageJson(target);
  const warnings = [];
  if (skipped.includes('AGENTS.md')) {
    warnings.push('已有 AGENTS.md 未覆盖：请手动合并本工具提供的稳定规则章节（§2.1–§2.6、§7）');
  }
  if (packageWarning) warnings.push(packageWarning);

  return { targetDir: target, toWrite, skipped, warnings, packagePatch };
}

/** 执行生成计划；dryRun 时只返回清单不写盘 */
export function applyPlan(plan, options = {}) {
  const dryRun = options.dryRun === true;
  if (!dryRun) {
    for (const file of plan.toWrite) {
      const full = join(plan.targetDir, file.path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, file.content, 'utf8');
    }
    if (plan.packagePatch) {
      const full = join(plan.targetDir, plan.packagePatch.path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, plan.packagePatch.content, 'utf8');
    }
  }
  return {
    created: plan.toWrite.map((f) => f.path),
    skipped: plan.skipped,
    patchedPackage: plan.packagePatch !== null,
    warnings: plan.warnings,
    dryRun,
  };
}
