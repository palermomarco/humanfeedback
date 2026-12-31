# humanfeedback for Firefox desktop

This is an unsigned build. The repository checkout includes submission fields, screenshot captions and reviewer notes in `extension/firefox/listing.md`.

## Build and reproduce the upload

Use Node.js 20 or later and Info-ZIP `zip` 3.0 on PATH. macOS includes `/usr/bin/zip`. On Ubuntu, install the `zip` package with `sudo apt install zip` if needed. Check the version with `zip -v`. Run the build from the repository root or the root of the unpacked source ZIP.

```sh
node extension/build.mjs firefox
```

The build used Node.js 26.15.0 and Zip 3.0 on macOS 14.4.1, Apple silicon. The same command is intended for the reviewer's Ubuntu environment. It needs no package install, network, keys or environment variables.

The installable archive is `extension/dist/humanfeedback-firefox-0.1.0.zip`. Compare its unpacked files with `extension/dist/firefox/`. ZIP timestamps and file order can vary. The build combines the base and Firefox manifests, copies the locales, PNGs, background script and license, and generates `content.js` from `src/overlay.js` and `extension/src/launcher.js`. It removes module exports and automatic startup, disables page configuration and URL key lookup, gives extension edits a separate marker and wraps the result in a function. The build also makes the original-markup cache replaceable so the extension can reset it on close, and passes compressed share data to the decompression stream through a `Blob`, because Firefox refuses a buffer made by the content script. There is no minification.

**Upload the source separately.** Mozilla [requires sources and build instructions](https://extensionworkshop.com/documentation/publish/source-code-submission/) for custom preprocessing and combining files. To create a clean source ZIP from the same commit, run this from the checkout root.

```sh
mkdir -p extension/dist
git archive --format=zip --output=extension/dist/humanfeedback-firefox-0.1.0-source.zip HEAD \
  LICENSE src/overlay.js extension/build.mjs extension/manifest.base.json extension/src \
  extension/test/pages.mjs extension/firefox/{manifest.json,README.md,check.mjs}
```

Use Bash or Zsh for the brace expansion. The source archive includes this file and the optional browser test. The browser test is separate from the build.

## Load temporarily by hand

1. Use a disposable desktop Firefox profile. Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `extension/dist/firefox/manifest.json`.
2. Pin humanfeedback from the extensions menu. Run `node extension/test/pages.mjs 8123` and open one of the printed URLs.
3. Click the toolbar action to start reviewing. Click a heading, edit it and save. Click the action again to restore the published page. A third click brings back the saved edit.
4. To check local storage, type a name and confirm **Clear all**. The name is stored as you type and remains after clearing changes. Erase it separately or clear the site's data. Scripts on that site can read both the name and the changes.
5. Remove the temporary add-on in `about:debugging` or close Firefox. Discard the profile to remove test data too.

## Automated check

```sh
node extension/firefox/check.mjs "/path/to/Firefox.app/Contents/MacOS/firefox"
```

Pass a trusted executable, for example `/usr/bin/firefox` on Linux. The check builds the extension, serves the fixtures on loopback and launches headless Firefox with a new temporary profile. It enables Marionette system access only for that child process to operate the pinned action, inspect Firefox's clipboard and observe HTTP channels. Review clicks, typing and paste use WebDriver input actions. To test denied clipboard access, the check also clicks without a user gesture after transient activation expires. The test removes its profile and downloads on exit and returns a nonzero status on failure.

### Results at `8dc1773`

All nine checks from the repository's `extension/README.md` passed automatically in Firefox **162.0.2** and **153.9.0 ESR** on macOS 14.4.1 (Apple silicon). Both English desktop builds ran from Mozilla disk images verified against the published SHA-256 sums. The unsigned extension was version 0.1.0, built from humanfeedback 0.5.0. The fixtures use English. The preceding run at `47e4fe8` (shared base `c08dadd`) also passed all nine checks in both versions. The current run uses shared base `6e5b455`.

- On `/plain` and `/strict` the document and shadow root used constructable stylesheets. The check verified the dock position, edit outline, Trusted Types enforcement on `/strict`, plain-text paste, an image comment and a page note.
- The prompt reached the clipboard. After user activation expired, a scripted click showed the same prompt fully selected and left unrelated clipboard text intact. Each explicit download produced a single JSON file with all three changes, including the original heading.
- Firefox copied a compressed `#review=z` link. With site storage cleared, a new tab showed the published page until activation, then all three changes. The test also checked reapplication after a DOM update, marker changes on same-document navigation and recovery of all changes after closing and reopening with the toolbar.
- The toolbar toggled the existing overlay on `/own`. When the site's overlay arrived late, only that overlay remained open. With no changes there was no download. With a saved edit the extension downloaded one JSON backup, including when its review was closed and the site opened its own review via `review-overlay:on`. When both had saved edits to the same heading, the site showed its own edit with its own marker and the extension marker was gone. Closing it restored the published heading.
- On `/blocked` the blocked script's endpoint and telemetry settings had no effect. The `humanfeedback-extension-key` query parameter stayed in the address bar and was absent from the copied link. After moving the host into a replacement body, removing it stopped the review and removed the document stylesheet. On each of `about:config`, `about:support`, `about:preferences` and `about:addons`, a clear badge became `!` with a localized explanation. The extension document exposed no storage API for Chrome's consent flow.
- From before installation, the HTTP observer checked requests attributed to the extension (including content scripts) or the test origin. The fixture server counted page and module requests and checked bounds for image and favicon requests. This excludes unrelated browser traffic.

### Diagnostic runs

Three deliberately broken copies failed as expected on both versions. Omitting the backup when the extension review was closed left the new JSON file missing. A content script calling `window.open` into a named frame on another loopback host reached a separate server and the observer flagged the request as extension traffic. Passing bytes directly to `DecompressionStream` without the build's `Blob` conversion prevented the three changes from loading in a fresh tab.

A separate check on both versions changed the heading markup while the review was closed with its own button. Reopening and closing restored the new markup. Removing the host or replacing the body stopped the review and removed its document stylesheet.

Earlier diagnostics at `4be1b5f` on Firefox 162.0.2 forced both `<style>` fallbacks on `/strict` successfully. Another test loaded a compressed fragment made by the shared `encodeShare` function in Chrome 159.0.8154.113. It used a fresh Firefox tab with empty storage and tested the link format without installing the Chrome extension.

Native share sheets, signed installation, non-English browser builds, Windows, Linux, Android and the exact 153.0 build were not tested.

## Firefox choices

- Keep `@humanfeedback.palermomarco` for updates. Confirm it before the [first signing](https://extensionworkshop.com/documentation/develop/extensions-and-the-add-on-id/), which makes the ID permanent.
- The minimum is 153.0. [Mozilla bug 1751346](https://bugzilla.mozilla.org/show_bug.cgi?id=1751346) fixed Xray access to observable arrays, including adopted stylesheets, on the 153 branch. Earlier versions might use the fallback. They are outside the tested range.
- Firefox MV3 runs [background scripts as an event page](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background). The shared script injects only after the user clicks. Omit [gecko_android](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings) for desktop distribution. Keep the two permissions `activeTab` and `scripting`.
- The [built-in consent declaration](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/) is `required: ["none"]` with no optional collection. The extension stores changes and any reviewer name in site storage. Exports include the name if entered.

## Validation at `8dc1773`

```sh
npx --yes web-ext@10.10.0 lint --source-dir extension/dist/firefox
```

Version 0.1.0 produced zero errors, zero notices and five `UNSAFE_VAR_ASSIGNMENT` warnings. Each concerns a dynamic `innerHTML` assignment in the generated content script.

| Function | Reason to inspect | Source of the value |
| --- | --- | --- |
| `restoreOriginal` | Restore the original markup | The same element's saved HTML from the current page |
| `endEdit` | Cancel an edit | The same element's pre-edit snapshot |
| `openEditPanel` | Build the editor | Fixed template and escaped labels |
| `renderList` | Render the revision list | Escaped values, including paths, IDs and review text. Imported paths must be local |
| `renderMainPanel` | Build the main panel | Fixed template with escaped labels and reviewer name |

The first two reparse page-controlled markup. This can recreate elements or handlers. The extension makes no network request of its own. When it restores the page's markup, Firefox may reload images or frames from the addresses in that markup. Neither restores HTML supplied in a review link. Proposed text is applied with `textContent`. Review these sites again if the shared overlay changes. The two npm deprecation messages for `whatwg-encoding` and `eslint` came from the transient lint toolchain. Neither is shipped.
