/** RFC 4180: quote a cell that holds a separator, a quote or a line break. */
export function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** A header row and the data rows under it, as CSV text. */
export function csvText(head: unknown[], rows: unknown[][]): string {
  return [head, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
}
