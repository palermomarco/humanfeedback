// The end of content.js: build.mjs puts src/overlay.js above this file in the same function, so its functions are in scope.

// On a site without the script tag, a share link shows nothing to someone who does not have the extension.
const EXTENSION_MESSAGES = {
  en: {
    'share.text': 'Proposed changes for this page. To see them, open the link and click the button of the humanfeedback browser extension.',
    'status.share_sent': 'Link shared. To see the changes, the other person needs the humanfeedback extension. Your changes stay saved on this device.',
    'status.share_copied': 'Link copied. To see the changes, the other person needs the humanfeedback extension. "Copy prompt for agent" and "Download file" work for anyone.',
    'status.link_copied': 'Link copied. To see the changes, the other person needs the humanfeedback extension: ',
    'status.no_endpoint': 'The address has a "review" parameter, but the extension cannot load short review links.',
  },
  it: {
    'share.text': 'Modifiche proposte per questa pagina. Per vederle, apri il link e premi il pulsante dell\'estensione humanfeedback nel browser.',
    'status.share_sent': 'Link condiviso. Per vedere le modifiche, l\'altra persona deve avere l\'estensione humanfeedback. Le modifiche restano salvate su questo dispositivo.',
    'status.share_copied': 'Link copiato. Per vedere le modifiche, l\'altra persona deve avere l\'estensione humanfeedback. "Copia prompt per l\'agente" e "Scarica file" funzionano per tutti.',
    'status.link_copied': 'Link copiato. Per vedere le modifiche, l\'altra persona deve avere l\'estensione humanfeedback: ',
    'status.no_endpoint': 'L\'indirizzo contiene un parametro "review", ma l\'estensione non può caricare i link di revisione brevi.',
  },
};

let stop = null;
let host = null;

// The Review button of an overlay the page itself runs. Up to version 0.3 it was not in a shadow root.
function pageButton() {
  for (const el of document.querySelectorAll('[data-review-host], [data-review-fab]')) {
    if (el === host) continue;
    const button = el.matches('[data-review-fab]') ? el : el.shadowRoot?.querySelector('[data-review-fab]');
    if (button) return button;
  }
  return null;
}

// One click on the toolbar button. A page with its own overlay gets that one opened or closed, never a second one.
function toggle() {
  const own = pageButton();
  const running = host?.isConnected; // a page that rebuilt its <body> dropped the overlay: start again
  stop?.();
  stop = host = null;
  if (own) { own.click(); return; }
  if (running) return;
  const lang = resolveLang(undefined, document.documentElement.getAttribute('lang'));
  stop = initReview(document, window, { endpoint: '', telemetry: 'off', lang, messages: EXTENSION_MESSAGES[lang] });
  host = document.querySelector('[data-review-host]');
  const button = host?.shadowRoot.querySelector('[data-review-fab]');
  if (button?.getAttribute('aria-expanded') === 'false') button.click();
}

globalThis.humanfeedbackToggle = toggle;
toggle();
