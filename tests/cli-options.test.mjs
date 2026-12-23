// TDD 循环 4：--dry-run / --force / --preset ts / superpowers 开关与 CLI 入口
// @spec FR-04
// @spec FR-05
// @spec FR-06
// @spec FR-08
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { applyPlan, buildPlan } from '../src/generate.mjs';
import { main } from '../bin/scaffold.mjs';

const dirs = [];
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), 'sdd-opt-'));
  dirs.push(root);
  return root;
}
afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});
function options(targetDir, overrides = {}) {
  return {
    command: 'create',
    targetDir,
    name: 'opt-app',
    description: '选项测试',
    preset: 'none',
    superpowers: true,
    dryRun: false,
    force: false,
    ...overrides,
  };
}

describe('TDD 循环 4 [FR-04][FR-05][FR-06][FR-08]', () => {
  it('FR-04 | 默认内置 7 个 superpowers 文件，--no-superpowers 时跳过', () => {
    const root = tempRoot();
    const withSkill = join(root, 'with');
    const withoutSkill = join(root, 'without');
    applyPlan(buildPlan(options(withSkill)));
    applyPlan(buildPlan(options(withoutSkill, { superpowers: false })));
    assert.equal(existsSync(join(withSkill, '.workbuddy/skills/superpowers/SKILL.md')), true);
    assert.equal(existsSync(join(withSkill, '.workbuddy/skills/superpowers/references/03-tdd.md')), true);
    assert.equal(existsSync(join(withoutSkill, '.workbuddy')), false);
  });

  it('FR-05 | 非空目录默认拒绝，--force 允许覆盖同名生成文件', () => {
    const root = tempRoot();
    writeFileSync(join(root, 'AGENTS.md'), '# 旧内容\n', 'utf8');
    assert.throws(() => buildPlan(options(root)), /非空/);
    applyPlan(buildPlan(options(root, { force: true })));
    assert.notEqual(readFileSync(join(root, 'AGENTS.md'), 'utf8'), '# 旧内容\n');
    assert.equal(existsSync(join(root, 'docs/SPEC.md')), true);
  });

  it('FR-06 | --dry-run 返回完整清单但不创建目录或文件', () => {
    const root = tempRoot();
    const target = join(root, 'preview');
    const plan = buildPlan(options(target, { dryRun: true }));
    const result = applyPlan(plan, { dryRun: true });
    assert.equal(result.dryRun, true);
    assert.equal(result.created.length > 10, true);
    assert.equal(existsSync(target), false);
  });

  it('FR-08 | --preset ts 生成 TS 基线且 verify 含 trace、ESLint 禁断言', () => {
    const root = tempRoot();
    const target = join(root, 'ts-lib');
    applyPlan(buildPlan(options(target, { preset: 'ts' })));
    const pkg = JSON.parse(readFileSync(join(target, 'package.json'), 'utf8'));
    assert.equal(pkg.scripts.trace, 'node scripts/check-traceability.mjs');
    assert.match(pkg.scripts.verify, /npm run trace/);
    assert.equal(existsSync(join(target, 'tsconfig.json')), true);
    assert.equal(existsSync(join(target, 'vitest.config.ts')), true);
    assert.equal(existsSync(join(target, 'src/index.ts')), true);
    assert.match(readFileSync(join(target, 'eslint.config.mjs'), 'utf8'), /assertionStyle: 'never'/);
  });

  it('FR-06 | CLI 入口 create --dry-run 与 init 正常执行，缺少目录时报错', () => {
    const root = tempRoot();
    const target = join(root, 'cli-app');
    assert.equal(main(['create', target, '--name', 'cli-app', '--dry-run']), 0);
    assert.equal(existsSync(target), false);
    assert.equal(main(['create', target, '--name', 'cli-app']), 0);
    assert.equal(existsSync(join(target, 'docs/SPEC.md')), true);
    assert.equal(main(['init', '--dir', target, '--no-superpowers']), 0);
    const run = spawnSync(process.execPath, [join(process.cwd(), 'bin/scaffold.mjs'), 'create'], { encoding: 'utf8' });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /目标目录/);
  });
});
