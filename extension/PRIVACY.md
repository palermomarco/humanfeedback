# Privacy

The humanfeedback browser extension sends nothing to its developer or to anyone else. It makes no network request of its own, has no account and no telemetry. What it handles stays on your device until you take it out yourself.

- It runs only on the page you are looking at, and only after you click its button.
- In Chrome, the extension also remembers in its own storage that you agreed to this before the first use.
- When you save a change or load a review from a link, the extension saves the page's address and title, the original text, the proposed text and the comments. They are saved in your browser, in the storage of the site you are reviewing (`localStorage`). Your name is saved there too, as you type it, if you enter it. All this stays there until you clear the changes and the name in the review panel, or clear the site's data. The site's own scripts can read that storage.
- Changes, and your name if you entered it, leave your browser only when you copy the prompt, copy or share a link, or download the file. A share link contains the page's full address and the whole review: anyone who has the link can read it.
- If the page's own humanfeedback starts while the extension is on the page, even with its review closed, the extension closes and first saves your changes as a file in your downloads folder. It does not send them to the site.
- Closing a review or undoing a change puts the page's own markup back. If that markup holds an image or a frame, the browser may load it again from the address the page gives, as it did when the page opened.
- If the page already runs humanfeedback itself, the button opens the page's own overlay. That overlay follows the settings of the site's owner, not this document.
