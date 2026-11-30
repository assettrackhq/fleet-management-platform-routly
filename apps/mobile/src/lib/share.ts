import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import i18n from '@/i18n';
import type { ReportRow } from '@/types';

/**
 * Handing a report to somebody else.
 *
 * The server can export a file, but a phone has nowhere to put a download the
 * way a browser does, and its export endpoints are not what the share sheet
 * wants anyway — it wants a file on disk. So the rows are turned into CSV
 * here, written to the cache directory, and handed to the system sheet, which
 * is the one place on the phone that already knows how to reach mail, chat and
 * every other application the reader has.
 *
 * Cache rather than documents: this is a copy of something the server can
 * regenerate, and the system is welcome to reclaim it.
 */

/** RFC 4180: quote anything containing a comma, a quote or a newline. */
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function rowsToCsv(rows: ReportRow[]): string {
  if (rows.length === 0) return '';

  // Union of every row's keys, in first-seen order: a report's rows can carry
  // different metrics, and a header taken from row one would silently drop the
  // rest.
  const columns: string[] = [];
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!columns.includes(key)) columns.push(key);
    }
  }

  const lines = [columns.join(',')];
  for (const row of rows) {
    lines.push(columns.map((column) => csvCell(row[column])).join(','));
  }
  return lines.join('\n');
}

/** The web half of sharing: a download, which every browser can do. */
async function shareOnWeb(name: string, rows: ReportRow[]): Promise<ShareResult> {
  const fileName = safeFileName(name);
  try {
    const url = URL.createObjectURL(
      new Blob([rowsToCsv(rows)], { type: 'text/csv;charset=utf-8' })
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : i18n.t('reports.couldNotShare'),
    };
  }
}

/** A filename that is safe on every platform and says what it holds. */
function safeFileName(name: string): string {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'report';
  return `${slug}-${new Date().toISOString().slice(0, 10)}.csv`;
}

export interface ShareResult {
  ok: boolean;
  reason?: string;
}

export async function shareReportCsv(name: string, rows: ReportRow[]): Promise<ShareResult> {
  if (rows.length === 0) return { ok: false, reason: i18n.t('reports.nothingToShare') };

  // The share sheet is a native application. On web the CSV is downloaded
  // instead — the phone has nowhere to put a download, the browser has
  // nothing else to offer, and the reader gets the same file either way.
  if (Platform.OS === 'web') return shareOnWeb(name, rows);

  if (!(await Sharing.isAvailableAsync())) {
    return { ok: false, reason: i18n.t('reports.sharingUnavailable') };
  }

  const file = new File(Paths.cache, safeFileName(name));
  try {
    if (file.exists) file.delete();
    file.create();
    file.write(rowsToCsv(rows));
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: name,
      UTI: 'public.comma-separated-values-text',
    });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : i18n.t('reports.couldNotShare'),
    };
  }
}
