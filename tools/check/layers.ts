// Holds the line between the Model and the renderer (ADR 0001). No GPU needed.
//   npx tsx tools/check/layers.ts        (exit 1 on a breach)
// - src/sim never imports src/render, not even a type.
// - src/render never writes a Model column: an assignment, ++/--, delete, or an array or typed
//   array mutator on anything whose property is declared under src/sim. The renderer reads the
//   Model and the previous-Tick copy it owns itself.
import ts from 'typescript';
import { readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const MUTATORS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'set', 'fill', 'copyWithin', 'sort', 'reverse']);

const inside = (file: string, dir: string) => file.startsWith(dir + sep);

function sourcesUnder(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
    .map((f) => join(dir, f));
}

/** Every breach under `root`, as `path:line: what`. */
export function layerBreaches(root: string): string[] {
  const sim = join(root, 'src', 'sim');
  const render = join(root, 'src', 'render');
  const options: ts.CompilerOptions = { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions: true, noEmit: true, skipLibCheck: true, types: [] };
  const program = ts.createProgram([...sourcesUnder(sim), ...sourcesUnder(render)], options);
  const checker = program.getTypeChecker();
  const breaches: string[] = [];

  const report = (node: ts.Node, what: string) => {
    const file = node.getSourceFile();
    const { line } = file.getLineAndCharacterOfPosition(node.getStart());
    breaches.push(`${relative(root, file.fileName)}:${line + 1}: ${what}`);
  };

  const importsOf = (file: ts.SourceFile) => {
    const found: ts.Expression[] = [];

    const visit = (node: ts.Node) => {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) found.push(node.moduleSpecifier);
      else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0]) found.push(node.arguments[0]);
      ts.forEachChild(node, visit);
    };

    visit(file);

    return found;
  };

  /** Whether writing through `target` writes a property that a file under src/sim declares. */
  const isModelColumn = (target: ts.Expression) => {
    let node: ts.Expression = target;

    for (;;) {
      if (ts.isPropertyAccessExpression(node)) {
        const declared = checker.getSymbolAtLocation(node.name)?.declarations ?? [];

        if (declared.some((d) => inside(resolve(d.getSourceFile().fileName), sim))) return true;
      }

      if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node) || ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node) || ts.isAsExpression(node)) node = node.expression;
      else return false;
    }
  };

  const writes = (file: ts.SourceFile) => {
    const visit = (node: ts.Node) => {
      let target: ts.Expression | undefined;

      if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) target = node.left;
      else if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) && (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)) target = node.operand;
      else if (ts.isDeleteExpression(node)) target = node.expression;
      else if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && MUTATORS.has(node.expression.name.text)) target = node.expression.expression;
      else if (ts.isCallExpression(node) && node.expression.getText() === 'Object.assign') target = node.arguments[0];

      if (target && isModelColumn(target)) report(node, 'render writes a Model column');
      ts.forEachChild(node, visit);
    };

    visit(file);
  };

  for (const file of program.getSourceFiles()) {
    const path = resolve(file.fileName);

    if (inside(path, sim))
      for (const specifier of importsOf(file)) {
        if (!ts.isStringLiteralLike(specifier)) continue;
        const target = ts.resolveModuleName(specifier.text, file.fileName, options, ts.sys).resolvedModule?.resolvedFileName;

        if (target && inside(resolve(target), render)) report(specifier, `sim imports render (${specifier.text})`);
      }

    if (inside(path, render)) writes(file);
  }

  return breaches;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const breaches = layerBreaches(resolve(fileURLToPath(new URL('../../', import.meta.url))));

  for (const b of breaches) console.error(b);

  if (breaches.length) process.exit(1);

  console.log('layers hold');
}
