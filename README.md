# EditPilot Prompt Vault — macOS desktop

Tauri 2 + React + TypeScript. Source files intentionally remain at the repository root.

## Status and data

This restores missing project scaffolding. It is not a verified macOS release.
The original bundled prompt library was not present in the repository: public/prompts.json starts empty. Add prompts in the app or import your own JSON. Deleted local files cannot be recovered by this project.
The existing Store continues to use user-data.json and the data key. The reconstructed application identifier is com.denisduma.editpilotpromptvault; compatibility with any previously installed app identifier is unverified.
The macOS visual redesign is a separate pending change, not included in this scaffolding commit.

## First run on a Mac

Install Node.js 22.12+ (or a newer supported LTS), Rust stable via rustup, and Apple's Xcode Command Line Tools. For the latter, run:

```sh
xcode-select --install
```

Download this repository using GitHub's Code > Download ZIP, extract it, and open Terminal in the extracted folder containing package.json. Then:

```sh
npm install
npm run build
npm run tauri:dev
```

npm run dev alone is a browser frontend, not the desktop app. The first native build downloads and compiles Rust dependencies and may take several minutes. Node must be able to run scripts/prepare-icons.mjs; it creates the required PNG/ICNS icon files locally without downloads.

## Build the desktop application

On your Mac:

```sh
npm run tauri:build
```

Find the .app under src-tauri/target/release/bundle/macos/ and the .dmg under src-tauri/target/release/bundle/dmg/. The downloaded GitHub source ZIP is not an installer.
No Apple Developer signing identity, notarization credentials, updater signing key, or update endpoint is configured. This is a local development build, not a signed/notarized public release. Do not disable macOS security protections globally.

## Permissions and limits

The main window can write clipboard text, persist Store data, back up within its AppData folder, and read/write files chosen through native dialogs. HTTP synchronization is restricted to this repository's raw.githubusercontent.com URLs. Other hosts require an explicit reviewed capability change. Automatic sync starts disabled.
Automatic updates are not operational until a signed update service and keys are configured; the existing update button can report a configuration error.
Test native delete confirmation, import/export, persistence after restart, backups, and synchronization on macOS before relying on the app. No macOS build has been executed in this preparation environment. Commit npm's package-lock.json and Cargo.lock after dependency resolution succeeds to make subsequent builds more reproducible.
