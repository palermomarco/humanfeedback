// The Chrome Web Store wants a clear agreement inside the extension before it handles any page data, also when
// everything stays in the browser. background.js opens this page until `agreed` is stored.
const text = (key) => chrome.i18n.getMessage(key);

document.documentElement.lang = text('lang');
for (const el of document.querySelectorAll('[data-text]')) el.textContent = text(el.dataset.text);

const button = document.querySelector('button');
button.addEventListener('click', async () => {
  await chrome.storage.local.set({ agreed: true });
  button.hidden = true;
  document.querySelector('[data-text="consentDecline"]').hidden = true;
  const status = document.querySelector('[role="status"]');
  status.textContent = text('consentDone');
  status.focus(); // it was on the button
});
