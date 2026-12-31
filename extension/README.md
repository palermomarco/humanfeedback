# Browser extension

Runs the humanfeedback overlay on any page after a click on the toolbar button: no script tag needed, and a strict Content-Security-Policy does not block it. Not published in any store yet.

- **First click** starts the overlay in review mode. **Second click** removes it and shows the published page again. Saved changes stay in the browser, a text you are still editing does not.
- If the page runs humanfeedback itself, the button opens and closes the page's own overlay. The two keep their changes apart, so changes made with the extension never reach the site's backend. If the page's overlay starts while the extension's is running, the extension's closes and downloads its saved changes as a file, because the page's overlay does not show them.
- In Chrome, the very first click opens a page that says what the extension reads and saves, and asks for agreement. The [Chrome Web Store](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq/) wants this even though everything stays in the browser. Firefox and Safari do not show it.
- A red `!` on the button means that the browser does not let extensions run on that page (browser pages, extension stores).

## Limits

- **Share links need the extension.** On a site without the script tag, someone who opens a `#review=` link sees the normal page. They need this extension: open the link, then click the button. The overlay says so when it copies or shares a link. The prompt and the file work for anyone.
- Short links (`?review=<id>`) and **Send** need a backend set up by the site's owner. The extension has none. Like the script tag, it removes a `review` parameter from the address when it starts, even if the site uses that name for something else.
- A full page load removes the overlay. Click the button again.
- Closing the review puts back the published markup of a changed element, but not what the page's scripts had attached inside it. Reload the page if something in it stops reacting. The script tag has the same limit.
- If you change a link or bold text and then the paragraph or heading around it, closing the review leaves the first change on the page until you reload it. The script tag has the same limit.
- If the page's own overlay starts after the extension's and opens an editor by itself (you followed one of its changes from another page) on a text you just changed with the extension, that text can stay in the page's overlay until you reload.
- A share link holds the page's full address, private parts included, and its fragment gives way to the review: on a site that keeps its route after the `#`, the link opens the start page.
- Where a site or the browser blocks storage, nothing survives closing the review. The overlay says so when it starts.
- Only the top page is reviewed, not the frames inside it.

## Build and test

```bash
node extension/build.mjs            # all browsers, or: node extension/build.mjs chrome
npm test                            # includes tests/extension.test.ts
node extension/test/pages.mjs 8123  # serves the test pages
```

The build writes `extension/dist/<browser>/` (load it unpacked) and a zip of it. It has no dependencies, minifies nothing and downloads nothing. It needs the `zip` command.

## How it is made

| Path | What it is |
|---|---|
| `build.mjs` | Puts `../src/overlay.js` and `src/launcher.js` in one function (`content.js`), because content scripts are not ES modules. Stops if `overlay.js` no longer has the shape it expects |
| `manifest.base.json` | The manifest for every browser. `<browser>/manifest.json` adds or replaces top-level keys |
| `src/background.js` | On a click, puts `content.js` into the current tab |
| `src/launcher.js` | Starts, stops or hands over to the page's own overlay, and adds to the overlay's texts what differs from the script tag |
| `src/_locales/`, `src/icons/` | Name, description and button text in the overlay's six languages (English is the default), and the icon |
| `test/pages.mjs` | Test pages: plain, strict policy, page with its own overlay, page whose script is blocked |
| `chrome/`, `firefox/`, `safari/` | What belongs to one browser: manifest keys, extra files for its package (`package/`), `check.mjs` (test in the real browser), `README.md`, `listing.md` (store texts), `store/` (store images) |

Rules for every change:

- `content.js` runs in the extension's isolated world, never in the page's own.
- Permissions are `activeTab` and `scripting`, plus `storage` in Chrome for one value: that the user agreed. No host permissions, no content script that runs by itself, no web accessible files.
- No network request of its own and no code from outside the package. The page's `data-review-*` settings are ignored, telemetry included.
- `src/overlay.js` is shared with the script tag. Change it only when the extension cannot work otherwise.
- The version is in `manifest.base.json` and is the same for all browsers. It is separate from the npm version.

### Checks in the real browser

Each `check.mjs` covers this list, or its README says which points were checked by hand or not at all:

1. `/plain` and `/strict`: the click shows the styled overlay in review mode; edit a text and save; add a note to the image; add a page note.
2. Copy prompt: the clipboard holds the prompt. Without clipboard access the text is shown, selected.
3. Download file: the JSON file arrives with the changes.
4. Share: the link is copied, or the share sheet opens. Open the link in a new tab: the page is unchanged. Click the button: the changes appear.
5. Second click: overlay gone, published text back. Third click: the saved changes are back.
6. `/own`: one overlay only, opened and closed by the button.
7. `/blocked`: the overlay starts, and the server receives no request to `/telemetry` or `/endpoint`.
8. A page where scripts are refused: `!` on the button and the explanation in its tooltip.
9. No request to the test server or to the network comes from the extension.
