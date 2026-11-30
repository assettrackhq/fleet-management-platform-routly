import type { ReactNode } from 'react';
import type { RecordRef } from './recordHref';

export interface RecordColumn<T> {
  /** Stable identity for React, saved in preferences, sent as the server sort key. */
  key: string;
  header: ReactNode;
  /** Chooser band. Columns without one gather under the table's own name. */
  group?: string;
  align?: 'left' | 'right';
  width?: string;
  /** Order by this column. The key goes to the server as `sort`; a paged list
    sorted on the client is a reshuffled page, not an ordering. */
  sortable?: boolean;
  /** False hides the column until the reader asks for it in the chooser. */
  defaultVisible?: boolean;
  render: (row: T) => ReactNode;
  /**
   * What this column is on a phone, where a row is a card. `title` is the
   * identity line, `status` a chip beside it, `primary` a labelled field and
   * `meta` a quieter one under them, `hidden` is left for the record panel.
   * Without a hint the first column is the title, `status`/`state`/`severity`
   * keys are the chip, the next three are primary and the rest are hidden.
   * A column keyed `select` is the bulk-select checkbox: shown in Select mode.
   */
  mobile?: 'title' | 'primary' | 'meta' | 'status' | 'hidden';
  /** The row's full page. The column that has one renders its cell as a
    real link, which Enter, Ctrl/Cmd-click, middle-click and right-click use. */
  href?: (row: T) => string | undefined;
}

export interface RecordGroup {
  id: string;
  label: string;
}

export interface RecordSort {
  field: string;
  direction: 'asc' | 'desc';
}

export interface RecordPaging {
  mode: 'pages';
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export interface RecordInfinite {
  mode: 'infinite';
  hasMore: boolean;
  onReachEnd: () => void;
  loadingMore?: boolean;
}

export interface RecordTableProps<T> {
  /** Preference id for column visibility, e.g. `fleet`. */
  tableId: string;
  columns: RecordColumn<T>[];
  groups?: RecordGroup[];
  rows: T[];
  rowKey: (row: T) => string;
  sort: RecordSort | null;
  onSortChange: (sort: RecordSort) => void;
  selectedId?: string | null;
  /** A row click sets `?record=<id>` in the caller and highlights the row. */
  onSelect?: (row: T) => void;
  /**
   * The filter row. Given a function, it is handed the column chooser to
   * place inside its own toolbar; given a node, the chooser sits on the row
   * below it.
   */
  filterBar?: ReactNode | ((columnChooser: ReactNode) => ReactNode);
  emptyTitle: string;
  emptyDescription?: string;
  /** What to do about an empty list: a button, or two. */
  emptyAction?: ReactNode;
  error?: string | null;
  errorTitle: string;
  retryLabel: string;
  onRetry?: () => void;
  isLoading?: boolean;
  /** Slot for column aggregates where the server supplies them. */
  footerExtra?: ReactNode;
  /** `1–25 of 109`, localised by the caller. */
  countText: string;
  paging: RecordPaging | RecordInfinite;
  /**
   * The parent sets the height, as a board cell does: the table shrinks to
   * fit it and scrolls its rows inside, title and footer included. Without
   * it the rows stop at a height taken from the viewport, which is right for
   * a full-page list and taller than most cells.
   */
  fill?: boolean;
  previousLabel: string;
  nextLabel: string;
  showColumnsLabel: string;
  showAllLabel: string;
  moveUpLabel: (column: string) => string;
}

interface RecordField {
  label: string;
  value?: ReactNode;
  /** A full-width row for long values like addresses. */
  wide?: boolean;
}

export interface RecordSection {
  title: string;
  defaultOpen?: boolean;
  fields: RecordField[];
}

interface RecordTab {
  /** `home` is built in; the rest plug in per entity and per issue. */
  id: string;
  label: string;
  render: () => ReactNode;
}

/**
 * Everything the shell needs to draw one record, and nothing it needs to
 * fetch: the caller resolves the row (from the table, or its own query) and
 * describes it. Trips, fuel events and maintenance records each bring their
 * own descriptor; the panel, the tabs and the full-page frame stay shared.
 */
export interface RecordDescriptor {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  /** A chip beside the title, such as a unit's state. */
  badge?: ReactNode;
  /** The record itself: expand and new window link to it with the open tab. */
  record: RecordRef;
  sections: RecordSection[];
  /**
   * Home drawn by the record itself, for one edited in place: it shows the
   * sections through `RecordFields` and swaps them for its form. Absent, Home
   * is the sections.
   */
  home?: () => ReactNode;
  /** Extra tabs after Home. Timeline, Notes and Map arrive in their issues. */
  tabs?: RecordTab[];
}
