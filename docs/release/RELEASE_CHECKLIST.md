# Release Checklist

## Product QA

- [ ] Install the extension from `dist` in a fresh Chrome profile
- [ ] Confirm first-run onboarding appears
- [ ] Complete onboarding and confirm settings persist after popup close/reopen
- [ ] Start a session and verify the universal timer updates correctly
- [ ] Pause, resume, and stop a session
- [ ] Confirm a completed session produces a completion ritual card
- [ ] Verify the floating timer can be shown with `Alt+Shift+W`
- [ ] Verify the floating timer can be dragged, resized, collapsed, and reopened
- [ ] Verify clicking outside the embedded panel closes it back to timer mode
- [ ] Verify `Esc` closes the embedded panel
- [ ] Confirm blocked domains show the overlay during an active session
- [ ] Confirm blocked domains are not blocked when the session is paused or ended
- [ ] Confirm analytics still record per-tab time while the main timer remains universal
- [ ] Restart Chrome during an active session and confirm the session safely recovers without inflated time
- [ ] Confirm notification counts reset correctly across days

## Store Submission

- [ ] Finalize Chrome Web Store screenshots from the release build
- [ ] Review [CHROME_STORE_LISTING.md](CHROME_STORE_LISTING.md)
- [ ] Review [PERMISSIONS.md](PERMISSIONS.md)
- [ ] Review [../../PRIVACY_POLICY.md](../../PRIVACY_POLICY.md)
- [ ] Verify extension name, version, and description in `manifest.config.ts`
- [ ] Verify icons in `public/icons`

## Final Packaging

- [ ] Run `npm run typecheck`
- [ ] Run `npm run build`
- [ ] Load `dist` one final time
- [ ] Confirm `dist/manifest.json` contains the intended version and permissions
- [ ] Archive the exact submission build used for screenshots and upload
