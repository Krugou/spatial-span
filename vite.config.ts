import { defineConfig } from 'vite';
import { execFileSync } from 'node:child_process';
import pwa from './pwa-plugin.js';

// semantic-release tags the commit before the deployed build runs, so the newest tag is the version.
function version() {
  try {
    const tag = execFileSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v*'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    });
    return tag.trim().slice(1);
  } catch {
    return 'dev';
  }
}

// Relative base so the build works under https://<user>.github.io/<repo>/
export default defineConfig({ plugins: [pwa()], base: './', define: { __APP_VERSION__: JSON.stringify(version()) } });
