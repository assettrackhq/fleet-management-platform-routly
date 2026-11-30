import type { Plugin } from '@docusaurus/types';

/**
 * `@routly/tokens` selects dark mode with a `.dark` class on <html>; Docusaurus
 * sets `data-theme="dark"` instead, and does it in a script before first paint.
 * Rewriting the selector at build time keeps the token values in one place and
 * gives the docs a dark mode with no flash and no JS to keep the two in step.
 *
 * Scoped to the tokens package by file path, so no other stylesheet is touched.
 * `themes.css` (the brand palettes) is deliberately not imported: its bare
 * `[data-theme]` rule would match Docusaurus's own attribute and blank the accent.
 */
const TOKENS_FILE = /[\\/](?:packages|@routly)[\\/]tokens[\\/]/;
// `.dark` as a whole class: not `.dark-x`, not `.darker`. Standing alone it
// becomes the <html> selector; compounded onto something (`:root.dark`) it
// becomes the attribute, since a second element name would match nothing.
const DARK_ALONE = /(^|[\s,>+~(])\.dark(?![\w-])/g;
const DARK_COMPOUND = /\.dark(?![\w-])/g;

const darkBridge = {
  postcssPlugin: 'routly-tokens-dark-bridge',
  Rule(rule: { selector: string; source?: { input: { file?: string } } }) {
    if (!TOKENS_FILE.test(rule.source?.input.file ?? '')) return;
    if (!rule.selector.includes('.dark')) return;
    rule.selector = rule.selector
      .replace(DARK_ALONE, "$1html[data-theme='dark']")
      .replace(DARK_COMPOUND, "[data-theme='dark']");
  },
};

export function tokensDarkBridge(): Plugin {
  return {
    name: 'routly-tokens-dark-bridge',
    configurePostCss(postcssOptions) {
      postcssOptions.plugins.push(darkBridge);
      return postcssOptions;
    },
  };
}
