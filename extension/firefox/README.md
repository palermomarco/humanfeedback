# humanfeedback for Firefox desktop

This is an unsigned build. The repository checkout includes submission fields, screenshot captions and reviewer notes in `extension/firefox/listing.md`.

## Build and reproduce the upload

Use Node.js 20 or later and Info-ZIP `zip` 3.0 on PATH. macOS includes `/usr/bin/zip`. On Ubuntu, install the `zip` package with `sudo apt install zip` if needed. Check the version with `zip -v`. Run the build from the repository root or the root of the unpacked source ZIP.

```sh
node extension/build.mjs firefox
```

The build used Node.js 26.15.0 and Zip 3.0 on macOS 14.4.1, Apple silicon. The same command is intended for the reviewer's Ubuntu environment. It needs no package install, network, keys or environment variables.

The installable archive is `extension/dist/humanfeedback-firefox-0.1.0.zip`. Compare its unpacked files with `extension/dist/firefox/`. ZIP timestamps and file order can vary. The build combines the base and Firefox manifests, copies the locales, PNGs, background script and license, and generates `content.js` from `src/overlay.js` and `extension/src/launcher.js`. It removes module exports and automatic startup, disables page configuration lookup, and wraps the result in a function. The build also makes the original-markup cache replaceable so the extension can reset it on close, and passes compressed share data to the decompression stream through a `Blob`, because Firefox refuses a buffer made by the content script. There is no minification.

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

**Pending verification.** Repeat the browser checks on Firefox **162.0.2** and **153.9.0 ESR** before submission. The current build and revised test have not run in Firefox. New assertions cover HTTP requests from installation onward (including content script requests and bounds on image and favicon requests), all three changes after reopening, a fresh badge and localized refusal on each restricted page, clipboard denial with unrelated text on the clipboard, original text and new files in the download directory, the late arrival of the site's overlay with and without a saved edit, and the absence of the Chrome storage API in a Firefox extension document.

### Previous results at `4be1b5f`

The previous version of all nine checks from the repository's `extension/README.md` passed on Firefox **162.0.2** and **153.9.0 ESR** on macOS, with English browser builds and the six-locale extension built from humanfeedback 0.4.1.

- Both `/plain` and `/strict` used constructable stylesheets in the document and shadow root. The test checks the dock position and edit outline, Trusted Types enforcement on `/strict`, plain-text paste, image and page notes, prompt clipboard contents and downloaded JSON. A separate diagnostic build on 162.0.2 forced the two `<style>` fallbacks on `/strict`. Both applied.
- Firefox produced a compressed `#review=z` link. The test clears site storage, opens a new tab and checks all three changes load after activation. It also checks reapplication after a DOM update and marker changes on same-document navigation.
- The toolbar toggled the page's original overlay on `/own`. On `/blocked`, the blocked script's endpoint and telemetry settings had no effect. The badge and explanation appeared on `about:config`, `about:support`, `about:preferences` and `about:addons`. A successful injection on `/plain` showed no error badge.
- The previous HTTP observer started after installation and before the first toolbar click. It checked requests attributed to the extension and the test site alongside the fixture server log. This does not inspect unrelated Firefox traffic or constitute a packet capture.

A separate compatibility test used the shared `encodeShare` function in Chrome 159.0.8154.113 to create a compressed fragment. Firefox 162.0.2 loaded the proposed heading on `/strict` in a fresh tab with empty storage. This tested the link format without installing the Chrome extension.

The desktop test exercised the clipboard path. Native share sheets, clipboard denial, signed installation, Windows, Linux, Android and the exact 153.0 build were not tested.

## Firefox choices

- Keep `@humanfeedback.palermomarco` for updates. Confirm it before the [first signing](https://extensionworkshop.com/documentation/develop/extensions-and-the-add-on-id/), which makes the ID permanent.
- The minimum is 153.0. [Mozilla bug 1751346](https://bugzilla.mozilla.org/show_bug.cgi?id=1751346) fixed Xray access to observable arrays, including adopted stylesheets, on the 153 branch. Earlier versions might use the fallback. They are outside the tested range.
- Firefox MV3 runs [background scripts as an event page](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background). The shared script injects only after the user clicks. Omit [gecko_android](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings) for desktop distribution. Keep the two permissions `activeTab` and `scripting`.
- The [built-in consent declaration](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/) is `required: ["none"]` with no optional collection. The extension stores changes and any reviewer name in site storage. Exports include the name if entered.

## Validation at `4be1b5f`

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
