import { describe, expect, it } from 'vitest';
import { rhfNoMemo } from '../../scripts/rhfNoMemo.mjs';

const [pre, post] = rhfNoMemo() as unknown as Array<{
  transform: (code: string, id: string) => { code: string } | null;
}>;
const form = `import { useForm } from 'react-hook-form';\nexport const A = 1;\n`;

describe('rhfNoMemo', () => {
  it('opts a module that imports react-hook-form out of the compiler', () => {
    expect(pre.transform(form, '/src/A.tsx')?.code.startsWith(`'use no memo';\n`)).toBe(true);
  });

  it('leaves other modules, node_modules and marked files alone', () => {
    expect(pre.transform(`export const A = 1;\n`, '/src/A.tsx')).toBeNull();
    expect(pre.transform(form, '/node_modules/x/index.js')).toBeNull();
    expect(pre.transform(`// why\n'use no memo';\n${form}`, '/src/A.tsx')).toBeNull();
  });

  it('takes the directive out again once the compiler has run', () => {
    pre.transform(form, '/src/A.tsx');
    expect(post.transform(`'use no memo';\nconst a = 1;`, '/src/A.tsx')?.code).toBe('const a = 1;');
    expect(post.transform(`'use no memo';\n`, '/src/B.tsx')).toBeNull();
  });
});
