# SSRM Automation

## Install

Clone the repo and install dependencies:

```bash
git clone --depth 1 --branch main https://github.com/spoekle/SSRM-automation.git
cd SSRM-automation
npm install
```

## Starting Development

Start the app in the `dev` environment:

```bash
npm run tauri dev
```

## Building

Build an installer for your platform (output in `src-tauri/target/release/bundle`):

```bash
npm run tauri build
```

Requires Node 20+, a Rust toolchain and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS. FFmpeg is only needed for video backgrounds and can be installed from the app's Settings.

## Checks

```bash
npm run typecheck   # TypeScript
npm test            # unit tests (Vitest)
cd src-tauri && cargo fmt --check && cargo clippy -- -D warnings
```

These also run on every pull request.

## Releasing

Pushes to `main` (stable) and `dev` (pre-release) build and publish a GitHub release. The in-app updater checks release signatures, so the repository needs two secrets:

- `TAURI_SIGNING_PRIVATE_KEY`: contents of the private key from `npm run tauri signer generate`
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: its password

The matching **public** key goes in `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`. Never put the private key there.
