import { setupServer } from 'msw/node';
import { handlers } from './handlers';

/**
 * Node-side mock server, reused by Vitest (wired in vitest.setup.ts) so tests
 * hit the SAME handlers as the demo. Unhandled requests are bypassed.
 */
export const server = setupServer(...handlers);
