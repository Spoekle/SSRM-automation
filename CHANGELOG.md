# Changelog

All changes to SSRM Automation will be documented in this file.

## [v3.1.0-beta.4]

- Feat: Live preview in the card, reweight, thumbnail and playlist forms
- Feat: In-app updates with signed releases (tauri-plugin-updater)
- Feat: Batch cards render natively and write the ZIP straight to disk; failed maps are named in the summary
- Fix: "Use background" and other settings were saved but not applied after a restart
- Fix: Resetting map data in Settings now clears the loaded map everywhere at once
- Fix: Bugs in card, thumbnail and script generation found in a code review
- Improve: Faster image generation (shared HTTP client, keyframe seeking for video frames)
- Improve: Keyboard support: Escape closes panels, focus stays inside open panels, list rows are focusable
- Improve: Map Card and Reweight Card forms share one implementation
- Security: Content Security Policy enabled; file commands only accept the file types they need
- Dev: Removed the Electron compatibility shim, added unit tests and a pull request CI workflow

## [v3.0.0-beta.8]

- Fix: Console no longer opens when doing something with ffmpeg

## [v3.0.0-beta.7]

- Fix: Convert version in footer and settings

## [v3.0.0-beta.6]

- Fix: Update platform detection
- Fix: Package downloading

## [v3.0.0-beta.5]

- Feat: Clean start on Rust backend
- Feat: Modernized styling
- Feat: Reworked routes
