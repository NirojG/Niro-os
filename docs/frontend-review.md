# Frontend behavior review

Read-only review of the core and app modules. The frontend owner is applying the source changes; this review added behavioral tests only.

## Reproduced issues

- **Pending note edits can be lost.** The original `assets/apps/notes.js` selected another note before the debounced save read `selected` and editor values. Switching, creating a note, deleting/undoing, and immediate export need to preserve the captured draft. The tests reproduce the lost text and stale exported Blob.
- **An obsolete app load can mount after close/reopen.** The original `assets/core/windows.js` checked only whether an app ID existed after loading. A new window can reuse that ID while the old load is pending. The manager must compare the exact window instance. A controller finishing an async mount after closure must also be disposed to avoid orphan timers or subscriptions.
- **Caller cancellation disables request deadlines.** The original `assets/core/dom.js` used the caller signal instead of its timeout signal. Weather, Wikipedia, market and conversion requests supplied caller signals, so an unresponsive provider could leave controls disabled. Tests require both deadline rejection and caller cancellation.
- **Blank unit amounts are treated as zero.** `assets/core/math.js` converted an empty input through `Number('')`, producing a plausible conversion instead of asking for a value.

The frontend owner applied captured-draft flushing, exact-window identity checks and late-controller disposal, composed request deadlines/cancellation, blank-amount validation, and safe persisted-state hydration. An independent final run passed all 15 tests. The suite also checks arithmetic, timer boundaries, allowlisted agent actions, detached storage reads, visible persistence-error reporting, corrupt-storage recovery, legacy note migration, and discovery-based syntax parsing of every frontend JavaScript module. No provider or database requests are made.

```text
node --test niro-os/tests/frontend.test.mjs
```

## Other observations

- Model actions are restricted to four allowlisted app open/close commands; arbitrary command strings and URLs are discarded. The calculator uses a bounded parser rather than JavaScript evaluation.
- Notes, tasks, public chat messages, Wikipedia text and file previews use text nodes. The HTML playground is a separate `allow-scripts` sandbox without `allow-same-origin`; its initial CSP blocks external resources, connections and forms. These are source-review observations, not a browser penetration test.
- External-data apps identify their providers. Image generation waits for an explicit submit; video-room loading waits for Join. Weather opens with a city lookup and does not request device location. Public-room copy says messages are visible to visitors and stored on the server.
- Saved notes/tasks, preferences and focus state are now normalized before hydration. Regression checks retain valid saved content while rejecting malformed rows and unsafe settings; legacy note text remains intact.
- Browser surfaces were reserved for the main agent. Mobile layout, window resizing, focus return and real third-party availability still need the owner's browser checks.
