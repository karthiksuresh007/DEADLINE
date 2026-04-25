# Deadline.

Deadline is a Chrome extension that turns the browser into an ambient focus layer. It keeps one universal session timer visible, blocks distracting domains during live sessions, and tracks per-tab activity quietly in the background for review later.

## Current Release

- Version: `0.3.0`
- Status: release candidate
- Target: private alpha / Chrome Web Store submission prep

## Product Shape

- Universal focus timer with Pomodoro and open-ended modes
- Floating browser-wide timer that can be dragged, resized, collapsed, and reopened
- Embedded popup panel from the floating bar
- Blocking overlay for restricted domains during active sessions
- Review surfaces for daily and weekly focus/distracting patterns
- Lightweight tasks kept inside the focus loop
- First-run onboarding for mode selection, optional name, and floating timer setup
- Session recovery and notification-state reset on startup

## Local Commands

```bash
npm install
npm run typecheck
npm run build
```

## Load In Chrome

1. Open `chrome://extensions`
2. Enable Developer mode
3. Click `Load unpacked`
4. Select the `dist` folder in this workspace
5. Optional: open `chrome://extensions/shortcuts` and set `Alt+Shift+W` for the floating timer

## Release Docs

- [Chrome Store listing](docs/release/CHROME_STORE_LISTING.md)
- [Permissions explanation](docs/release/PERMISSIONS.md)
- [Privacy policy](PRIVACY_POLICY.md)
- [Release checklist](docs/release/RELEASE_CHECKLIST.md)
- [Screenshot shot list](docs/release/SCREENSHOT_PLAN.md)
- [Brand assets](docs/release/BRAND_ASSETS.md)

## Brand Assets In Repo

- `public/icons/icon-16.png`
- `public/icons/icon-32.png`
- `public/icons/icon-48.png`
- `public/icons/icon-128.png`
- `ChatGPT Image Apr 24, 2026, 11_06_53 AM.png`
- `ChatGPT Image Apr 24, 2026, 11_10_08 AM.png`

## Known Final Pre-Launch Work

- Capture final Chrome Web Store screenshots from the polished release build
- Run the manual QA checklist on a fresh Chrome profile
- Verify the permissions copy and privacy policy against the final submitted package
