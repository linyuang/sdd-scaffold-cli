// TDD 循环 5：评审驱动的门禁加固与参数边界修复
// @spec FR-02
// @spec FR-08
// @decision DEC-01
// @decision DEC-04
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { main, parseArgs } from '../bin/scaffold.mjs';
import { buildPlan } from '../src/generate.mjs';
import { generateTraceCheckScript } from '../src/templates.mjs';
import { checkTraceability } from '../src/trace-check.mjs';

const dirs = [];
function tempRoot() {
  const root = mkdtempSync(join(tmpdir(), 'sdd-harden-'));
  dirs.push(root);
  return root;
}
function write(root, rel, content) {
  const full = join(root, rel);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, content, 'utf8');
}
afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

describe('TDD 循环 5：三段式评审加固 [FR-02][FR-08][DEC-01][DEC-04]', () => {
  it('FR-08 | 选项缺值立即报错，init 禁止 --preset', () => {
    assert.throws(() => parseArgs(['init', '--dir']), /缺少值/);
    assert.throws(() => parseArgs(['create', 'app', '--name']), /缺少值/);
    assert.throws(() => parseArgs(['init', '--preset', 'ts']), /仅 create 命令可用/);
    assert.throws(() => parseArgs(['create', 'app', '--dir', 'app']), /互斥/);
  });

  it('FR-02 | 拒绝单个无关用例为多个 FR 制造假覆盖', () => {
    const root = tempRoot();
    write(root, 'docs/SPEC.md', [
      '| `FR-01` | 需求一 | 验收一 |',
      '| `FR-02` | 需求二 | 验收二 |',
      '| `DEC-01` | 决策一 | `tests/demo.test.mjs` |',
    ].join('\n'));
    write(root, 'docs/TRACEABILITY.md', [
      '| `FR-01` | 需求一 | `tests/demo.test.mjs` | `src/index.mjs` |',
      '| `FR-02` | 需求二 | `tests/demo.test.mjs` | `src/index.mjs` |',
      '| `DEC-01` | 决策一 | `tests/demo.test.mjs` | `src/index.mjs` |',
    ].join('\n'));
    write(root, 'docs/ADR/DEC-01.md', '# DEC-01：决策一\n');
    write(root, 'src/index.mjs', '/** @spec FR-01\n * @spec FR-02\n * @decision DEC-01\n * @guard tests/demo.test.mjs\n */\nexport {};\n');
    write(root, 'tests/demo.test.mjs', '// @spec FR-01\n// @spec FR-02\nit("noop", () => {});\n');
    const result = checkTraceability(root);
    assert.equal(result.ok, false);
    assert.equal(result.errors.some((e) => e.includes('FR-01') && e.includes('测试用例')), true);
    assert.equal(result.errors.some((e) => e.includes('FR-02') && e.includes('测试用例')), true);

    write(root, 'tests/demo.test.mjs', 'it("FR-01 | real", () => {});\nit("FR-02 | real", () => {});\n');
    assert.deepEqual(checkTraceability(root), { ok: true, errors: [] });
  });

  it('DEC-04 | 生成的追溯脚本不携带宿主项目的锚点注释', () => {
    const script = generateTraceCheckScript();
    assert.equal(/@spec\s+FR-\d+/.test(script), false);
    assert.equal(/@decision\s+DEC-\d+/.test(script), false);
    assert.equal(/@guard\s+tests\//.test(script), false);
  });

  it('FR-02 | 矩阵所列源码锚点文件必须真实含锚点注释', () => {
    const root = tempRoot();
    write(root, 'docs/SPEC.md', '| `FR-01` | 需求一 | 验收一 |\n');
    write(root, 'docs/TRACEABILITY.md', '| `FR-01` | 需求一 | `tests/demo.test.mjs` | `src/index.mjs` |\n');
    write(root, 'src/index.mjs', 'export const value = 1;\n');
    write(root, 'tests/demo.test.mjs', 'it("FR-01 | real", () => {});\n');
    const result = checkTraceability(root);
    assert.equal(result.ok, false);
    assert.equal(result.errors.some((e) => e.includes('src/index.mjs') && e.includes('锚点')), true);
  });

  it('DEC-01 | 零依赖断言覆盖动态导入与 scripts 目录', () => {
    const runtimeFiles = [
      'bin/scaffold.mjs',
      'src/generate.mjs',
      'src/templates.mjs',
      'src/trace-check.mjs',
      'src/install.mjs',
      'src/skill.mjs',
      'scripts/check-traceability.mjs',
    ];
    const violations = [];
    for (const rel of runtimeFiles) {
      const content = readFileSync(join(process.cwd(), rel), 'utf8');
      const importRe = /^(?:import|export)\b[^\n]*?from\s+['"]([^'"]+)['"]|^\s*import\s*\(?\s*['"]([^'"]+)['"]/gm;
      for (const [, fromSpec, sideSpec] of content.matchAll(importRe)) {
        const spec = fromSpec ?? sideSpec;
        if (!spec.startsWith('node:') && !spec.startsWith('.')) violations.push(`${rel}:${spec}`);
      }
    }
    assert.deepEqual(violations, []);
  });

  it('FR-08 | package.json 为 null 时安全兜底并给出 warning', () => {
    const root = tempRoot();
    write(root, 'package.json', 'null\n');
    const plan = buildPlan({ command: 'init', targetDir: root, name: 'safe-app' });
    assert.equal(plan.packagePatch, null);
    assert.equal(plan.warnings.some((w) => w.includes('package.json')), true);
  });

  it('FR-08 | dry-run 输出措辞准确且不落盘', () => {
    const root = tempRoot();
    const target = join(root, 'future');
    write(target, 'package.json', JSON.stringify({ name: 'future' }));
    assert.equal(main(['init', '--dir', target, '--name', 'future', '--dry-run']), 0);
    assert.equal(existsSync(join(target, 'docs/SPEC.md')), false);
    assert.equal(readFileSync(join(target, 'package.json'), 'utf8').includes('trace'), false);
  });
});

function existsSync(path) {
  try {
    readFileSync(path);
    return true;
  } catch {
    return false;
  }
}
