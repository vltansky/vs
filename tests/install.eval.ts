import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const EXPECTED_UPDATE_CALLS = [
  'claude plugin marketplace update vs',
  'claude plugin update vs@vs',
  'codex plugin marketplace upgrade vs',
  'codex plugin add vs@vs',
  'codex plugin list',
];

const EXPECTED_FRESH_INSTALL_CALLS = [
  'claude plugin marketplace update vs',
  'claude plugin marketplace add vltansky/vs',
  'claude plugin update vs@vs',
  'claude plugin install vs@vs',
  'codex plugin marketplace upgrade vs',
  'codex plugin marketplace add vltansky/vs',
  'codex plugin add vs@vs',
  'codex plugin list',
];

// The PowerShell installer is exercised wherever a shell is available, not just
// on Windows. $PSHOME gives us a PATH entry so the run does not inherit the
// caller's PATH (which could leak a real `cursor` into the stubbed environment).
const pwsh = (() => {
  for (const name of ['pwsh', 'powershell']) {
    const probe = spawnSync(name, ['-NoProfile', '-Command', '[Console]::Out.Write($PSHOME)'], {
      encoding: 'utf8',
    });
    if (probe.status === 0 && probe.stdout.trim()) return { name, home: probe.stdout.trim() };
  }
  return undefined;
})();

describe('plugin installer', () => {
  it('publishes a new version so installed plugins can detect the update', () => {
    const manifests = [
      'package.json',
      'package-lock.json',
      '.claude-plugin/plugin.json',
      '.codex-plugin/plugin.json',
      '.cursor-plugin/plugin.json',
    ];

    const versions = manifests.map((path) => JSON.parse(readFileSync(path, 'utf8')).version);
    expect(new Set(versions)).toEqual(new Set([versions[0]]));
    expect(versions[0]).not.toBe('1.0.1');
  });

  it('ships the MCP server through the Codex plugin manifest', () => {
    const manifest = JSON.parse(readFileSync('.codex-plugin/plugin.json', 'utf8'));
    const config = JSON.parse(readFileSync(manifest.mcpServers.replace('./', ''), 'utf8'));
    expect(config.mcpServers['vs-artifact']).toMatchObject({
      command: 'node',
      args: ['./mcp/dist/server.mjs'],
      cwd: '.',
    });
    expect(readFileSync('mcp/dist/view.html', 'utf8')).toContain('vs-artifact-frame');
  });

  it('updates existing marketplaces and installed plugins without reinstalling them', () => {
    const home = mkdtempSync(join(tmpdir(), 'vs-install-'));
    const bin = join(home, 'bin');
    const callsFile = join(home, 'calls.log');
    mkdirSync(bin);

    const cliStub = `#!/bin/sh\nprintf '%s %s\\n' "$(basename "$0")" "$*" >> "$CALLS_FILE"\n`;
    for (const cli of ['claude', 'codex']) {
      const path = join(bin, cli);
      writeFileSync(path, cliStub, { mode: 0o755 });
    }

    execFileSync('/bin/bash', ['install.sh'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        CALLS_FILE: callsFile,
        HOME: home,
        PATH: `${bin}:/usr/bin:/bin`,
      },
    });

    expect(readFileSync(callsFile, 'utf8').trim().split('\n')).toEqual(EXPECTED_UPDATE_CALLS);
  });

  it('falls back to installation when no marketplace or plugin is installed yet', () => {
    const home = mkdtempSync(join(tmpdir(), 'vs-install-fresh-'));
    const bin = join(home, 'bin');
    const callsFile = join(home, 'calls.log');
    mkdirSync(bin);

    const cliStub = `#!/bin/sh
printf '%s %s\\n' "$(basename "$0")" "$*" >> "$CALLS_FILE"
case "$(basename "$0") $*" in
  'claude plugin marketplace update vs'|'claude plugin update vs@vs'|'codex plugin marketplace upgrade vs') exit 1 ;;
esac
`;
    for (const cli of ['claude', 'codex']) {
      const path = join(bin, cli);
      writeFileSync(path, cliStub, { mode: 0o755 });
    }

    execFileSync('/bin/bash', ['install.sh'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        CALLS_FILE: callsFile,
        HOME: home,
        PATH: `${bin}:/usr/bin:/bin`,
      },
    });

    expect(readFileSync(callsFile, 'utf8').trim().split('\n')).toEqual(
      EXPECTED_FRESH_INSTALL_CALLS,
    );
  });

  // The ChatGPT desktop app ships the Codex CLI inside the app bundle and never
  // puts it on PATH, so detection has to reach into the bundle.
  it('drives the Codex CLI bundled in the ChatGPT desktop app', () => {
    const home = mkdtempSync(join(tmpdir(), 'vs-install-bundle-'));
    const bin = join(home, 'bin');
    const callsFile = join(home, 'calls.log');
    mkdirSync(bin);

    const cliStub = `#!/bin/sh\nprintf '%s %s\\n' "$(basename "$0")" "$*" >> "$CALLS_FILE"\n`;
    writeFileSync(join(bin, 'claude'), cliStub, { mode: 0o755 });
    const bundle = join(home, 'Applications', 'ChatGPT.app', 'Contents', 'Resources');
    mkdirSync(bundle, { recursive: true });
    writeFileSync(join(bundle, 'codex'), cliStub, { mode: 0o755 });

    execFileSync('/bin/bash', ['install.sh'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        CALLS_FILE: callsFile,
        HOME: home,
        // No `codex` on PATH: only the bundled binary can answer.
        PATH: `${bin}:/usr/bin:/bin`,
      },
    });

    expect(readFileSync(callsFile, 'utf8').trim().split('\n')).toEqual(EXPECTED_UPDATE_CALLS);
  });

  it('registers the Codex ponytail hook against the installed plugin path', () => {
    const home = mkdtempSync(join(tmpdir(), 'vs-install-hook-'));
    const bin = join(home, 'bin');
    const callsFile = join(home, 'calls.log');
    mkdirSync(bin);

    writeFileSync(
      join(bin, 'claude'),
      `#!/bin/sh\nprintf '%s %s\\n' "$(basename "$0")" "$*" >> "$CALLS_FILE"\n`,
      { mode: 0o755 },
    );
    // `codex plugin list` reports this repo as the installed plugin path, the
    // same table shape the real CLI prints.
    writeFileSync(
      join(bin, 'codex'),
      `#!/bin/sh
printf '%s %s\\n' "$(basename "$0")" "$*" >> "$CALLS_FILE"
[ "$1 $2" = "plugin list" ] && printf 'PLUGIN STATUS VERSION PATH\\nvs@vs installed, enabled 0.0.0 ${process.cwd()}\\n'
exit 0
`,
      { mode: 0o755 },
    );
    symlinkSync(process.execPath, join(bin, 'node'));

    execFileSync('/bin/bash', ['install.sh'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        CALLS_FILE: callsFile,
        HOME: home,
        PATH: `${bin}:/usr/bin:/bin`,
      },
    });

    const hooks = JSON.parse(
      readFileSync(join(home, '.codex', 'hooks.json'), 'utf8'),
    ).hooks;
    for (const event of ['SessionStart', 'SubagentStart']) {
      const commands = hooks[event][0].hooks.map(
        (hook: { command: string }) => hook.command,
      );
      expect(
        commands.filter((command: string) =>
          command.includes(join(process.cwd(), 'hooks', 'ponytail.mjs')),
        ),
      ).toHaveLength(1);
    }
  });

  it('installs flat Codex skills with the bundled MCP App server', () => {
    const home = mkdtempSync(join(tmpdir(), 'vs-flat-'));
    const bin = join(home, 'bin');
    const codexHome = join(home, '.codex');
    const callsFile = join(home, 'calls.log');
    mkdirSync(bin);
    writeFileSync(join(bin, 'codex'), '#!/bin/sh\nprintf "%s %s\\n" "$(basename "$0")" "$*" >> "$CALLS_FILE"\n', { mode: 0o755 });
    symlinkSync(process.execPath, join(bin, 'node'));

    execFileSync('/bin/bash', ['install.sh', '--codex-flat'], {
      cwd: process.cwd(),
      env: { ...process.env, CALLS_FILE: callsFile, CODEX_HOME: codexHome, HOME: home, PATH: `${bin}:/usr/bin:/bin` },
    });

    expect(readFileSync(join(codexHome, 'skills', 'vs-show-me', 'SKILL.md'), 'utf8')).toContain('vs-show-me');
    expect(readFileSync(join(codexHome, 'skills', 'vs-eli5', 'SKILL.md'), 'utf8')).toContain('vs-eli5');
    expect(readFileSync(join(codexHome, 'mcp', 'vs-artifact', 'view.html'), 'utf8')).toContain('vs-artifact-frame');
    expect(readFileSync(join(codexHome, 'mcp', 'vs-artifact', 'server.mjs'), 'utf8')).toContain('vs-artifact');
    expect(readFileSync(callsFile, 'utf8').trim()).toBe(`codex mcp add vs-artifact -- node ${join(codexHome, 'mcp', 'vs-artifact', 'server.mjs')}`);
  });

  it('installs the Antigravity (agy) plugin from a local clone and from GitHub when piped', () => {
    const home = mkdtempSync(join(tmpdir(), 'vs-install-agy-'));
    const bin = join(home, 'bin');
    const callsFile = join(home, 'calls.log');
    mkdirSync(bin);

    const cliStub = `#!/bin/sh\nprintf '%s %s\\n' "$(basename "$0")" "$*" >> "$CALLS_FILE"\n`;
    writeFileSync(join(bin, 'agy'), cliStub, { mode: 0o755 });

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      CALLS_FILE: callsFile,
      HOME: home,
      PATH: `${bin}:/usr/bin:/bin`,
    };

    execFileSync('/bin/bash', ['install.sh'], { cwd: process.cwd(), env });
    expect(readFileSync(callsFile, 'utf8').trim().split('\n')).toEqual([
      `agy plugin install ${process.cwd()}`,
    ]);

    writeFileSync(callsFile, '');
    execFileSync('/bin/bash', [], {
      cwd: home,
      env,
      input: readFileSync('install.sh', 'utf8'),
    });
    expect(readFileSync(callsFile, 'utf8').trim().split('\n')).toEqual([
      'agy plugin install https://github.com/vltansky/vs',
    ]);
  });

  it('links flat skills for Claude Code, Codex, and Antigravity, and undoes it', () => {
    const home = mkdtempSync(join(tmpdir(), 'vs-install-flat-'));
    const bin = join(home, 'bin');
    const callsFile = join(home, 'calls.log');
    mkdirSync(bin);
    const cliStub = `#!/bin/sh\nprintf '%s %s\\n' "$(basename "$0")" "$*" >> "$CALLS_FILE"\n`;
    for (const cli of ['claude', 'codex', 'agy']) writeFileSync(join(bin, cli), cliStub, { mode: 0o755 });
    symlinkSync(process.execPath, join(bin, 'node'));
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      CALLS_FILE: callsFile,
      // Simulate T3 Code's private GEMINI_HOME; install-flat.sh must still target $HOME/.gemini/config/skills.
      GEMINI_HOME: join(home, 'private-gemini-home'),
      HOME: home,
      PATH: `${bin}:/usr/bin:/bin`,
      PWD: process.cwd(),
    };
    delete env.CLAUDE_CONFIG_DIR;
    delete env.CODEX_HOME;

    execFileSync('/bin/bash', ['install-flat.sh'], { cwd: process.cwd(), env, stdio: 'pipe' });

    const destinations = [
      join(home, '.claude', 'skills'),
      join(home, '.agents', 'skills'),
      join(home, '.gemini', 'config', 'skills'),
    ];
    for (const dest of destinations) {
      expect(readlinkSync(join(dest, 'vs-show-me'))).toBe(join(process.cwd(), 'skills', 'vs-show-me'));
      expect(existsSync(join(dest, 'vs-internal-shared', 'SKILL.md'))).toBe(true);
    }
    expect(existsSync(join(home, 'private-gemini-home', 'config', 'skills'))).toBe(false);
    expect(readFileSync(callsFile, 'utf8').trim().split('\n')).toEqual([
      'claude plugin disable vs@vs',
      'codex plugin remove vs@vs',
      `codex mcp add vs-artifact -- node ${join(process.cwd(), 'mcp', 'dist', 'server.mjs')}`,
      'agy plugin disable vs',
    ]);
    expect(readFileSync(join(home, '.codex', 'hooks.json'), 'utf8')).toContain(
      join(process.cwd(), 'hooks', 'ponytail.mjs'),
    );

    writeFileSync(callsFile, '');
    execFileSync('/bin/bash', ['install-flat.sh', '--undo'], { cwd: process.cwd(), env, stdio: 'pipe' });

    for (const dest of destinations) {
      expect(existsSync(join(dest, 'vs-show-me'))).toBe(false);
    }
    expect(readFileSync(callsFile, 'utf8').trim().split('\n')).toEqual([
      'claude plugin enable vs@vs',
      'codex mcp remove vs-artifact',
      'codex plugin add vs@vs',
      'agy plugin enable vs',
    ]);

    // Undo still succeeds when agy has no vs plugin installed (disable/enable exits non-zero).
    writeFileSync(
      join(bin, 'agy'),
      `#!/bin/sh\nprintf '%s %s\\n' "$(basename "$0")" "$*" >> "$CALLS_FILE"\nexit 1\n`,
      { mode: 0o755 },
    );
    execFileSync('/bin/bash', ['install-flat.sh'], { cwd: process.cwd(), env, stdio: 'pipe' });
    expect(readlinkSync(join(home, '.gemini', 'config', 'skills', 'vs-show-me'))).toBe(
      join(process.cwd(), 'skills', 'vs-show-me'),
    );
    execFileSync('/bin/bash', ['install-flat.sh', '--undo'], { cwd: process.cwd(), env, stdio: 'pipe' });
    expect(existsSync(join(home, '.gemini', 'config', 'skills', 'vs-show-me'))).toBe(false);
  });

  it.skipIf(!pwsh)('drives the same CLI sequence from the PowerShell installer', () => {
    const home = mkdtempSync(join(tmpdir(), 'vs-install-ps-'));
    const bin = join(home, 'bin');
    const callsFile = join(home, 'calls.log');
    mkdirSync(bin);

    const windows = process.platform === 'win32';
    for (const cli of ['claude', 'codex', 'agy']) {
      const stub = windows
        ? `@echo off\r\n>>"%CALLS_FILE%" echo ${cli} %*\r\n`
        : `#!/bin/sh\nprintf '%s %s\\n' "$(basename "$0")" "$*" >> "$CALLS_FILE"\n`;
      writeFileSync(join(bin, windows ? `${cli}.cmd` : cli), stub, { mode: 0o755 });
    }

    const path = windows
      ? [bin, pwsh!.home, 'C:\\Windows\\System32'].join(';')
      : [bin, pwsh!.home, '/usr/bin', '/bin'].join(':');

    const env: NodeJS.ProcessEnv = {};
    for (const [key, value] of Object.entries(process.env)) {
      // Windows PowerShell derives $HOME from HOMEDRIVE+HOMEPATH before USERPROFILE.
      if (/^(path|homedrive|homepath)$/i.test(key)) continue;
      env[key] = value;
    }
    Object.assign(env, {
      CALLS_FILE: callsFile,
      HOME: home,
      USERPROFILE: home,
      [windows ? 'Path' : 'PATH']: path,
    });

    execFileSync(pwsh!.name, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'install.ps1'], {
      cwd: process.cwd(),
      env,
    });

    expect(readFileSync(callsFile, 'utf8').trim().split(/\r?\n/)).toEqual([
      ...EXPECTED_UPDATE_CALLS,
      `agy plugin install ${process.cwd()}`,
    ]);
  });
});
