import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve('apps/web/src');
const modules = path.join(root, 'modules');
const errors = [];
const sources = [];
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.[cm]?tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) sources.push(full);
  }
}
walk(root);
const packagesRoot = path.resolve('packages');
for (const entry of fs.readdirSync(packagesRoot, { withFileTypes: true })) {
  const sharedSource = path.join(packagesRoot, entry.name, 'src');
  if (entry.isDirectory() && fs.existsSync(sharedSource)) walk(sharedSource);
}
const graph = new Map();
function inspectImport(from, specifier) {
  const relative = path.relative(modules, from).split(path.sep);
  const isModule = !relative[0].startsWith('..') && relative.length >= 2;
  const [domain, layer] = relative;
  const sourceLayer = isModule ? layer : null;
  const isShared = from.startsWith(packagesRoot + path.sep);
  if (isShared && specifier.startsWith('@/'))
    errors.push(`${from}: shared packages must not import app aliases`);
  let resolved = null;
  if (specifier.startsWith('@/')) resolved = path.join(root, specifier.slice(2));
  else if (specifier.startsWith('.')) resolved = path.resolve(path.dirname(from), specifier);
  const target =
    resolved &&
    [
      resolved,
      resolved + '.ts',
      resolved + '.tsx',
      path.join(resolved, 'index.ts'),
      path.join(resolved, 'index.tsx'),
    ].find((candidate) => sources.includes(candidate));
  if (target) {
    graph.get(from).push(target);
    if (isShared && target.startsWith(root + path.sep))
      errors.push(`${from}: shared packages cannot import application code`);
  }
  const forbiddenFramework =
    /^(react($|\/)|next($|\/)|@neumae\/ui($|\/)|@neumae\/api-client($|\/)|server-only$)/.test(
      specifier,
    );
  if (['domain', 'application'].includes(sourceLayer) && forbiddenFramework)
    errors.push(`${from}: ${sourceLayer} cannot import ${specifier}`);
  if (!target) return;
  const targetRelative = path.relative(modules, target).split(path.sep);
  const targetIsModule = !targetRelative[0].startsWith('..');
  if (targetIsModule) {
    if (
      (!isModule || domain !== targetRelative[0]) &&
      !['index.ts', 'client.ts'].includes(targetRelative.slice(1).join('/'))
    )
      errors.push(`${from}: import public module entry point instead of ${specifier}`);
    if (isModule && domain === targetRelative[0]) {
      const targetLayer = targetRelative[1];
      const rules = {
        domain: ['domain'],
        application: ['domain', 'application'],
        infrastructure: ['domain', 'application', 'infrastructure'],
        features: ['domain', 'application', 'features'],
        composition: ['domain', 'application', 'infrastructure', 'features', 'composition'],
      };
      if (rules[sourceLayer] && !rules[sourceLayer].includes(targetLayer))
        errors.push(`${from}: ${sourceLayer} may not import ${targetLayer}`);
    }
  }
}
for (const source of sources) {
  graph.set(source, []);
  const tree = ts.createSourceFile(
    source,
    fs.readFileSync(source, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    )
      inspectImport(source, node.moduleSpecifier.text);
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require')) &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    )
      inspectImport(source, node.arguments[0].text);
    ts.forEachChild(node, visit);
  }
  visit(tree);
}
const visiting = new Set(),
  visited = new Set();
function trace(source) {
  if (visiting.has(source)) {
    errors.push(`Dependency cycle: ${source}`);
    return;
  }
  if (visited.has(source)) return;
  visiting.add(source);
  for (const target of graph.get(source) || []) trace(target);
  visiting.delete(source);
  visited.add(source);
}
for (const source of sources) trace(source);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else console.log(`Architecture check passed (${sources.length} TypeScript files).`);
