#!/usr/bin/env bash
# Build SSRM Automation for local testing and launch it on macOS and/or the Windows VM.
#
#   scripts/test-build.sh            build + launch on both
#   scripts/test-build.sh mac        only macOS
#   scripts/test-build.sh win        only Windows (cross-compiled, installed in the VM over SSH)
#   --no-build                       reuse the last build, just (re)launch
#   --no-launch                      only build
#
# Windows settings live in scripts/test-env.local (gitignored); see scripts/test-env.local.example.
# One-time VM setup: .claude/skills/test-app/windows-vm-setup.md
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
# shellcheck disable=SC1091
[ -f scripts/test-env.local ] && source scripts/test-env.local

TARGET=all BUILD=1 LAUNCH=1
for arg in "$@"; do
  case "$arg" in
    mac|win|all) TARGET=$arg ;;
    --no-build) BUILD=0 ;;
    --no-launch) LAUNCH=0 ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "Unknown argument: $arg" >&2; exit 2 ;;
  esac
done

PRODUCT="SSRM Automation"
BIN="ssrm-automation"
# Local builds have no updater signing key, so skip the updater artifacts.
NO_UPDATER='{"bundle":{"createUpdaterArtifacts":false}}'
# makensis crashes (std::bad_alloc) when no locale is set.
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8

MAC_APP="$ROOT/src-tauri/target/release/bundle/macos/$PRODUCT.app"
WIN_BUNDLE_DIR="$ROOT/src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis"
UTMCTL="/Applications/UTM.app/Contents/MacOS/utmctl"
SSH_OPTS=(-o BatchMode=yes)
if [ -n "${SSRM_SSH_KEY:-}" ]; then
  SSH_OPTS+=(-i "${SSRM_SSH_KEY/#\~/$HOME}" -o IdentitiesOnly=yes)
fi

step() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
die() { printf '\033[1;31merror:\033[0m %s\n' "$*" >&2; exit 1; }

# ---------------------------------------------------------------- macOS
build_mac() {
  step "Building macOS app"
  npm run tauri build -- --bundles app --config "$NO_UPDATER"
}

launch_mac() {
  [ -d "$MAC_APP" ] || die "No macOS build at $MAC_APP (run without --no-build)"
  step "Launching macOS build"
  # Quit every copy (also an installed one in /Applications) so the test build is the one on screen.
  pkill -x "$BIN" 2>/dev/null && sleep 1 || true
  open -n "$MAC_APP"
  echo "Running: $MAC_APP"
}

# ---------------------------------------------------------------- Windows
build_win() {
  step "Cross-compiling Windows installer"
  command -v cargo-xwin >/dev/null || die "cargo-xwin missing: cargo install cargo-xwin --locked"
  command -v makensis >/dev/null || die "makensis missing: brew install makensis"
  [ -x /opt/homebrew/opt/llvm/bin/clang-cl ] || die "LLVM missing: brew install llvm"
  [ -x /opt/homebrew/opt/lld/bin/lld-link ] || die "lld missing: brew install lld"
  rustup target list --installed | grep -qx x86_64-pc-windows-msvc \
    || rustup target add x86_64-pc-windows-msvc

  # /FORCE:MULTIPLE: skia's bundled ICU and the windows crate's icuuc.dll imports define the
  # same symbols; lld-link rejects that where MSVC's link.exe (used in CI) does not.
  PATH="/opt/homebrew/opt/llvm/bin:/opt/homebrew/opt/lld/bin:$PATH" \
  CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_RUSTFLAGS="-C link-arg=/FORCE:MULTIPLE" \
    npm run tauri build -- --runner cargo-xwin --target x86_64-pc-windows-msvc \
      --bundles nsis --config "$NO_UPDATER"
}

win_host() {
  if [ -n "${SSRM_WIN_HOST:-}" ]; then echo "$SSRM_WIN_HOST"; return; fi
  [ -n "${SSRM_UTM_VM:-}" ] && [ -n "${SSRM_WIN_USER:-}" ] \
    || die "Set SSRM_WIN_HOST (or SSRM_UTM_VM + SSRM_WIN_USER) in scripts/test-env.local"
  local ip
  ip=$("$UTMCTL" ip-address "$SSRM_UTM_VM" 2>/dev/null | grep -E '^[0-9]+\.' | head -1) \
    || true
  [ -n "$ip" ] || die "Could not get the VM's IP from UTM; set SSRM_WIN_HOST instead"
  echo "$SSRM_WIN_USER@$ip"
}

start_vm() {
  [ -n "${SSRM_UTM_VM:-}" ] && [ -x "$UTMCTL" ] || return 0
  local status
  status=$("$UTMCTL" status "$SSRM_UTM_VM" 2>/dev/null || echo unknown)
  if [ "$status" != "started" ]; then
    step "Starting UTM VM \"$SSRM_UTM_VM\" (was $status)"
    "$UTMCTL" start "$SSRM_UTM_VM"
  fi
}

wait_ssh() {
  local host=$1
  for _ in $(seq 1 60); do
    ssh "${SSH_OPTS[@]}" -o ConnectTimeout=3 "$host" exit 2>/dev/null && return 0
    sleep 2
  done
  die "Cannot reach $host over SSH (is the VM running and logged in?)"
}

launch_win() {
  local installer host
  installer=$(ls -t "$WIN_BUNDLE_DIR"/*-setup.exe 2>/dev/null | head -1) \
    || die "No Windows installer in $WIN_BUNDLE_DIR (run without --no-build)"
  start_vm
  host=$(win_host)
  step "Installing on $host"
  wait_ssh "$host"
  scp -q "${SSH_OPTS[@]}" "$installer" "$host:ssrm-setup.exe"
  scp -q "${SSH_OPTS[@]}" "$ROOT/scripts/windows/install-and-launch.ps1" "$host:ssrm-install-and-launch.ps1"
  ssh "${SSH_OPTS[@]}" "$host" powershell -NoProfile -ExecutionPolicy Bypass -File ssrm-install-and-launch.ps1
}

# ---------------------------------------------------------------- main
if [ "$BUILD" = 1 ]; then
  case "$TARGET" in mac|all) build_mac ;; esac
  case "$TARGET" in win|all) build_win ;; esac
fi
if [ "$LAUNCH" = 1 ]; then
  case "$TARGET" in mac|all) launch_mac ;; esac
  case "$TARGET" in win|all) launch_win ;; esac
fi
step "Done"
