import { HttpResponse, http } from 'msw';
import { paginate } from '../data';
import { json, pg } from './support';

/** The generic wildcards. They match anything, so they are composed LAST. */

export const fallbackHandlers = [
  http.get('*/v1/*', ({ request }) => json(paginate([], pg(request).page, pg(request).limit))),
  http.post('*/v1/*', () => json({ success: true })),
  http.patch('*/v1/*', () => json({ success: true })),
  http.put('*/v1/*', () => json({ success: true })),
  http.delete('*/v1/*', () => new HttpResponse(null, { status: 204 })),
];
