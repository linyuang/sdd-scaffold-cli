// TDD 循环 1：create 文档骨架与参数校验
// @spec FR-01
// @spec FR-07
// @decision DEC-01
// @decision DEC-02
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { buildPlan, applyPlan } from '../src/generate.mjs';
import { generateAgentsMd } from '../src/templates.mjs';

const dirs = [];
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), 'sdd-cli-'));
  dirs.push(root);
  return root;
}

afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function defaultOptions(targetDir, overrides = {}) {
  return {
    command: 'create',
    targetDir,
    name: 'demo-project',
    description: '演示项目',
    preset: 'none',
    superpowers: true,
    dryRun: false,
    force: false,
    ...overrides,
  };
}

describe('TDD 循环 1 [FR-01][FR-07][DEC-01][DEC-02]', () => {
  it('FR-01 | create 生成完整技术栈无关的 SDD 骨架且不预置业务条目', () => {
    const root = tempRoot();
    const target = join(root, 'app');
    const plan = buildPlan(defaultOptions(target));
    applyPlan(plan);

    const required = [
      'AGENTS.md',
      'README.md',
      'docs/SPEC.md',
      'docs/ADR/README.md',
      'docs/TRACEABILITY.md',
      'docs/DESIGN.md',
      'docs/PLAN.md',
      'sdd.config.json',
      'scripts/check-traceability.mjs',
      '.workbuddy/skills/superpowers/SKILL.md',
    ];
    for (const rel of required) {
      assert.equal(existsSync(join(target, rel)), true, `缺少 ${rel}`);
    }
    assert.equal(existsSync(join(target, 'package.json')), false, '默认不应绑定 npm/TS 工程');
    assert.equal(existsSync(join(target, 'tsconfig.json')), false, '默认不应绑定 TS 工程');

    const spec = readFileSync(join(target, 'docs/SPEC.md'), 'utf8');
    assert.match(spec, /FR-xx/);
    assert.equal(/^\|\s*`FR-\d+`\s*\|/m.test(spec), false, 'SPEC 不应预置业务 FR 条目');
    assert.equal(/^\|\s*`DEC-\d+`\s*\|/m.test(spec), false, 'SPEC 不应预置业务 DEC 条目');
    const config = JSON.parse(readFileSync(join(target, 'sdd.config.json'), 'utf8'));
    assert.equal(Array.isArray(config.sourceExtensions), true);
  });

  it('FR-01 | 生成的 AGENTS.md 包含全部稳定规则章节', () => {
    const root = tempRoot();
    const target = join(root, 'app');
    applyPlan(buildPlan(defaultOptions(target)));
    const agents = readFileSync(join(target, 'AGENTS.md'), 'utf8');
    for (const section of [
      'TDD 铁律',
      '类型安全规则',
      '代码注释规则',
      '规则沉淀机制',
      'Git 提交备注规范',
      'SDD 变更门禁',
      '头脑风暴默认策略',
      '三段式评审',
      '@spec FR-xx',
    ]) {
      assert.equal(agents.includes(section), true, `AGENTS.md 缺少 ${section}`);
    }
  });

  it('FR-07 | 接受合法项目名并注入文档，拒绝非法项目名', () => {
    const root = tempRoot();
    const scoped = join(root, 'scoped');
    applyPlan(buildPlan(defaultOptions(scoped, { name: '@acme/my-lib', description: '范围包' })));
    assert.match(readFileSync(join(scoped, 'README.md'), 'utf8'), /@acme\/my-lib/);
    assert.match(readFileSync(join(scoped, 'docs/DESIGN.md'), 'utf8'), /范围包/);

    for (const bad of ['', 'Upper-Case', 'bad name', 'a/b', '-leading', '../escape']) {
      assert.throws(() => buildPlan(defaultOptions(join(root, 'bad'), { name: bad })), /项目名/);
    }
  });

  it('DEC-01 | CLI 自身运行时零第三方依赖', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
    assert.equal(pkg.dependencies, undefined);
    for (const rel of ['bin/scaffold.mjs', 'src/generate.mjs', 'src/templates.mjs', 'src/trace-check.mjs', 'src/install.mjs', 'src/skill.mjs']) {
      const content = readFileSync(join(process.cwd(), rel), 'utf8');
      for (const [, specifier] of content.matchAll(/^import\b[^\n]*?from\s+['"]([^'"]+)['"]/gm)) {
        assert.equal(specifier.startsWith('node:') || specifier.startsWith('.'), true, `${rel} 引入了第三方依赖 ${specifier}`);
      }
    }
  });

  it('DEC-02 | 生成内容与模板单一事实源一致', () => {
    const root = tempRoot();
    const target = join(root, 'app');
    applyPlan(buildPlan(defaultOptions(target)));
    assert.equal(readFileSync(join(target, 'AGENTS.md'), 'utf8'), generateAgentsMd('demo-project'));
  });
});
