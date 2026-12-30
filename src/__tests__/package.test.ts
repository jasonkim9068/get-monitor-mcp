import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('npm package', () => {
  it('includes both built entry points when packed from a clean checkout', () => {
    const project = resolve(import.meta.dirname, '../..');
    const checkout = mkdtempSync(join(tmpdir(), 'getmonitor-pack-'));
    try {
      // Reuse installed dependencies, but never reuse the checkout's dist.
      for (const file of ['package.json', 'tsconfig.json', 'tsup.config.ts', 'src', 'README.md', 'LICENSE', '.npmignore']) {
        cpSync(join(project, file), join(checkout, file), { recursive: true });
      }
      symlinkSync(join(project, 'node_modules'), join(checkout, 'node_modules'), 'junction');
      const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
      const options = { cwd: checkout, encoding: 'utf8' as const, shell: process.platform === 'win32' };
      execFileSync(npm, ['pack', '--dry-run'], options);
      // List the package contents without lifecycle output contaminating JSON.
      const output = execFileSync(npm, ['pack', '--dry-run', '--json', '--ignore-scripts'], options);
      const [pack] = JSON.parse(output) as { files: { path: string }[] }[];
      expect(pack.files.map(file => file.path)).toEqual(
        expect.arrayContaining(['dist/stdio.js', 'dist/http.js']),
      );
    } finally {
      rmSync(checkout, { recursive: true, force: true });
    }
  }, 30_000);
});
