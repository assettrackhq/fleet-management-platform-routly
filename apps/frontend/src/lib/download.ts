/**
 * Save a blob as a file, then release the object URL.
 *
 * Every export in the app funnels through here — reports, fuel, trips,
 * driving — so the download dance is written and fixed once.
 */
export function downloadBlobFile(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
