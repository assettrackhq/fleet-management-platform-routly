import type { CSSProperties } from 'react';
import { Toaster as Sonner } from 'sonner';

/**
 * Sonner hardcodes `--border-radius: 8px` on its own container, which made a
 * toast the one panel on screen that disagreed with every other panel.
 *
 * Set here rather than in a stylesheet because sonner injects its own at
 * runtime, so it lands after any file and wins on source order at equal
 * specificity. An inline style is above all of it and sits next to the rest of
 * the toaster's configuration.
 *
 * The theme is a prop because the provider that knows it belongs to the app.
 */
const RADIUS = { '--border-radius': 'var(--radius)' } as CSSProperties;

export interface ToasterProps {
  theme: 'light' | 'dark';
}

export function Toaster({ theme }: ToasterProps) {
  return <Sonner position="top-right" theme={theme} richColors closeButton style={RADIUS} />;
}
