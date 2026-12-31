# Safari

A Mac app that carries the extension: Safari installs extensions only from an app. The app has one window that says how to turn the extension on, in English (the default), Italian, Spanish, French, German and Brazilian Portuguese. It is not signed for distribution and not in the App Store yet.

Read [../README.md](../README.md) first. It describes the code all browsers share.

## Build

Needs a Mac with Xcode (built with 15.4) and Node. No account.

```bash
node extension/safari/build.mjs   # extension/dist/humanfeedback.app, signed ad hoc
```

The script builds the extension, builds the app for Apple silicon and Intel, checks the signature, and checks that the app holds exactly the files of `extension/dist/safari`. Xcode's own files go to a temporary folder that is removed at the end. The version comes from `../manifest.base.json`.

To sign and upload from Xcode:

```bash
DEVELOPMENT_TEAM=<team id> BUILD=1 node extension/safari/build.mjs project
open extension/safari/app/humanfeedback.xcodeproj   # Product > Archive, then Distribute App
```

The team id and the build number go to `extension/dist/safari.xcconfig`, which git ignores. Do not choose the team in Xcode's Signing tab: that writes it into the project file. Every upload of the same version needs a higher `BUILD`.

## What is here

| Path | What it is |
|---|---|
| `manifest.json` | Manifest keys for Safari only |
| `app/` | Xcode project, app and extension target. The files of the extension are not here: the project takes them from `extension/dist/safari` |
| `build.mjs` | See above |
| `check.mjs`, `driver.mjs`, `check.m` | The checks, run in WebKit without Safari |
| `listing.md` | Texts and answers for App Store Connect |
| `store/` | App Store pictures and the script that makes them |

**Why the project is committed.** Apple's converter (`safari-web-extension-converter`, now called `safari-web-extension-packager`) could make it on every build instead. Its output depends on the Xcode version, holds absolute paths and the name of the Mac's user, ignores part of the bundle identifier it is given (15.4 turned `dev.humanfeedback.safari` into `dev.humanfeedback.humanfeedback`), and scales a 128 pixel icon up to 1024. The texts and the icon of the app would have to be patched in each time. The committed project started from that output and is about 30 small files.

**Bundle identifier.** `dev.humanfeedback.safari`, and `dev.humanfeedback.safari.Extension` for the extension. This is a proposal from the domain `humanfeedback.dev`. It cannot change after the first upload.

**Manifest.**

- `background.scripts` without `persistent`. With manifest version 3 every background page is nonpersistent ([Apple](https://developer.apple.com/documentation/safariservices/assessing-your-safari-web-extension-s-browser-compatibility)), and `persistent` was the only key the converter warned about. Without it there are no warnings.
- `strict_min_version` is 16.4, the first Safari with constructable stylesheets and `CompressionStream` ([compatibility data](https://github.com/mdn/browser-compat-data)). Without the first, a page with a strict policy may show the overlay without its styles. 17.4 is the oldest version whose engine was tried.
- The app needs macOS 13, the first with "Settings" instead of "Preferences".

**Entitlements.** Both targets run in the sandbox. The app also has `com.apple.security.network.client`: it opens no connection, but without it the web view in its window stays blank, even for a local file (tried on macOS 14.4). The extension target does not have it.

## Test

### Automated, in WebKit

```bash
node extension/safari/check.mjs
WEBKIT=<folder with WebKit.framework> node extension/safari/check.mjs   # another WebKit build
```

This loads the built extension in WebKit's own extension runtime (`WKWebExtension`), presses its button and runs the list in [../README.md](../README.md). **It is not a Safari test.** Safari's toolbar, permission questions, download question and share menu are not part of it. Before macOS 15.4 the runtime is private API, used here only by the test program and not by the app. The program has its own pasteboard, so your clipboard is not touched.

### By hand, in Safari

1. Run `node extension/safari/build.mjs`, then open `extension/dist/humanfeedback.app`.
2. Safari > Settings > Advanced: select "Show features for web developers".
3. Safari > Settings > Developer: select "Allow unsigned extensions". Safari asks for the password of the Mac, and forgets this setting when it quits.
4. Safari > Settings > Extensions: select humanfeedback.
5. Run `node extension/test/pages.mjs 8123` and go through the list in [../README.md](../README.md).

To undo: clear the boxes of steps 4, 3 and 2, quit the app and delete it.

Newer versions of Safari can also load `extension/dist/safari` without the app: Settings > Developer > "Add Temporary Extension…" ([Apple](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension)). Safari 17.4.1 does not have that button.

### What was tested

On macOS 14.4.1, 31 December 2026, version 0.1.0, with the shared extension files of commit `6e5b455`. "Passed" is always `check.mjs`.

| Check | WebKit 17.4.1 (the system's) | WebKit 26.5 (Playwright's build) | Safari |
|---|---|---|---|
| 1. Styled overlay, edit, image note, page note, on `/plain` and `/strict` | passed | passed | not tested |
| 2. Copy prompt | passed | passed | not tested |
| 2. Text shown and selected when the clipboard is refused, on `/plain` and `/strict` | passed | passed | not tested |
| 3. Download file, with the reviewer's name and the changes of that page, on `/plain` and `/strict` | passed | passed | not tested |
| 4. Copy share link, open it, see the changes | passed | passed | not tested |
| 4. Share menu ("Share review") | not tested | not tested | not tested |
| 5. Second and third click | passed | passed | not tested |
| 5. Closed and opened with the overlay's own button: the text of the page as it is now | passed | passed | not tested |
| 5. The page replaces its `<body>`: the extension stops, the button starts it again | passed | passed | not tested |
| 5. The page moves the overlay to a new `<body>`, and drops it there later | passed | passed | not tested |
| 6. `/own` | passed | passed | not tested |
| 6. The page's own overlay starts after the extension's: only the page's stays | passed | passed | not tested |
| 6. The same with a saved change: it is downloaded as a file first | passed | passed | not tested |
| 6. The same with the extension's review closed, and the page's overlay opens by itself | passed | passed | not tested |
| 6. The same, and the page removes the extension's overlay at that moment | passed | passed | not tested |
| 6. The page's own overlay has a change to the same text: that one is shown | passed | passed | not tested |
| 7. `/blocked` | passed | passed | not tested |
| 7. A review key in the address stays there, is not stored and is not in the link | passed | passed | not tested |
| 8. `!` and its tooltip, on `about:blank` | passed | passed | not tested |
| 9. No request to any host at the first start of the extension, and none after the page has loaded, on `/plain` and `/strict` | passed | passed | not tested |

Check 2, refused: the copy button is pressed by a script and not by a user, which WebKit refuses. An `http://` site was not part of the run.

Check 9 sees what the page and the extension's background page load, `fetch` or send with `sendBeacon`, to any host; the run proves that with a request from each. It does not see WebSocket connections. The downloaded file has a `blob:` address in the page's memory and is not counted.

In WebKit 26.5, a press in the first moment after the extension is loaded was sometimes lost: the background page ran and never got the click. The next press worked, and so did a press after the background page had been asleep. The run waits for the background page before its first press.

The app, built from the same commit with Xcode 15.4: signature, property lists, both architectures and the list of extension files checked, and its page rendered in all six languages. It was not opened again since the first build, which opened its window and registered the extension (`pluginkit`). The Spanish, French, German and Portuguese texts were not read by a native speaker. Not tested: whether it shows the right state once Safari knows the extension, and its button.

## How Safari behaves

"Seen" means seen in the two WebKit builds above, not in Safari.

- **Permission.** A click on the button gives access to that site in that tab until the tab goes to another site, and Safari shows no question for it ([Apple, WWDC21](https://developer.apple.com/videos/play/wwdc2021/10104/)). Seen: no request for site access.
- **Clipboard.** Writing needs a click and a secure page, so on `http://` sites the overlay shows the text to copy by hand ([WebKit](https://webkit.org/blog/10855/async-clipboard-api/)). Seen working on `localhost`, and the text to copy by hand when WebKit refuses.
- **Share.** `navigator.share` also needs a click and a secure page ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)). Only from the docs.
- **Page policy.** Seen: a policy that forbids scripts, inline styles and connections, with Trusted Types on, stops neither the script nor its styles.
- **Storage.** Seen: the script runs in an isolated world, where the page cannot see its variables. `localStorage` is the site's, shared with the page; the extension uses only the key `humanfeedback-extension` there. A name in the review panel is saved there as it is typed, and stays until it is removed too. `storage` is not in the permissions, so `browser.storage` is undefined and the agreement page of the Chrome version never opens.
- **Download.** Seen: the file made in the page is downloaded, although its address is revoked at once, and also when the page's own overlay takes over. That was tried right after a click only: without a recent one Safari may treat the download differently. Safari may first ask whether the site can download ([Apple](https://support.apple.com/guide/safari/websites-ibrwe2159f50/mac)). Only from the docs.
- **Button.** Seen: `setBadgeText` and `setTitle` work per tab. `scripting.executeScript` answers with one object per frame, with `result: null` for a script that returns nothing, and adds `error` when the script fails.

## iPhone and iPad

Not included. It would take an iOS app target and an iOS extension target with the same files (the converter can add them with `--rebuild-project`), an app window for iOS that explains where the Settings app has the extensions of Safari, iPhone and iPad pictures, and tests on devices, which need a paid developer account. iOS uploads need Xcode 26 or later. The overlay already has a layout for phones and touch, but the way to the button (Safari's page menu), the on-screen keyboard and the share sheet would need their own checks.
