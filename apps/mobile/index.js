/**
 * The app's entry point.
 *
 * A one-line file that re-exports `expo-router/entry`, rather than naming that
 * module directly as `main`. pnpm links every dependency in from its store, so
 * naming it directly makes the entry a symlink pointing outside the project —
 * which Metro resolves for a normal bundle and fails on when Xcode passes it
 * as `--entry-file` during an archive, with a `transformFile` error that names
 * nothing. A real file inside the project has no such ambiguity.
 */
import 'expo-router/entry';
