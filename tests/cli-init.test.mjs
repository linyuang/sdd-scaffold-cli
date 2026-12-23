// TDD 循环 3：init 增量接入与 package.json 脚本注入
// @spec FR-03
// @spec FR-09
// @decision DEC-03
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { applyPlan, buildPlan } from '../src/generate.mjs';

const dirs = [];
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), 'sdd-init-'));
  dirs.push(root);
  return root;
}
afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function initOptions(targetDir, overrides = {}) {
  return {
    command: 'init',
    targetDir,
    name: 'legacy-app',
    description: '既有项目',
    preset: 'none',
    superpowers: true,
    dryRun: false,
    force: false,
    ...overrides,
  };
}

describe('TDD 循环 3 [FR-03][FR-09][DEC-03]', () => {
  it('FR-03 | init 只写缺失文件，不覆盖已有文档与源码', () => {
    const root = tempRoot();
    mkdirSync(join(root, 'src'), { recursive: true });
    writeFileSync(join(root, 'AGENTS.md'), '# 原有团队规则\n', 'utf8');
    writeFileSync(join(root, 'README.md'), '# 原有说明\n', 'utf8');
    writeFileSync(join(root, 'src/app.py'), 'print("keep")\n', 'utf8');

    const plan = buildPlan(initOptions(root));
    const result = applyPlan(plan);
    assert.equal(readFileSync(join(root, 'AGENTS.md'), 'utf8'), '# 原有团队规则\n');
    assert.equal(readFileSync(join(root, 'README.md'), 'utf8'), '# 原有说明\n');
    assert.equal(readFileSync(join(root, 'src/app.py'), 'utf8'), 'print("keep")\n');
    assert.equal(existsSync(join(root, 'docs/SPEC.md')), true);
    assert.equal(existsSync(join(root, 'scripts/check-traceability.mjs')), true);
    assert.equal(result.skipped.includes('AGENTS.md'), true);
    assert.equal(plan.warnings.some((w) => w.includes('AGENTS.md')), true);
  });

  it('DEC-03 | init 不改写已有 package.json 依赖与其他脚本', () => {
    const root = tempRoot();
    writeFileSync(join(root, 'package.json'), JSON.stringify({
      name: 'legacy-app',
      dependencies: { express: '^4.0.0' },
      scripts: { start: 'node server.js' },
    }, null, 2));
    applyPlan(buildPlan(initOptions(root)));
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    assert.deepEqual(pkg.dependencies, { express: '^4.0.0' });
    assert.equal(pkg.scripts.start, 'node server.js');
    assert.equal(pkg.scripts.trace, 'node scripts/check-traceability.mjs');
  });

  it('FR-09 | 已有 scripts.trace 时保持原样', () => {
    const root = tempRoot();
    writeFileSync(join(root, 'package.json'), JSON.stringify({
      name: 'legacy-app',
      scripts: { trace: 'pytest --trace' },
    }));
    const plan = buildPlan(initOptions(root));
    assert.equal(plan.packagePatch, null);
    assert.equal(readFileSync(join(root, 'package.json'), 'utf8').includes('pytest --trace'), true);
  });

  it('FR-09 | package.json 为非法 JSON 时给出 warning 且不崩溃', () => {
    const root = tempRoot();
    writeFileSync(join(root, 'package.json'), '{ broken json', 'utf8');
    const plan = buildPlan(initOptions(root));
    assert.equal(plan.packagePatch, null);
    assert.equal(plan.warnings.some((w) => w.includes('package.json')), true);
    assert.equal(readFileSync(join(root, 'package.json'), 'utf8'), '{ broken json');
  });
});
