// TDD 循环 2：通用多语言追溯校验与防绕过
// @spec FR-02
// @decision DEC-04
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { checkTraceability } from '../src/trace-check.mjs';

const dirs = [];
function write(root, relative, content) {
  const full = join(root, relative);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, content, 'utf8');
}
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'sdd-trace-'));
  dirs.push(root);
  write(root, 'docs/SPEC.md', [
    '| `FR-01` | 需求一 | 验收一 |',
    '| `DEC-01` | 决策一 | `tests/sample.test.ts` |',
  ].join('\n'));
  write(root, 'docs/TRACEABILITY.md', [
    '| `FR-01` | 需求一 | `tests/sample.test.ts` | `src/index.ts` |',
    '| `DEC-01` | 决策一 | `tests/sample.test.ts` | `src/index.ts` |',
  ].join('\n'));
  write(root, 'docs/ADR/DEC-01.md', '# DEC-01：决策一\n');
  write(root, 'src/index.ts', [
    '/**',
    ' * @spec FR-01',
    ' * @decision DEC-01',
    ' * @guard tests/sample.test.ts',
    ' */',
    'export const value = 1;',
  ].join('\n'));
  write(root, 'tests/sample.test.ts', '// @spec FR-01\nit("FR-01 | demo", () => {});\nexport {};\n');
  return root;
}
afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

describe('TDD 循环 2 [FR-02][DEC-04]', () => {
  it('FR-02 | 合法夹具通过全部追溯规则', () => {
    assert.deepEqual(checkTraceability(fixture()), { ok: true, errors: [] });
  });

  it('FR-02 | 拒绝测试注释中引用未定义 @decision 编号', () => {
    const root = fixture();
    write(root, 'tests/sample.test.ts', '// @spec FR-01\n// @decision DEC-99\nit("FR-01 | demo", () => {});\n');
    const result = checkTraceability(root);
    assert.equal(result.ok, false);
    assert.equal(result.errors.some((e) => e.includes('DEC-99')), true);
  });

  it('FR-02 | 忽略测试字符串中的伪 @decision 锚点', () => {
    const root = fixture();
    write(root, 'tests/sample.test.ts', '// @spec FR-01\nit("FR-01 | demo", () => {});\nconst s = "// @decision DEC-99";\n');
    assert.deepEqual(checkTraceability(root), { ok: true, errors: [] });
  });

  it('DEC-04 | Python 项目使用 # 注释锚点与 def test_ 用例可通过', () => {
    const root = fixture();
    write(root, 'sdd.config.json', JSON.stringify({ sourceExtensions: ['.py'], testFilePattern: '_test\\.py$' }));
    write(root, 'docs/SPEC.md', '| `FR-01` | 需求一 | 验收一 |\n| `DEC-01` | 决策一 | `tests/sample_test.py` |\n');
    write(root, 'docs/TRACEABILITY.md', '| `FR-01` | 需求一 | `tests/sample_test.py` | `src/index.py` |\n| `DEC-01` | 决策一 | `tests/sample_test.py` | `src/index.py` |\n');
    write(root, 'docs/ADR/DEC-01.md', '# DEC-01：决策一\n守护测试：`tests/sample_test.py`\n');
    write(root, 'src/index.py', '# @spec FR-01\n# @decision DEC-01\n# @guard tests/sample_test.py\nVALUE = 1\n');
    write(root, 'tests/sample_test.py', '# @spec FR-01\ndef test_fr_01():\n    assert True\n');
    rmSync(join(root, 'src/index.ts'));
    rmSync(join(root, 'tests/sample.test.ts'));
    const result = checkTraceability(root);
    assert.deepEqual(result, { ok: true, errors: [] });
  });

  it('DEC-04 | 自定义 sdd.config.json 可切换源码与测试目录', () => {
    const root = fixture();
    write(root, 'sdd.config.json', JSON.stringify({ srcDir: 'app', testDir: 'spec' }));
    write(root, 'docs/SPEC.md', '| `FR-01` | 需求一 | 验收一 |\n| `DEC-01` | 决策一 | `spec/main.spec.ts` |\n');
    write(root, 'docs/TRACEABILITY.md', '| `FR-01` | 需求一 | `spec/main.spec.ts` | `app/main.ts` |\n| `DEC-01` | 决策一 | `spec/main.spec.ts` | `app/main.ts` |\n');
    write(root, 'docs/ADR/DEC-01.md', '# DEC-01：决策一\n守护测试：`spec/main.spec.ts`\n');
    write(root, 'app/main.ts', '/** @spec FR-01\n * @decision DEC-01\n * @guard spec/main.spec.ts\n */\nexport {};\n');
    write(root, 'spec/main.spec.ts', '// @spec FR-01\nit("FR-01 | custom dirs", () => {});\n');
    const result = checkTraceability(root);
    assert.equal(result.ok, true, result.errors.join('; '));
  });

  it('FR-02 | 拒绝未定义编号、缺锚点、缺测试、缺矩阵行、缺 ADR、重复定义', () => {
    const r1 = fixture();
    write(r1, 'src/index.ts', '/** @spec FR-99 */\nexport {};\n');
    assert.equal(checkTraceability(r1).ok, false);

    const r2 = fixture();
    write(r2, 'docs/SPEC.md', '| `FR-01` | 需求一 | 验收一 |\n| `FR-02` | 需求二 | 验收二 |\n| `DEC-01` | 决策一 | `tests/sample.test.ts` |\n');
    assert.equal(checkTraceability(r2).ok, false);

    const r3 = fixture();
    write(r3, 'tests/sample.test.ts', 'it("demo", () => {});\n');
    assert.equal(checkTraceability(r3).ok, false);

    const r4 = fixture();
    write(r4, 'docs/TRACEABILITY.md', '| `DEC-01` | 决策一 | `tests/sample.test.ts` | `src/index.ts` |\n');
    assert.equal(checkTraceability(r4).ok, false);

    const r5 = fixture();
    rmSync(join(r5, 'docs/ADR/DEC-01.md'));
    assert.equal(checkTraceability(r5).ok, false);

    const r6 = fixture();
    write(r6, 'docs/SPEC.md', '| `FR-01` | 一 | 一 |\n| `FR-01` | 重复 | 一 |\n| `DEC-01` | 决策一 | `tests/sample.test.ts` |\n');
    assert.equal(checkTraceability(r6).ok, false);
  });

  it('FR-02 | 拒绝伪锚点、无用例假覆盖、幽灵测试与路径穿越', () => {
    const r1 = fixture();
    write(r1, 'src/index.ts', '/** @spec FR-01\n * @decision DEC-01\n * @guard tests/sample.test.ts\n */\nconst s = "/** @spec FR-99 */";\nexport const value = s;\n');
    assert.deepEqual(checkTraceability(r1), { ok: true, errors: [] });

    const r2 = fixture();
    write(r2, 'tests/sample.test.ts', '// @spec FR-01\nexport {};\n');
    assert.equal(checkTraceability(r2).ok, false);

    const r3 = fixture();
    write(r3, 'docs/TRACEABILITY.md', '| `FR-01` | 一 | `tests/ghost.test.ts` | `src/index.ts` |\n| `DEC-01` | 决策一 | `tests/sample.test.ts` | `src/index.ts` |\n');
    assert.equal(checkTraceability(r3).ok, false);

    const r4 = fixture();
    write(r4, 'src/index.ts', '/**\n * @spec FR-01\n * @decision DEC-01\n * @guard tests/../src/index.ts\n */\nexport {};\n');
    assert.equal(checkTraceability(r4).ok, false);
  });

  it('FR-02 | 生成的独立追溯脚本可在空骨架项目上直接运行', async () => {
    const { buildPlan, applyPlan } = await import('../src/generate.mjs');
    const target = join(fixture(), 'generated');
    applyPlan(buildPlan({ command: 'create', targetDir: target, name: 'fresh-app' }));
    const run = spawnSync(process.execPath, [join(target, 'scripts/check-traceability.mjs'), target], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /追溯校验通过/);
  });
});
