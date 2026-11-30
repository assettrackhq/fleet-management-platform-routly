import { createRoutlyAuthClient } from '@routly/auth';

// The single shared client factory lives in `@routly/auth`; this shim only
// passes the app's own build-time API URL through.
export const authClient = createRoutlyAuthClient(import.meta.env.VITE_API_URL);
