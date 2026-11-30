/** Keep backend runtime schema, example, and reference documentation complete. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configDir = path.join(repo, 'apps/backend/src/config');
const variables = new Set();
const visited = new Set();

// Follow local imports from the barrel. Inspect syntax only: no TS loader,
// build, dotenv loading, or application imports (which can open DB clients).
function collect(file) {
  if (visited.has(file)) return;
  visited.add(file);
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true
  );
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      const specifier = statement.moduleSpecifier.text;
      if (specifier.startsWith('./')) {
        collect(path.resolve(path.dirname(file), specifier.replace(/\.js$/, '.ts')));
      }
    }
  }
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      const declarationName = declaration.name.getText(source);
      if (declarationName === 'envSchema' || !/Schema$/.test(declarationName)) continue;
      if (!declaration.initializer || !ts.isObjectLiteralExpression(declaration.initializer)) {
        throw new Error(`Expected schema object in ${file}`);
      }
      for (const field of declaration.initializer.properties) {
        if (!ts.isPropertyAssignment(field)) throw new Error(`Unsupported schema field in ${file}`);
        const expression = field.initializer;
        const name = field.name.getText(source);
        if (
          !ts.isCallExpression(expression) ||
          !ts.isPropertyAccessExpression(expression.expression) ||
          expression.expression.name.text !== 'describe' ||
          expression.arguments.length !== 1 ||
          !ts.isStringLiteral(expression.arguments[0])
        ) {
          throw new Error(`${name} must have a literal .describe() contract`);
        }
        if (variables.has(name)) throw new Error(`Duplicate schema variable: ${name}`);
        variables.add(name);
      }
    }
  }
}
collect(path.join(configDir, 'env.ts'));
if (variables.size === 0) throw new Error('No backend environment schema variables found');

const example = readFileSync(path.join(repo, 'apps/backend/.env.example'), 'utf8');
const exampleNames = new Set(
  [...example.matchAll(/^\s*(?:#\s*)?([A-Za-z_][A-Za-z0-9_]*)\s*=/gm)].map((match) => match[1])
);
const docs = readFileSync(
  path.join(repo, 'apps/docs/docs/reference/environment-variables.md'),
  'utf8'
);
const docNames = new Set(
  [...docs.matchAll(/^\| `([A-Za-z_][A-Za-z0-9_]*)` \|/gm)].map((m) => m[1])
);
const problems = [];
for (const name of variables) {
  if (!exampleNames.has(name)) problems.push(`.env.example is missing ${name}`);
  if (!docNames.has(name)) problems.push(`Environment reference table is missing ${name}`);
}
for (const name of exampleNames) {
  if (!variables.has(name)) problems.push(`.env.example lists unknown runtime variable ${name}`);
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Backend environment example and docs complete (${variables.size} variables).`);
