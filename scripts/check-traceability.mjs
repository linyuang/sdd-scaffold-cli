/**
 * 通用 SDD 追溯自动校验核心（DEC-04）：技术栈无关、配置驱动、多语言注释锚点。
 * 校验 FR / DEC 规格、ADR 一一对应、源码锚点、测试覆盖与双向矩阵一致；
 * 保留防绕过设计：只识别注释行锚点、拒绝无 it 假覆盖、拒绝幽灵测试与路径穿越。
 *
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** 缺省配置；项目可通过 sdd.config.json 覆盖目录与扩展名 */
export const DEFAULT_CONFIG = {
  srcDir: 'src',
  testDir: 'tests',
  sourceExtensions: [
    '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
    '.py', '.go', '.java', '.rs', '.kt', '.cs', '.rb', '.php', '.c', '.cpp', '.h', '.swift',
  ],
  testFilePattern: '(\\.test\\.|\\.spec\\.|_test\\.|test_)',
};

const DEF_RE = /^\|\s*`((?:FR|DEC|OUT)-\d+)`\s*\|/gm;
const MATRIX_RE = /^\|\s*`((?:FR|DEC)-\d+)`\s*\|([^\n]*)$/gm;
const SPEC_DEC_GUARD_RE = /^\|\s*`(DEC-\d+)`\s*\|([^\n]*)$/gm;
const ANCHOR_SPEC_RE = /@spec\s+(FR-\d+)/g;
const ANCHOR_DEC_RE = /@decision\s+(DEC-\d+)/g;
const TEST_CASE_RE = /\b(?:it|test)\s*\(\s*['"`](FR-\d+)/g;
const PY_BOUND_RE = /#\s*@spec\s+(FR-\d+)\s*\r?\n\s*def\s+test_/g;
const IT_CALL_RE = /\b(?:it|test)\s*\(|\bdef\s+test_|\bfunc\s+Test|#\[test\]/g;
const MATRIX_CODE_REF_RE = /((?:src|bin)\/[\w./-]+\.(?:mjs|js|ts|tsx|py|go|java|rs))/g;
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'coverage', '.workbuddy']);

/** 根据配置的 testDir 构造测试路径引用正则，支持自定义测试目录 */
function testRefRegexes(testDir) {
  const escaped = testDir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pathPart = `${escaped}\\/[\\w./-]+\\.[A-Za-z0-9]+`;
  return {
    guard: new RegExp(`@guard\\s+(${pathPart})`, 'g'),
    md: new RegExp(`(${pathPart})`, 'g'),
  };
}

function loadConfig(root) {
  const path = join(root, 'sdd.config.json');
  if (!existsSync(path)) return { ...DEFAULT_CONFIG };
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    return { ...DEFAULT_CONFIG, ...parsed };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function walk(root, predicate, results = []) {
  if (!existsSync(root)) return results;
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(join(root, entry.name), predicate, results);
    } else if (predicate(entry.name)) {
      results.push(join(root, entry.name));
    }
  }
  return results;
}

function read(root, path) {
  return readFileSync(join(root, path), 'utf8');
}

function collect(content, regex) {
  return [...content.matchAll(regex)].map((match) => match[1]);
}

function unique(items) {
  return [...new Set(items)];
}

/** 兼容 //、*、/*、# 四种注释前缀（覆盖 JS/TS/Python/Ruby/Shell 等） */
function isCommentLine(line) {
  const trimmed = line.trim();
  return trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*') || trimmed.startsWith('#');
}

/** 仅从注释行提取锚点，避免代码字符串中的伪锚点被误认或绕过 */
function collectCommentAnchors(content, regex) {
  const found = [];
  for (const line of content.split(/\r?\n/)) {
    if (isCommentLine(line)) found.push(...collect(line, regex));
  }
  return found;
}

function isSafeTestRef(ref) {
  return !ref.includes('..') && !ref.includes('\\') && !ref.includes(':') && !ref.startsWith('/');
}

/** 校验给定项目根目录的 SDD 追溯链，返回全部违规信息 */
export function checkTraceability(rootDir, overrideConfig) {
  const root = resolve(rootDir);
  const config = { ...loadConfig(root), ...overrideConfig };
  const testFileRe = new RegExp(config.testFilePattern);
  const { guard: guardRe, md: mdTestRefRe } = testRefRegexes(config.testDir);
  const errors = [];
  const specPath = 'docs/SPEC.md';
  const matrixPath = 'docs/TRACEABILITY.md';

  if (!existsSync(join(root, specPath))) {
    return { ok: false, errors: [`缺少 ${specPath}（SDD 唯一事实源）`] };
  }

  const spec = read(root, specPath);
  const defined = new Set();
  for (const id of collect(spec, DEF_RE)) {
    if (defined.has(id)) errors.push(`${specPath} 重复定义编号 ${id}`);
    defined.add(id);
  }
  const frIds = [...defined].filter((id) => id.startsWith('FR-'));
  const decIds = [...defined].filter((id) => id.startsWith('DEC-'));

  // 1. ADR 文件与 DEC 定义一一对应，并收集 ADR 引用的守护测试
  const adrDir = join(root, 'docs/ADR');
  const adrFiles = existsSync(adrDir)
    ? readdirSync(adrDir).filter((name) => /^DEC-\d+\.md$/.test(name))
    : [];
  for (const dec of decIds) {
    if (!adrFiles.includes(`${dec}.md`)) errors.push(`${dec} 缺少 docs/ADR/${dec}.md`);
  }
  for (const file of adrFiles) {
    const id = file.replace(/\.md$/, '');
    if (!defined.has(id)) errors.push(`docs/ADR/${file} 对应编号 ${id} 未在 ${specPath} 定义`);
  }
  const adrTestRefs = new Set();
  for (const file of adrFiles) {
    const content = read(root, `docs/ADR/${file}`);
    for (const ref of collect(content, mdTestRefRe)) adrTestRefs.add(ref);
  }

  // 2. 源码锚点合法性与 @guard 文件存在性
  const srcSpecIds = new Set();
  const srcDecIds = new Set();
  const srcGuardRefs = new Set();
  const srcFiles = walk(join(root, config.srcDir), (name) =>
    config.sourceExtensions.some((ext) => name.endsWith(ext)));
  for (const file of srcFiles) {
    const rel = relative(root, file).replace(/\\/g, '/');
    const content = readFileSync(file, 'utf8');
    for (const id of collectCommentAnchors(content, ANCHOR_SPEC_RE)) {
      if (!defined.has(id)) errors.push(`${rel} 引用未定义编号 ${id}`);
      else srcSpecIds.add(id);
    }
    for (const id of collectCommentAnchors(content, ANCHOR_DEC_RE)) {
      if (!defined.has(id)) errors.push(`${rel} 引用未定义编号 ${id}`);
      else srcDecIds.add(id);
    }
    for (const guard of collectCommentAnchors(content, guardRe)) {
      if (!isSafeTestRef(guard)) errors.push(`${rel} 的 @guard 路径非法：${guard}`);
      else if (!existsSync(join(root, guard))) errors.push(`${rel} 的 @guard 指向不存在的测试文件 ${guard}`);
      srcGuardRefs.add(guard);
    }
  }
  for (const id of frIds) {
    if (!srcSpecIds.has(id)) errors.push(`${id} 缺少源码 @spec 锚点`);
  }
  for (const id of decIds) {
    if (!srcDecIds.has(id)) errors.push(`${id} 缺少源码 @decision 锚点`);
  }

  // 3. SPEC 决策索引中声明的守护测试必须可在源码锚点或 ADR 中追溯
  for (const match of spec.matchAll(SPEC_DEC_GUARD_RE)) {
    const dec = match[1];
    if (!defined.has(dec)) continue;
    for (const ref of unique(collect(match[2], mdTestRefRe))) {
      if (!srcGuardRefs.has(ref) && !adrTestRefs.has(ref)) {
        errors.push(`${dec} 在 ${specPath} 声明的守护测试 ${ref} 未在源码 @guard 或 docs/ADR 中体现`);
      }
    }
  }

  // 4. 测试覆盖与测试中的编号合法性：每个 FR 必须有绑定其编号的真实测试用例，
  //    防止「单个无关 it() 为文件中全部 @spec 制造假覆盖」
  const boundTestFrIds = new Set();
  const testFiles = walk(join(root, config.testDir), (name) => testFileRe.test(name));
  for (const file of testFiles) {
    const rel = relative(root, file).replace(/\\/g, '/');
    const content = readFileSync(file, 'utf8');
    const hasCases = [...content.matchAll(IT_CALL_RE)].length > 0;
    // 测试注释中的 @decision 同样必须是已定义编号，防止悬空决策引用
    for (const id of collectCommentAnchors(content, ANCHOR_DEC_RE)) {
      if (!defined.has(id)) errors.push(`${rel} 引用未定义编号 ${id}`);
    }
    const boundInFile = new Set([
      ...collect(content, TEST_CASE_RE),
      ...collect(content, PY_BOUND_RE),
    ]);
    const declaredIds = unique([
      ...collectCommentAnchors(content, ANCHOR_SPEC_RE),
      ...boundInFile,
    ]);
    for (const id of declaredIds) {
      if (!defined.has(id)) {
        errors.push(`${rel} 引用未定义编号 ${id}`);
      } else if (!hasCases || !boundInFile.has(id)) {
        errors.push(`${rel} 标注了 ${id} 但没有绑定该编号的测试用例（禁止假覆盖）`);
      }
    }
    for (const id of boundInFile) {
      if (!defined.has(id)) errors.push(`${rel} 引用未定义编号 ${id}`);
      else boundTestFrIds.add(id);
    }
  }
  for (const id of frIds) {
    if (!boundTestFrIds.has(id)) errors.push(`${id} 缺少绑定该编号的测试用例`);
  }

  // 5. 双向追溯矩阵完整性及矩阵内测试文件存在性
  if (!existsSync(join(root, matrixPath))) {
    errors.push(`缺少 ${matrixPath}（双向追溯矩阵）`);
  } else {
    const matrixContent = read(root, matrixPath);
    const matrixIds = new Set();
    for (const match of matrixContent.matchAll(MATRIX_RE)) {
      const id = match[1];
      const line = match[2];
      if (!defined.has(id)) errors.push(`${matrixPath} 引用未定义编号 ${id}`);
      if (matrixIds.has(id)) errors.push(`${matrixPath} 重复列出编号 ${id}`);
      matrixIds.add(id);
      const refs = unique(collect(line, mdTestRefRe));
      if (refs.length === 0) errors.push(`${matrixPath} 中 ${id} 缺少测试文件引用`);
      for (const ref of refs) {
        if (!isSafeTestRef(ref)) errors.push(`${matrixPath} 中 ${id} 的测试路径非法：${ref}`);
        else if (!existsSync(join(root, ref))) errors.push(`${matrixPath} 中 ${id} 引用不存在的测试文件 ${ref}`);
      }
      // 矩阵所列源码锚点文件必须真实存在且含注释锚点，防止空列名不副实
      for (const codeFile of unique(collect(line, MATRIX_CODE_REF_RE))) {
        if (!existsSync(join(root, codeFile))) {
          errors.push(`${matrixPath} 中 ${id} 引用不存在的源码文件 ${codeFile}`);
        } else {
          const commentLines = readFileSync(join(root, codeFile), 'utf8')
            .split(/\r?\n/)
            .filter(isCommentLine)
            .join('\n');
          if (!/@(?:spec|decision)\s+(?:FR|DEC)-\d+/.test(commentLines)) {
            errors.push(`${matrixPath} 中 ${id} 所列源码锚点文件 ${codeFile} 缺少 @spec / @decision 锚点`);
          }
        }
      }
    }
    for (const id of [...frIds, ...decIds]) {
      if (!matrixIds.has(id)) errors.push(`${id} 缺少 ${matrixPath} 追溯行`);
    }
  }

  return { ok: errors.length === 0, errors };
}

// 供生成的独立脚本复用路径工具，避免脚本内重复导入
export { dirname, fileURLToPath, resolve };

// CLI 入口：默认校验当前项目根目录，可传入目标目录参数
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = process.argv[2] ? resolve(process.argv[2]) : resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const result = checkTraceability(target);
  if (result.ok) {
    console.log('SDD 追溯校验通过：FR / DEC / ADR / 源码锚点 / 测试 / 矩阵一致');
  } else {
    console.error(`SDD 追溯校验失败（${result.errors.length} 项）：`);
    for (const error of result.errors) console.error(`  - ${error}`);
    process.exit(1);
  }
}
