# Chrome extension

From the repository root, run these commands with the project development dependencies available.

```sh
node extension/build.mjs chrome
node extension/chrome/check.mjs
```

The build creates `extension/dist/chrome/` and `extension/dist/humanfeedback-chrome-<version>.zip`. Use the directory for **Load unpacked** on `chrome://extensions` in developer mode. Use the ZIP for the store. Its root contains the manifest, the worker, the content script, the agreement page and script, the icons, the locales and the license. The [listing draft](listing.md) points to the shared icon and the store screenshot.

On a normal page, click humanfeedback. Read the agreement, choose **Agree and continue**, return to the page and click again. Closing the agreement tab leaves the extension inactive. Chrome remembers agreement in extension storage. The reviews live separately in each site's storage.

## Minimum Chrome version

Chrome **103** is the compatibility floor inferred from the source. It has not been tested on that release.

- [Object.hasOwn](https://v8.dev/blog/v8-release-93) is required for language selection from Chrome 93.
- [CompressionStream](https://github.com/mdn/browser-compat-data/blob/main/api/CompressionStream.json) and [DecompressionStream](https://github.com/mdn/browser-compat-data/blob/main/api/DecompressionStream.json) support `deflate-raw` from Chrome 103. [encodeShare](../../src/overlay.js) falls back to plain JSON for outgoing links. A recipient opening a compressed `#review=z…` link needs the decoder. The link carries no uncompressed copy.
- The compact panel declares `vh` before [`dvh`](https://web.dev/blog/viewport-units) (108). The extra outline on touch devices declares gray `rgba` before [`color-mix()`](https://developer.chrome.com/blog/new-in-chrome-111) (111). The latter uses a CSS variable, so older engines may lose that optional touch hint at computed-value time. Saved edits have a separate solid outline and marker.

## What the check runs

Use installed Google Chrome on macOS, or set `CHROME_BIN` to its executable. The check needs a recent Chrome with the [CDP Extensions domain](https://chromedevtools.github.io/devtools-protocol/tot/Extensions/). It loads the existing build over a private pipe in a fresh headless profile, triggers the toolbar action on tab targets and deletes the profile and downloads on exit. Normal checks leave the checkout alone.

The [nine browser checks](../README.md#checks-in-the-real-browser) ran on Google Chrome 159.0.8154.113 on macOS. The run dismisses the agreement, tries again and verifies the visible disclosures against Chrome’s localized messages. It checks extension storage, both page storage areas and the absence of an extension execution context on the page before approval. After closing a review it checks that the spacer and styles are gone. It checks both clipboard outcomes, downloaded JSON, the compressed link in an empty site store, and the optional name after **Clear all**. Web Share is disabled for this process to exercise **Share review** through the clipboard. Two local probes prove that the network recorder sees requests from both the page and the extension worker. The check accounts for navigations, page assets, the deliberately blocked script and the test probes. It records HTTP requests, WebSocket creation and WebTransport creation through check 9. Requests that start after the check ends are outside the recording window. The optional screenshot runs afterwards.

Run `node extension/chrome/check.mjs --screenshot` to also replace [the screenshot](store/screenshot-1280x800.png). It uses the local bakery example without its own overlay script, then saves a headline correction and a page note in the extension.

Older Chrome releases, other operating systems, incognito, a visible Chrome window, the native share sheet and an actual store upload or review have not been tested.
