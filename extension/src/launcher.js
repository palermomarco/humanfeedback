// The end of content.js: build.mjs puts src/overlay.js above this file in the same function, so its functions are in scope.

// On a site without the script tag, a share link shows nothing to someone who does not have the extension.
// `needs` is for the reviewer, `open` for the person who gets the link; the rest comes from the overlay's own strings.
const EXTENSION_TEXT = {
  en: {
    needs: 'To see the changes, the other person needs the humanfeedback extension.',
    open: 'You need the humanfeedback browser extension: open the link, then click its button.',
    shortLink: 'The extension cannot load short review links.',
  },
  it: {
    needs: "Per vedere le modifiche, l'altra persona deve avere l'estensione humanfeedback.",
    open: "Serve l'estensione humanfeedback per il browser: apri il link, poi premi il suo pulsante.",
    shortLink: "L'estensione non può caricare i link di revisione brevi.",
  },
  es: {
    needs: 'Para ver los cambios, la otra persona necesita la extensión humanfeedback.',
    open: 'Necesitas la extensión humanfeedback para el navegador: abre el enlace y pulsa su botón.',
    shortLink: 'La extensión no puede cargar enlaces de revisión cortos.',
  },
  fr: {
    needs: "Pour voir les modifications, l'autre personne a besoin de l'extension humanfeedback.",
    open: "Il vous faut l'extension de navigateur humanfeedback : ouvrez le lien, puis cliquez sur son bouton.",
    shortLink: "L'extension ne peut pas charger les liens de relecture courts.",
  },
  de: {
    needs: 'Um die Änderungen zu sehen, braucht die andere Person die Erweiterung humanfeedback.',
    open: 'Sie brauchen die Browser-Erweiterung humanfeedback: Öffnen Sie den Link und klicken Sie auf ihre Schaltfläche.',
    shortLink: 'Die Erweiterung kann keine kurzen Prüfungslinks laden.',
  },
  pt: {
    needs: 'Para ver as alterações, a outra pessoa precisa da extensão humanfeedback.',
    open: 'Você precisa da extensão humanfeedback para o navegador: abra o link e clique no botão dela.',
    shortLink: 'A extensão não consegue carregar links de revisão curtos.',
  },
};

function extensionMessages(lang) {
  const { needs, open, shortLink } = EXTENSION_TEXT[lang];
  const own = MESSAGES[lang];
  return {
    'share.text': `${own['share.text']} ${open}`,
    'status.share_sent': `${own['status.share_sent']} ${needs}`,
    'status.share_copied': `${own['status.share_copied']} ${needs}`,
    'status.link_copied': `${needs} ${own['status.link_copied']}`, // the link follows
    'status.no_endpoint': shortLink,
  };
}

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
  stop = initReview(document, window, { endpoint: '', telemetry: 'off', lang, messages: extensionMessages(lang) });
  host = document.querySelector('[data-review-host]');
  const button = host?.shadowRoot.querySelector('[data-review-fab]');
  if (button?.getAttribute('aria-expanded') === 'false') button.click();
}

globalThis.humanfeedbackToggle = toggle;
toggle();
