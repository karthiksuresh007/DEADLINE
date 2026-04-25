# Permissions Explanation

Use this copy for the Chrome Web Store submission or support page.

## Why Deadline Requests These Permissions

### `tabs`

Deadline needs tab metadata so it can:

- identify the active tab during a focus session
- record per-tab activity for the review screen
- detect domain changes when a tab navigates

### `activeTab`

Used to interact with the currently focused tab so the extension can keep the content experience in sync with the session state.

### `storage`

Used to save:

- focus modes
- floating timer preferences
- tasks
- session history
- streak data
- local analytics

### `notifications`

Used to send reminder notifications while a session is active.

### `idle`

Used to detect when the user becomes idle so active focus time is not overstated.

### `alarms`

Used for recurring extension tasks such as:

- timer updates
- reminder checks
- streak / cleanup maintenance

### `scripting`

Used so the extension can refresh its in-page experience reliably when session state changes.

### Host permission: `<all_urls>`

Deadline needs to run its content script on pages where the floating timer and distraction blocking experience should appear. It uses this only to:

- display the floating timer
- show the blocking overlay on restricted sites
- refresh the in-page experience when the session changes

Deadline does not transmit page contents or browsing data to a remote server.
