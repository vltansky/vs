#!/usr/bin/env pwsh
# Install the vs plugin into Claude Code, Codex, Cursor, and/or Antigravity (agy) on Windows.
#
# Local:  ./install.ps1
# Remote: irm https://raw.githubusercontent.com/vltansky/vs/master/install.ps1 | iex

$ErrorActionPreference = 'Stop'

$Repo = 'vltansky/vs'
$Plugin = 'vs@vs'

function Write-Ok {
  param([string]$Message)
  Write-Host '  ' -NoNewline
  Write-Host ([char]0x2713) -ForegroundColor Green -NoNewline
  Write-Host " $Message"
}

function Write-Skip {
  param([string]$Message)
  Write-Host '  ' -NoNewline
  Write-Host '-' -ForegroundColor Yellow -NoNewline
  Write-Host " $Message"
}

function Write-Fail {
  param([string]$Message)
  Write-Host '  ' -NoNewline
  Write-Host ([char]0x2717) -ForegroundColor Red -NoNewline
  Write-Host " $Message"
}

function Invoke-Cli {
  param([string]$Cli, [string[]]$CliArgs, [System.Collections.Generic.List[string]]$Log)
  # Native stderr and non-zero exits must not throw here; we report them ourselves.
  $ErrorActionPreference = 'Continue'
  & $Cli @CliArgs 2>&1 | ForEach-Object { $Log.Add([string]$_) }
  return $LASTEXITCODE -eq 0
}

function Invoke-FirstSuccessful {
  param([string]$Cli, [string[][]]$Commands, [System.Collections.Generic.List[string]]$Log)
  foreach ($command in $Commands) {
    if (Invoke-Cli -Cli $Cli -CliArgs $command -Log $Log) { return $true }
  }
  return $false
}

function Install-For {
  param(
    [string]$Cli,
    [string[][]]$MarketplaceCommands,
    [string[][]]$PluginCommands
  )
  if (-not (Get-Command $Cli -ErrorAction SilentlyContinue)) {
    Write-Skip "$Cli not found - skipping"
    return
  }
  $log = [System.Collections.Generic.List[string]]::new()
  if (-not (Invoke-FirstSuccessful -Cli $Cli -Commands $MarketplaceCommands -Log $log)) {
    Write-Fail "${Cli}: install failed"
    $log | ForEach-Object { Write-Host "      $_" }
    return
  }
  if (-not (Invoke-FirstSuccessful -Cli $Cli -Commands $PluginCommands -Log $log)) {
    Write-Fail "${Cli}: install failed"
    $log | ForEach-Object { Write-Host "      $_" }
    return
  }
  Write-Ok "${Cli}: installed or updated $Plugin"
}

# Codex dropped plugin-manifest hooks, so the always-on Ponytail hook must be
# registered in ~/.codex/hooks.json. The merge script ships in the plugin.
function Install-CodexHook {
  if (-not (Get-Command codex -ErrorAction SilentlyContinue)) { return }
  $ErrorActionPreference = 'Continue'
  $row = & codex plugin list 2>$null | Where-Object { $_ -match '^\s*vs@vs\s' } | Select-Object -First 1
  $ErrorActionPreference = 'Stop'
  $pluginPath = if ($row) { ([string]$row -split '\s+' | Where-Object { $_ })[-1] } else { $null }
  if (-not $pluginPath -or -not (Test-Path -LiteralPath (Join-Path $pluginPath 'hooks/install-codex-hook.mjs'))) {
    Write-Skip 'codex: installed vs plugin not found - ponytail hook not registered'
    return
  }
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Skip 'codex: node not found - ponytail hook not registered'
    return
  }
  $ErrorActionPreference = 'Continue'
  & node (Join-Path $pluginPath 'hooks/install-codex-hook.mjs') 2>&1 | Out-Null
  $registered = $LASTEXITCODE -eq 0
  $ErrorActionPreference = 'Stop'
  if ($registered) {
    Write-Ok 'codex: ponytail hook registered - approve it when codex asks for hook trust'
  } else {
    Write-Fail 'codex: ponytail hook registration failed'
  }
}

# Flat skills do not load plugin MCP manifests, so use a stable server copy.
function Install-CodexFlat {
  if (-not (Get-Command codex -ErrorAction SilentlyContinue) -or -not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'codex and node are required for a flat install'
  }
  & node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)'
  if ($LASTEXITCODE -ne 0) { throw 'node 22 or newer is required for the bundled MCP server' }
  if (-not $PSScriptRoot -or -not (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'mcp/dist/server.mjs')) -or -not (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'mcp/dist/view.html'))) {
    throw 'flat install needs a local vs checkout with the MCP bundle; run npm ci and npm run build:mcp there'
  }
  $codexHome = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $HOME '.codex' }
  $skillsHome = Join-Path $codexHome 'skills'
  $serverDir = Join-Path $codexHome 'mcp/vs-artifact'
  New-Item -ItemType Directory -Force -Path $skillsHome, $serverDir | Out-Null
  Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'skills') -Directory -Filter 'vs-*' | ForEach-Object {
    if (-not (Test-Path -LiteralPath (Join-Path $_.FullName 'SKILL.md'))) { return }
    $dest = Join-Path $skillsHome $_.Name
    New-Item -ItemType Directory -Force -Path $dest | Out-Null
    Get-ChildItem -LiteralPath $_.FullName -Force | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $dest -Recurse -Force }
  }
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'mcp/dist/server.mjs'), (Join-Path $PSScriptRoot 'mcp/dist/view.html') -Destination $serverDir -Force
  $serverPath = Join-Path $serverDir 'server.mjs'
  & codex mcp add vs-artifact -- node $serverPath
  if ($LASTEXITCODE -ne 0) { throw "codex MCP registration failed; retry with codex mcp add vs-artifact -- node $serverPath" }
  Write-Ok 'codex: flat skills and vs-artifact MCP installed'
}

function Remove-Path {
  param([string]$Path)
  if (-not (Test-Path -LiteralPath $Path)) { return }
  $item = Get-Item -LiteralPath $Path -Force
  # Remove-Item -Recurse follows junctions on Windows PowerShell and would delete
  # the link target's contents, so unlink reparse points directly.
  if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
    $item.Delete()
    return
  }
  Remove-Item -LiteralPath $Path -Recurse -Force
}

# Cursor has no plugin CLI; the documented path is a local plugin under
# ~/.cursor/plugins/local/. Junction a clone if we're running from one, else
# clone the repo there. Junctions work without Developer Mode or elevation.
function Install-Cursor {
  $cursorHome = Join-Path $HOME '.cursor'
  if (-not (Test-Path -LiteralPath $cursorHome) -and -not (Get-Command cursor -ErrorAction SilentlyContinue)) {
    Write-Skip 'cursor not found - skipping'
    return
  }
  $localPlugins = Join-Path $cursorHome 'plugins/local'
  New-Item -ItemType Directory -Force -Path $localPlugins | Out-Null
  $dest = Join-Path $localPlugins 'vs'

  $src = $PSScriptRoot
  if ($src -and (Test-Path -LiteralPath (Join-Path $src '.cursor-plugin/plugin.json'))) {
    Remove-Path $dest
    # $IsWindows is undefined on Windows PowerShell 5.1, so read the OS env var.
    $linkType = if ($env:OS -eq 'Windows_NT') { 'Junction' } else { 'SymbolicLink' }
    New-Item -ItemType $linkType -Path $dest -Target $src | Out-Null
    Write-Ok "cursor: linked $dest -> $src"
    return
  }

  if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Fail 'cursor: git not found'
    return
  }
  $tmp = "$dest.tmp"
  Remove-Path $tmp
  $ErrorActionPreference = 'Continue'
  & git clone --depth 1 "https://github.com/$Repo" $tmp 2>&1 | Out-Null
  if ($LASTEXITCODE -eq 0) {
    Remove-Path $dest
    Move-Item -LiteralPath $tmp -Destination $dest
    Write-Ok "cursor: cloned to $dest"
    return
  }
  Remove-Path $tmp
  Write-Fail 'cursor: clone failed'
}

# Antigravity (agy) converts .claude-plugin/plugin.json on install and replaces
# existing copies in place. Install from this checkout when running locally,
# else directly from GitHub.
function Install-Agy {
  if (-not (Get-Command agy -ErrorAction SilentlyContinue)) {
    Write-Skip 'agy not found - skipping'
    return
  }
  $src = $PSScriptRoot
  $target = if ($src -and (Test-Path -LiteralPath (Join-Path $src '.claude-plugin/plugin.json'))) {
    $src
  } else {
    "https://github.com/$Repo"
  }
  $log = [System.Collections.Generic.List[string]]::new()
  if (Invoke-Cli -Cli 'agy' -CliArgs @('plugin', 'install', $target) -Log $log) {
    Write-Ok 'agy: installed or updated vs'
  } else {
    Write-Fail 'agy: install failed'
    $log | ForEach-Object { Write-Host "      $_" }
  }
}

if ($args.Count -gt 0 -and $args[0] -eq '--codex-flat') {
  Install-CodexFlat
  return
}

Write-Host 'Installing vs plugin...'
Install-For -Cli 'claude' `
  -MarketplaceCommands @(
    @('plugin', 'marketplace', 'update', 'vs'),
    @('plugin', 'marketplace', 'add', $Repo)
  ) `
  -PluginCommands @(
    @('plugin', 'update', $Plugin),
    @('plugin', 'install', $Plugin)
  )
Install-For -Cli 'codex' `
  -MarketplaceCommands @(
    @('plugin', 'marketplace', 'upgrade', 'vs'),
    @('plugin', 'marketplace', 'add', $Repo)
  ) `
  -PluginCommands @(,@('plugin', 'add', $Plugin))
Install-CodexHook
Install-Cursor
Install-Agy
Write-Host 'Done. Restart your agent session (Cursor: Developer: Reload Window) to load vs.'
