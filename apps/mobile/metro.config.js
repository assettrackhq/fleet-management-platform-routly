const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

/**
 * Metro, taught about the monorepo.
 *
 * The app shares its API contract with the backend and the web app through
 * `@routly/shared`, which lives outside this folder and is symlinked in by
 * pnpm. Without these two settings Metro neither watches it nor resolves it,
 * which is why the types were copied by hand here and drifted.
 */

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

module.exports = withNativeWind(config, {
  // Absolute, because knip and other tools load this file from the repository
  // root, and NativeWind resolves both paths from the working directory.
  input: path.join(projectRoot, 'src/global.css'),
  configPath: path.join(projectRoot, 'tailwind.config.js'),
});
