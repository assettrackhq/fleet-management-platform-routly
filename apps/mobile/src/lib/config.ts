/**
 * Build-time configuration.
 *
 * `EXPO_PUBLIC_*` is inlined by Expo when the JS bundle is built, so everything
 * here is decided at build time. The app cannot be pointed somewhere else once
 * it is installed.
 */

/**
 * The backend this build talks to.
 *
 * The fallback is localhost, and it is deliberately not a reachable host. It
 * is not Routly's own production API, which is convenient for us and wrong
 * for everyone else: a self-hosted build that forgot `EXPO_PUBLIC_API_URL` would
 * come up talking to our server and offering to sign in against our accounts. A
 * build with nothing configured should fail on the machine that built it, not
 * quietly join somebody else's fleet.
 *
 * On the iOS simulator this default reaches a backend running on the same Mac,
 * which is the usual way to develop against one. On a device it refuses to
 * connect, which is the correct answer to a build that was never configured.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3001/api';
