import { defineConfig, searchForWorkspaceRoot } from 'vite';
import react from '@vitejs/plugin-react';
import { execFileSync } from 'node:child_process';

function revision() {
  try {
    const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore','pipe','ignore'] }).trim();
    const commit = git('rev-parse', '--short=10', 'HEAD');
    return git('status', '--porcelain', '--', 'src', 'vite.config.js') ? commit + '-local' : commit;
  } catch {
    return 'local';
  }
}

export default defineConfig({
  plugins: [react()],
  define: {
    __RAYON_HUD_PREVIEW__: 'null',
    __RAYON_BUILD__: JSON.stringify({ revision: revision(), builtAt: new Date().toISOString() }),
  },
  server: {
    host: '127.0.0.1',
    fs: {
      allow: [searchForWorkspaceRoot(process.cwd())],
      deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/supabase/**', '**/*.local'],
    },
  },
});
