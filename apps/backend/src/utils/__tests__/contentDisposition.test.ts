import { describe, expect, it } from 'vitest';
import { attachmentDisposition } from '../contentDisposition.js';

describe('attachmentDisposition', () => {
  it('keeps a Cyrillic name in filename* and gives an ASCII fallback', () => {
    const header = attachmentDisposition('Счёт №5.pdf');
    expect(header).toBe(
      `attachment; filename="____ _5.pdf"; filename*=UTF-8''${encodeURIComponent('Счёт №5.pdf')}`
    );
    // Node refuses a header with characters outside Latin-1.
    expect(/^[\x20-\x7e]*$/.test(header)).toBe(true);
  });

  it('cannot be broken out of with quotes or the RFC 5987 reserved characters', () => {
    const header = attachmentDisposition(`it's "x" (1)*.pdf`);
    expect(header).toContain(`filename="it's x (1)*.pdf"`);
    expect(header).toContain("filename*=UTF-8''it%27s%20%22x%22%20%281%29%2A.pdf");
  });

  it('never answers an empty fallback', () => {
    expect(attachmentDisposition('')).toContain('filename="download"');
  });
});
