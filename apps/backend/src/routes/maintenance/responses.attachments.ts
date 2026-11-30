import { routeProblemResponse } from '../../lib/openapi/problem.js';

export const MAX_BYTES = 10 * 1024 * 1024;

export const attachmentTooLarge = routeProblemResponse(
  '413',
  `Payload too large: a file over ${MAX_BYTES / 1024 / 1024} MB, or more files than the record has room for.`
);

/** What `sniffMime` lets in, for the download's documentation. */
const ATTACHMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'];

export const attachmentFileResponse = {
  200: {
    description: 'The attachment file',
    content: Object.fromEntries(
      ATTACHMENT_TYPES.map((type) => [type, { schema: { type: 'string', format: 'binary' } }])
    ),
  },
};
