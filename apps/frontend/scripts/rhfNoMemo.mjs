// The React Compiler is kept out of every module that imports react-hook-form.
// Compiled, the modal that owns `useForm` and a field group reading `register`
// from context stop agreeing: the input shows the typed value, the form's stays
// empty, and Submit is rejected with nothing drawn (#479). Only a production
// build runs the compiler, so neither the dev server nor the unit tests see it.
// A directive per file was the first fix; this makes the rule the build's.

const RHF_IMPORT = /\bfrom\s*['"]react-hook-form['"]/;
const SOURCE_FILE = /\.[jt]sx?$/;
const ADDED = `'use no memo';\n`;

/** The source with `'use no memo'` in front when it needs one, else null. */
function withoutMemo(code, id) {
  const file = id.split('?')[0];
  if (!SOURCE_FILE.test(file) || file.includes('/node_modules/')) return null;
  if (
    !RHF_IMPORT.test(code) ||
    /^\s*(?:\/\/.*\n|\/\*[\s\S]*?\*\/\s*)*['"]use no memo['"]/.test(code)
  )
    return null;
  return `${ADDED}${code}`;
}

/**
 * Two plugins: one puts the directive in front of the compiler, the other takes
 * it out again behind it. Left in, Rolldown warns about a module-level
 * directive it cannot keep, once per form file, on every build.
 */
export function rhfNoMemo() {
  const marked = new Set();
  return [
    {
      name: 'routly:rhf-no-memo',
      enforce: 'pre',
      transform(code, id) {
        const out = withoutMemo(code, id);
        if (out === null) return null;
        marked.add(id);
        return { code: out, map: null };
      },
    },
    {
      name: 'routly:rhf-no-memo-strip',
      enforce: 'post',
      transform(code, id) {
        if (!marked.has(id)) return null;
        const stripped = code.replace(/^\s*(['"])use no memo\1;?\n?/, '');
        return stripped === code ? null : { code: stripped, map: null };
      },
    },
  ];
}
