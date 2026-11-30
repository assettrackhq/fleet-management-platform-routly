import type { PrismTheme } from 'prism-react-renderer';

/**
 * One syntax theme for both modes. Every colour is a token, so the light and
 * dark values come from `@routly/tokens` and swap with `data-theme` without a
 * second theme object. The hues are the categorical `--event-*` set, which the
 * tokens measure for contrast on a card in both modes.
 */
export const routlyPrismTheme: PrismTheme = {
  plain: { color: 'var(--foreground)', backgroundColor: 'var(--surface-sunken)' },
  styles: [
    {
      types: ['comment', 'prolog', 'doctype', 'cdata'],
      style: { color: 'var(--muted-foreground)', fontStyle: 'italic' },
    },
    { types: ['punctuation', 'operator'], style: { color: 'var(--muted-foreground)' } },
    {
      types: ['keyword', 'atrule', 'selector', 'important', 'tag'],
      style: { color: 'var(--event-purple)' },
    },
    { types: ['string', 'char', 'attr-value', 'inserted'], style: { color: 'var(--event-green)' } },
    {
      types: ['number', 'boolean', 'constant', 'symbol', 'unit'],
      style: { color: 'var(--event-orange)' },
    },
    {
      types: ['function', 'class-name', 'builtin', 'maybe-class-name'],
      style: { color: 'var(--event-blue)' },
    },
    {
      types: ['property', 'attr-name', 'variable', 'parameter'],
      style: { color: 'var(--event-teal)' },
    },
    { types: ['regex', 'url', 'entity'], style: { color: 'var(--event-cyan)' } },
    { types: ['deleted'], style: { color: 'var(--error)' } },
    { types: ['bold'], style: { fontWeight: '600' } },
    { types: ['italic'], style: { fontStyle: 'italic' } },
  ],
};
