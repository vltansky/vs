import { spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdtempSync, mkdirSync, openSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { it, expect } from 'vitest';

it('reports discovery and measurement before blocking commands without mixing progress into the result', () => {
  const root = mkdtempSync(join(tmpdir(), 'vs-disk-scan-'));
  const home = join(root, 'home');
  const bin = join(root, 'bin');
  const progress = join(root, 'progress.log');
  mkdirSync(join(home, '.npm'), { recursive: true });
  mkdirSync(bin);
  const stub = (name: string, body: string) => writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  // Snapshot stderr inside each subprocess: a final log alone cannot prove progress arrived before the wait.
  stub('find', 'cp "$PROGRESS_LOG" "$PROGRESS_AT_FIND"');
  stub('du', 'cp "$PROGRESS_LOG" "$PROGRESS_AT_DU"; printf "256000\\ttotal\\n"');
  stub('xcrun', 'exit 1');
  stub('df', 'printf "Filesystem 1024-blocks Used Available Capacity Mounted\\nfixture 1000000 900000 100000 90%% /data\\n"');
  const fd = openSync(progress, 'w');
  try {
    const result = spawnSync(process.execPath, [resolve(__dirname, '../scripts/disk-report/scan.mts')], {
      cwd: root,
      env: { ...process.env, HOME: home, PATH: `${bin}:${process.env.PATH}`,
        PROGRESS_LOG: progress, PROGRESS_AT_FIND: join(root, 'at-find.log'), PROGRESS_AT_DU: join(root, 'at-du.log') },
      encoding: 'utf8', stdio: ['ignore', 'pipe', fd], timeout: 10_000,
    });
    expect(result.status, readFileSync(progress, 'utf8')).toBe(0);
    expect(readFileSync(join(root, 'at-find.log'), 'utf8')).toContain('Discovering project build artifacts');
    expect(readFileSync(join(root, 'at-du.log'), 'utf8')).toMatch(/Measuring \d+\/\d+: npm cache/);
    expect(result.stdout).toContain('Scanned 1 items');
    expect(result.stdout).not.toContain('[scan]');
    const report = JSON.parse(readFileSync(join(home, 'disk-report/latest.json'), 'utf8'));
    expect(report.items.map((item: { id: string }) => item.id)).toEqual(['npm-cache']);
    expect(existsSync(join(home, 'disk-report/index.html'))).toBe(true);
  } finally {
    closeSync(fd);
    rmSync(root, { recursive: true, force: true });
  }
});

it('finds old hash-keyed build caches and superseded simulator runtimes', () => {
  const root = mkdtempSync(join(tmpdir(), 'vs-disk-scan-'));
  const home = join(root, 'home');
  const bin = join(root, 'bin');
  const cache = join(home, '.cache/some-tool/ios-build');
  const hashes = ['a'.repeat(40), 'b'.repeat(40), 'c'.repeat(40), 'd'.repeat(40)];
  hashes.forEach((name, i) => {
    mkdirSync(join(cache, name), { recursive: true });
    const t = new Date(Date.UTC(2026, 0, 1 + i));
    utimesSync(join(cache, name), t, t);
  });
  mkdirSync(bin);
  const stub = (name: string, body: string) => writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  const runtimes = JSON.stringify({
    old: { identifier: 'OLD-ID', version: '26.0', platformIdentifier: 'ios', deletable: true, lastUsedAt: new Date().toISOString(), sizeBytes: 8e9 },
    cur: { identifier: 'CUR-ID', version: '26.2', platformIdentifier: 'ios', deletable: true, lastUsedAt: new Date().toISOString(), sizeBytes: 8e9 },
    other: { identifier: 'OTHER-ID', version: '18.6', platformIdentifier: 'ios', deletable: true, lastUsedAt: new Date().toISOString(), sizeBytes: 8e9 },
  });
  writeFileSync(join(root, 'runtimes.json'), runtimes);
  stub('xcrun', `[ "$1" = --find ] && exit 0; [ "$3" = list ] && cat "${join(root, 'runtimes.json')}"; exit 0`);
  stub('du', 'printf "512000\\ttotal\\n"');
  stub('df', 'printf "Filesystem 1024-blocks Used Available Capacity Mounted\\nfixture 1000000 900000 100000 90%% /data\\n"');
  try {
    const result = spawnSync(process.execPath, [resolve(__dirname, '../scripts/disk-report/scan.mts')], {
      cwd: root, env: { ...process.env, HOME: home, PATH: `${bin}:${process.env.PATH}` }, encoding: 'utf8', timeout: 10_000,
    });
    expect(result.status, result.stderr).toBe(0);
    const report = JSON.parse(readFileSync(join(home, 'disk-report/latest.json'), 'utf8'));
    const byId = new Map(report.items.map((item: { id: string }) => [item.id, item]));
    const hash = byId.get('hash-cache:.cache/some-tool/ios-build') as { group: string; paths: string[] };
    expect(hash.group).toBe('review');
    expect(hash.paths.map((p) => p.split('/').pop())).toEqual(['b'.repeat(40), 'a'.repeat(40)]);
    const sims = byId.get('sim-runtimes') as { group: string; label: string; commands: string[] };
    expect(sims.group).toBe('review');
    expect(sims.label).toContain('26.0');
    expect(sims.commands).toEqual(['xcrun simctl runtime delete OLD-ID', 'xcrun simctl delete unavailable']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it('leaves out artifact dirs inside built app bundles, but not in projects named like one', () => {
  const root = mkdtempSync(join(tmpdir(), 'vs-disk-scan-'));
  // The scanner canonicalizes roots and macOS tmpdir is a symlink, so HOME must be canonical too.
  const home = join(realpathSync.native(root), 'home');
  const bin = join(root, 'bin');
  const project = join(home, 'Projects/desktop');
  const mac = join(project, 'dist/Demo.app/Contents');
  const ios = join(project, 'ios-build/Demo.app');
  const named = join(home, 'Projects/site.app');
  for (const dir of [join(project, 'node_modules'), join(mac, 'Resources/app/node_modules'), join(mac, 'Resources/server/.next'),
    join(ios, 'node_modules'), join(named, 'node_modules')]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(mac, 'Info.plist'), '');
  writeFileSync(join(ios, 'Info.plist'), '');
  mkdirSync(bin);
  const stub = (name: string, body: string) => writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  stub('xcrun', 'exit 1');
  stub('du', 'printf "512000\\ttotal\\n"');
  stub('df', 'printf "Filesystem 1024-blocks Used Available Capacity Mounted\\nfixture 1000000 900000 100000 90%% /data\\n"');
  try {
    const result = spawnSync(process.execPath, [resolve(__dirname, '../scripts/disk-report/scan.mts')], {
      cwd: root, env: { ...process.env, HOME: home, PATH: `${bin}:${process.env.PATH}` }, encoding: 'utf8', timeout: 10_000,
    });
    expect(result.status, result.stderr).toBe(0);
    const report = JSON.parse(readFileSync(join(home, 'disk-report/latest.json'), 'utf8')) as { items: { id: string; paths: string[] }[] };
    const listed = report.items.filter((item) => item.id.startsWith('art:')).flatMap((item) => item.paths);
    expect(listed.sort()).toEqual(['~/Projects/desktop/node_modules', '~/Projects/site.app/node_modules']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
