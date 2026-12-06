#!/usr/bin/env bash
# Install the vs plugin into Claude Code, Codex, Cursor, and/or Antigravity (agy).
#
# Local:  ./install.sh
# Remote: curl -fsSL https://raw.githubusercontent.com/vltansky/vs/master/install.sh | bash
#         gh api repos/vltansky/vs/contents/install.sh -H "Accept: application/vnd.github.raw" | bash
set -euo pipefail

REPO="vltansky/vs"
PLUGIN="vs@vs"

ok()   { printf '  \033[32m✓\033[0m %s\n' "$1"; }
skip() { printf '  \033[33m-\033[0m %s\n' "$1"; }
fail() { printf '  \033[31m✗\033[0m %s\n' "$1"; }

install_for() {
  local cli="$1" market_cmd="$2" market_update_cmd="$3" install_cmd="$4" update_cmd="$5"
  if ! command -v "$cli" >/dev/null 2>&1; then
    skip "$cli not found — skipping"
    return
  fi
  local log; log="$(mktemp)"
  if ! { $market_update_cmd >"$log" 2>&1 || $market_cmd "$REPO" >>"$log" 2>&1; }; then
    fail "$cli: install failed"
    sed 's/^/      /' "$log"
  elif [ -n "$update_cmd" ] \
    && { $update_cmd "$PLUGIN" >>"$log" 2>&1 || $install_cmd "$PLUGIN" >>"$log" 2>&1; }; then
    ok "$cli: installed or updated $PLUGIN"
  elif [ -z "$update_cmd" ] && $install_cmd "$PLUGIN" >>"$log" 2>&1; then
    ok "$cli: installed or updated $PLUGIN"
  else
    fail "$cli: install failed"
    sed 's/^/      /' "$log"
  fi
  rm -f "$log"
}

# The ChatGPT desktop app bundles the Codex CLI inside the app without putting
# it on PATH, so `command -v codex` misses it. A shell function makes the
# bundled binary answer to `codex` for both that probe and the commands below.
resolve_codex() {
  if command -v codex >/dev/null 2>&1; then return 0; fi
  local candidate
  # User-local install first, so a stubbed HOME resolves without reaching the
  # real /Applications bundle.
  for candidate in \
    "$HOME/Applications/ChatGPT.app/Contents/Resources/codex" \
    "/Applications/ChatGPT.app/Contents/Resources/codex"; do
    [ -x "$candidate" ] || continue
    CODEX_BIN="$candidate"
    codex() { "$CODEX_BIN" "$@"; }
    break
  done
  return 0
}

# Flat skills do not load plugin MCP manifests, so register the bundled server
# against a stable copy that survives changes to the source checkout.
install_codex_flat() {
  resolve_codex
  if ! command -v codex >/dev/null 2>&1 || ! command -v node >/dev/null 2>&1; then
    fail "codex and node are required for a flat install"
    return 1
  fi
  if ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)'; then
    fail "node 22 or newer is required for the bundled MCP server"
    return 1
  fi
  local source="${BASH_SOURCE[0]:-}" root codex_home server_dir skill dest
  if [ -z "$source" ] || [ ! -f "$source" ]; then
    fail "flat install needs a local vs checkout; run ./install.sh --codex-flat there"
    return 1
  fi
  root="$(cd "$(dirname "$source")" && pwd)"
  if [ ! -f "$root/mcp/dist/server.mjs" ] || [ ! -f "$root/mcp/dist/view.html" ]; then
    fail "MCP bundle missing; run npm ci && npm run build:mcp, then retry"
    return 1
  fi
  codex_home="${CODEX_HOME:-$HOME/.codex}"
  server_dir="$codex_home/mcp/vs-artifact"
  mkdir -p "$codex_home/skills" "$server_dir"
  for skill in "$root"/skills/vs-*; do
    [ -f "$skill/SKILL.md" ] || continue
    dest="$codex_home/skills/$(basename "$skill")"
    mkdir -p "$dest"
    cp -R "$skill/." "$dest/"
  done
  cp "$root/mcp/dist/server.mjs" "$root/mcp/dist/view.html" "$server_dir/"
  if ! codex mcp add vs-artifact -- node "$server_dir/server.mjs"; then
    fail "codex MCP registration failed; retry with codex mcp add vs-artifact -- node $server_dir/server.mjs"
    return 1
  fi
  ok "codex: flat skills and vs-artifact MCP installed"
}

# Codex dropped plugin-manifest hooks, so the always-on Ponytail hook must be
# registered in ~/.codex/hooks.json. The merge script ships in the plugin.
install_codex_hook() {
  command -v codex >/dev/null 2>&1 || return 0
  local plugin_path
  # awk must consume all input: exiting early SIGPIPEs codex, which panics.
  plugin_path="$(codex plugin list 2>/dev/null | awk '$1 == "vs@vs" && !found { print $NF; found = 1 }')"
  if [ -z "$plugin_path" ] || [ ! -f "$plugin_path/hooks/install-codex-hook.mjs" ]; then
    skip "codex: installed vs plugin not found — ponytail hook not registered"
    return
  fi
  if ! command -v node >/dev/null 2>&1; then
    skip "codex: node not found — ponytail hook not registered"
    return
  fi
  if node "$plugin_path/hooks/install-codex-hook.mjs" >/dev/null 2>&1; then
    ok "codex: ponytail hook registered — approve it when codex asks for hook trust"
  else
    fail "codex: ponytail hook registration failed"
  fi
}

# Cursor has no plugin CLI; the documented path is a local plugin under
# ~/.cursor/plugins/local/. Symlink a clone if we're running from one, else
# clone the repo there.
install_cursor() {
  if [ ! -d "$HOME/.cursor" ] && ! command -v cursor >/dev/null 2>&1; then
    skip "cursor not found — skipping"
    return
  fi
  local dest="$HOME/.cursor/plugins/local/vs"
  mkdir -p "$HOME/.cursor/plugins/local"
  local src=""
  [ -n "${BASH_SOURCE[0]:-}" ] && src="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd)"
  if [ -n "$src" ] && [ -f "$src/.cursor-plugin/plugin.json" ]; then
    ln -sfn "$src" "$dest"
    ok "cursor: linked $dest -> $src"
  elif git clone --depth 1 "https://github.com/$REPO" "$dest.tmp" >/dev/null 2>&1; then
    rm -rf "$dest"; mv "$dest.tmp" "$dest"
    ok "cursor: cloned to $dest"
  else
    rm -rf "$dest.tmp"; fail "cursor: clone failed"
  fi
}

# Antigravity (agy) converts .claude-plugin/plugin.json on install and replaces
# existing copies in place. Install from this checkout when running locally,
# else directly from GitHub.
install_agy() {
  if ! command -v agy >/dev/null 2>&1; then
    skip "agy not found — skipping"
    return
  fi
  local target="https://github.com/$REPO" src="" log
  [ -n "${BASH_SOURCE[0]:-}" ] && src="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd)"
  if [ -n "$src" ] && [ -f "$src/.claude-plugin/plugin.json" ]; then
    target="$src"
  fi
  log="$(mktemp)"
  if agy plugin install "$target" >"$log" 2>&1; then
    ok "agy: installed or updated vs"
  else
    fail "agy: install failed"
    sed 's/^/      /' "$log"
  fi
  rm -f "$log"
}

if [ "${1:-}" = "--codex-flat" ]; then
  install_codex_flat
  exit $?
fi

echo "Installing vs plugin..."
install_for claude "claude plugin marketplace add" "claude plugin marketplace update vs" "claude plugin install" "claude plugin update"
resolve_codex
install_for codex  "codex plugin marketplace add"  "codex plugin marketplace upgrade vs" "codex plugin add" ""
install_codex_hook
install_cursor
install_agy
echo "Done. Restart your agent session (Cursor: Developer: Reload Window) to load vs."
