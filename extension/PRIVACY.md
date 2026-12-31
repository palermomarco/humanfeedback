# Privacy

The humanfeedback browser extension collects nothing and sends nothing. It makes no network request, has no account and no telemetry.

- It runs only on the page you are looking at, and only after you click its button.
- In Chrome, the extension also remembers in its own storage that you agreed to this before the first use.
- Your changes are saved in your browser, in the storage of the site you are reviewing (`localStorage`). They stay there until you clear them in the review panel or clear the site's data. The site's own scripts can read that storage.
- Changes leave your browser only when you copy the prompt, copy or share a link, or download the file. A share link contains the page's full address and the whole review: anyone who has the link can read it.
- If the page already runs humanfeedback itself, the button opens the page's own overlay. That overlay follows the settings of the site's owner, not this document.
