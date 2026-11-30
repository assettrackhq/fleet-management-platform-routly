import type { UserRole } from '@routly/shared';
import type { LucideIcon } from 'lucide-react';

export interface NavEntry {
  to: string;
  /** i18n key under `nav.` */
  labelKey: string;
  /** i18n key under `navHints.` — one line explaining the section in plain words. */
  hintKey?: string;
  icon: LucideIcon;
  /** Extra paths that should light this entry up as active. */
  alsoActiveOn?: string[];
  /** The module this belongs to; hidden when the fleet has switched it off. */
  module?: string;
  /**
   * Hide the entry from anyone below this role.
   *
   * Courtesy, not security — the server refuses these routes on its own. But
   * without it a plain user sees Access and Integrations, clicks them, and
   * learns the rule by collecting a 403.
   */
  minRole?: UserRole;
  /** One of the four destinations the phone's bottom bar carries. */
  isInBar?: boolean;
}

/**
 * The same model, laid out for the sidebar.
 *
 * One level of nesting: the workspace destinations sit at the top level, and
 * Setup is a row that folds open. A row without `to` is a toggle rather than
 * a link — Setup has no page of its own to land on.
 */
export interface NavNode {
  to?: string;
  labelKey: string;
  /** Present on the everyday entries, which are spread in from `WORKSPACE_NAV`
      whole. The type used to omit it while the objects carried it, so nothing
      reading this list could see the one line that says what a screen is for —
      which the command palette wants in order to match on it. */
  hintKey?: string;
  icon: LucideIcon;
  alsoActiveOn?: string[];
  minRole?: UserRole;
  /** The module this belongs to; hidden when the fleet has switched it off. */
  module?: string;
  isInBar?: boolean;
  items?: NavEntry[];
}
