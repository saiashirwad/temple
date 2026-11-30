// Evaluate marked module constants with the same TS sources the authoring tools use.
// Replace only their initializers, so the browser keeps the ordinary typed exports.
import { Worker } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import type { Plugin } from 'vite';

interface Values { values: Record<string, string>; files: string[] }

export function worldValues(): Plugin {
  const dependencies = new Map<string, string[]>();

  return {
    name: 'temple-world-values',
    enforce: 'pre',
    async transform(code, id) {
      if (!id.endsWith('.ts') || !code.includes('@bakeWorldValue')) return;
      const source = ts.createSourceFile(id, code, ts.ScriptTarget.Latest, true);

      const edits = source.statements.flatMap(statement => {
        if (!ts.isVariableStatement(statement) || !ts.getJSDocTags(statement).some(t => t.tagName.text === 'bakeWorldValue')) return [];
        const decl = statement.declarationList.declarations[0];

        if (statement.declarationList.declarations.length !== 1 || !decl?.initializer || !ts.isIdentifier(decl.name)) throw Error('Expected one initialized World value in ' + id);

        return [{ name: decl.name.text, start: decl.initializer.getStart(source), end: decl.initializer.end }];
      });

      if (!edits.length) return;

      const result = await new Promise<Values>((resolve, reject) => {
        const worker = new Worker(new URL('./world-values-worker.mjs', import.meta.url), { workerData: { url: pathToFileURL(id).href, names: edits.map(e => e.name) } });
        worker.once('message', resolve);
        worker.once('error', reject);
        worker.once('exit', n => reject(Error('World value worker exited with code ' + n)));
      });

      dependencies.set(id, result.files);

      for (const path of result.files) this.addWatchFile(path);

      for (const { name, start, end } of edits.reverse()) code = code.slice(0, start) + result.values[name] + code.slice(end);

      return { code, map: null };
    },
    handleHotUpdate({ file, modules, server }) {
      const affected = new Set(modules);

      for (const [id, inputs] of dependencies) {
        const module = server.moduleGraph.getModuleById(id);

        if (module && inputs.includes(file)) affected.add(module);
      }

      return [...affected];
    },
  };
}
