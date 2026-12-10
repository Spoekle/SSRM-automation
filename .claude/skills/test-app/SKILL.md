---
name: test-app
description: Build SSRM Automation and test it by hand on macOS and on the Windows 11 VM in UTM. Use when asked to run, try, smoke-test or check the app on Mac or Windows, or to check that a change works on Windows, without pushing to CI.
---

# Build and test SSRM Automation on macOS and Windows

Both builds come from this Mac. The macOS build is a normal release `.app`. The Windows
build is an x64 NSIS installer cross-compiled with cargo-xwin, then installed and started
in a Windows 11 ARM VM in UTM over SSH. Testing on both is done by looking and clicking with
the computer-use tools.

## 1. Build and launch

```bash
scripts/test-build.sh            # both
scripts/test-build.sh mac        # or win
scripts/test-build.sh --no-build # relaunch the last build
```

(`npm run try`, `npm run try:mac` and `npm run try:win` do the same.) A cold build takes several
minutes; give the command a 10-minute timeout, or run it in the background when building both.

The script:
- macOS: quits every running copy (`pkill -x ssrm-automation`, which includes one installed
  in /Applications) and opens `src-tauri/target/release/bundle/macos/SSRM Automation.app`.
- Windows: starts or resumes the UTM VM, copies the installer over SSH, installs it silently
  for the current user, and starts the app on the VM's desktop through a scheduled task.
  It ends with `Running on the desktop (pid …)`.

If the Windows half fails at SSH or with "did not start on the desktop", the VM is off, at
the lock screen, or not set up yet. Check `scripts/test-env.local` exists, and see
[windows-vm-setup.md](windows-vm-setup.md). Never type the Windows password; ask the user
to log in to the VM.

## 2. Test

Request access to the apps first (computer-use `request_access`): **SSRM Automation** for
macOS, and **UTM** for Windows. The Windows app lives inside the UTM VM window: take
screenshots of UTM and click inside it. Clicks reach the VM from the background, but
keystrokes don't. For steps that need typing (a map key, a file name), ask for full-screen
control for that step. Commands can still run in the VM over SSH (`ssh -i ~/.ssh/ssrm_vm_ed25519
ssrm@<vm-ip>`) or with `utmctl exec`.

Use full-screen control for the VM, not the background app_* clicks: a background click arrives with
the Mac's Cmd key held, which Windows reads as the Windows key and opens the Start menu.

Even with full-screen control, typed text can arrive garbled in the VM ("25f" came out as "a"):
press keys one at a time with `key` actions, and zoom in to check the field. The mouse wheel
doesn't scroll inside the VM either: click into the panel and use End or Page Down. Zoom the UTM
window (Window → Zoom) first, so the Windows desktop is big enough for the whole app.

**macOS: test with the window in front.** Pages and panels fade in with framer-motion, and
WebKit pauses animation frames while the window is in the background. Background
`app_screenshot`s then show blank pages that are actually there (their elements still show
up in the accessibility summary). Ask for full-screen control for the macOS pass, and give it
back when you're done. The Windows VM doesn't have this problem, because UTM keeps drawing the
VM's screen in the background.

Run the same checks on each platform and note any difference between them:

1. The window opens at the right size with a working title bar. macOS uses an overlay title
   bar (`titleBarStyle: Overlay`); Windows has a normal one. Check that nothing is hidden
   under it.
2. Open every page from the navbar: Home, Titles, Scripts, Map card, Reweight card, Batch
   thumbnail, SSRM thumbnail, Playlist, Playlist thumbnail, and Settings. Each should render
   with no blank area, error alert or broken layout.
3. Load a map by BeatSaver key (ask the user for one if none is at hand). Check map info and
   cover art load (BeatSaver and ScoreSaber requests).
4. Generate a map card and a thumbnail. Compare the text rendering between platforms: fonts,
   emoji, non-Latin characters. The Windows test build links ICU differently from CI (see
   Caveats), so a text difference seen only here should be checked against a CI build.
5. Save or export something through a file dialog, and check the file is written.
6. Platform-specific features in Settings:
   - Fonts: "open fonts folder" and "install fonts" (different code paths per OS).
   - FFmpeg: the check and the install button (Homebrew on macOS, winget or Chocolatey on
     Windows). Ask before letting it install anything.
   - On Windows: no console window flashes when the app runs external commands.
7. Theme switch, and resize the window down to the minimum (800×600).

Report per platform: what passed, what failed, and screenshots of anything wrong.

## Caveats

- The Windows build is linked with `/FORCE:MULTIPLE` because skia's bundled ICU and the
  `windows` crate both define ICU symbols, and lld-link rejects that. CI links with MSVC
  and doesn't need it. Text shaping can differ slightly as a result.
- The Windows installer is unsigned, and the updater artifacts are skipped. The updater
  itself can't be tested with these builds.
- The VM runs the x64 build under emulation on ARM. Don't judge Windows performance by it.
- Local builds show the version in `src-tauri/tauri.conf.json` / `Cargo.toml`. CI copies the
  version from `package.json` into those files before building, so a local build can show an
  older version number than the branch.
- Real releases still come from CI (`.github/workflows/release.yml`), not from these builds.
