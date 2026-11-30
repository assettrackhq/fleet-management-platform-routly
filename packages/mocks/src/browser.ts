import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

/**
 * Browser-side mock worker for the hosted demo (demo.routly.app).
 * Started from `main.tsx` only when `VITE_DEMO=true`.
 */
export const worker = setupWorker(...handlers);
