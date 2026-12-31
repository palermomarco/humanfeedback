// The end of content.js: build.mjs puts src/overlay.js above this file in the same function, so its functions are in scope.

// On a site without the script tag, a share link shows nothing to someone who does not have the extension.
// `open` is for the person who gets the link, the others for the reviewer; the rest comes from the overlay's own strings.
const EXTENSION_TEXT = {
  en: {
    needs: 'To see the changes, the other person needs the humanfeedback extension.',
    open: 'You need the humanfeedback browser extension: open the link, then click its button.',
    shortLink: 'The extension cannot load short review links.',
    manual: 'If it is a link, the other person needs the humanfeedback extension to see the changes.',
    noStorage: 'This site does not let the browser save anything. Copy or download your changes before you close the review or leave the page, or they are lost.',
  },
  it: {
    needs: "Per vedere le modifiche, l'altra persona deve avere l'estensione humanfeedback.",
    open: "Serve l'estensione humanfeedback per il browser: apri il link, poi premi il suo pulsante.",
    shortLink: "L'estensione non può caricare i link di revisione brevi.",
    manual: "Se è un link, l'altra persona deve avere l'estensione humanfeedback per vedere le modifiche.",
    noStorage: 'Questo sito non permette al browser di salvare nulla. Copia o scarica le modifiche prima di chiudere la revisione o lasciare la pagina, altrimenti vanno perse.',
  },
  es: {
    needs: 'Para ver los cambios, la otra persona necesita la extensión humanfeedback.',
    open: 'Necesitas la extensión humanfeedback para el navegador: abre el enlace y pulsa su botón.',
    shortLink: 'La extensión no puede cargar enlaces de revisión cortos.',
    manual: 'Si es un enlace, la otra persona necesita la extensión humanfeedback para ver los cambios.',
    noStorage: 'Este sitio no permite que el navegador guarde nada. Copia o descarga tus cambios antes de cerrar la revisión o salir de la página, o se perderán.',
  },
  fr: {
    needs: "Pour voir les modifications, l'autre personne a besoin de l'extension humanfeedback.",
    open: "Il vous faut l'extension de navigateur humanfeedback : ouvrez le lien, puis cliquez sur son bouton.",
    shortLink: "L'extension ne peut pas charger les liens de relecture courts.",
    manual: "S'il s'agit d'un lien, l'autre personne a besoin de l'extension humanfeedback pour voir les modifications.",
    noStorage: "Ce site ne permet pas au navigateur d'enregistrer quoi que ce soit. Copiez ou téléchargez vos modifications avant de fermer la relecture ou de quitter la page, sinon elles seront perdues.",
  },
  de: {
    needs: 'Um die Änderungen zu sehen, braucht die andere Person die Erweiterung humanfeedback.',
    open: 'Sie brauchen die Browser-Erweiterung humanfeedback: Öffnen Sie den Link und klicken Sie auf ihre Schaltfläche.',
    shortLink: 'Die Erweiterung kann keine kurzen Prüfungslinks laden.',
    manual: 'Bei einem Link braucht die andere Person die Erweiterung humanfeedback, um die Änderungen zu sehen.',
    noStorage: 'Auf dieser Website kann der Browser nichts speichern. Kopieren Sie Ihre Änderungen oder laden Sie sie herunter, bevor Sie die Prüfung schließen oder die Seite verlassen. Sonst gehen sie verloren.',
  },
  pt: {
    needs: 'Para ver as alterações, a outra pessoa precisa da extensão humanfeedback.',
    open: 'Você precisa da extensão humanfeedback para o navegador: abra o link e clique no botão dela.',
    shortLink: 'A extensão não consegue carregar links de revisão curtos.',
    manual: 'Se for um link, a outra pessoa precisa da extensão humanfeedback para ver as alterações.',
    noStorage: 'Este site não permite que o navegador salve nada. Copie ou baixe suas alterações antes de fechar a revisão ou sair da página, ou elas serão perdidas.',
  },
};

function extensionMessages(lang, saves) {
  const { needs, open, shortLink, manual, noStorage } = EXTENSION_TEXT[lang];
  const own = MESSAGES[lang];
  return {
    'share.text': `${own['share.text']} ${open}`,
    'status.share_sent': `${own['status.share_sent']} ${needs}`,
    'status.share_copied': `${own['status.share_copied']} ${needs}`,
    'status.link_copied': `${needs} ${own['status.link_copied']}`, // the link follows
    'status.copy_manual': `${own['status.copy_manual']} ${manual}`, // no clipboard, as on every http:// page
    'status.no_endpoint': shortLink,
    ...(saves ? {} : { // these take the place of the warning
      'status.shared_loaded': `${own['status.shared_loaded']} ${noStorage}`,
      'status.share_sent': `${needs} ${noStorage}`, // the overlay's own says that the changes stay saved
    }),
  };
}

// Apart from the page's own overlay: with a backend, that one can send everything under its key by itself.
const EXTENSION_KEY = 'humanfeedback-extension';

let stop = null;
let host = null;

// The Review button of an overlay the page itself runs.
function pageButton() {
  for (const el of document.querySelectorAll('[data-review-host]')) {
    const button = el === host ? null : el.shadowRoot?.querySelector('button[data-review-fab]');
    if (button) return button;
  }
  return null;
}

const isOn = () => document.documentElement.classList.contains('review-on');
const find = (name) => host.shadowRoot.querySelector(`[data-review-${name}]`);

// The page's overlay can start after ours: ours goes, and an open review stays open in the page's.
const watcher = new MutationObserver(() => {
  const own = pageButton();
  if (!own) {
    if (host.isConnected) watch(); // maybe in a new <body>
    else close(); // the page dropped the overlay: stop catching clicks
    return;
  }
  // Not isOn(): the page's overlay sets the same class, and can open by itself.
  const open = [own, find('fab')].some((button) => button.getAttribute('aria-expanded') === 'true');
  if (!find('send').hidden) { // there are changes, and from here on nothing shows them: hand them over as a file
    if (!find('download')) { // it is in the open review only
      document.documentElement.classList.remove('review-on');
      find('fab').click();
    }
    find('download').click();
  }
  close(); // takes the class away, also from the page's overlay
  if (open) own.click();
});

// The page can add its overlay, drop ours or replace its <body>.
function watch() {
  for (const node of [document.documentElement, document.body]) watcher.observe(node, { childList: true });
}

function close() {
  watcher.disconnect();
  stop?.();
  if (stop) restoreUnmarked();
  stop = host = null;
  forgetTexts();
}

// The page's overlay takes the mark off a text of ours that its own change does not expect, and stop() restores marked texts only.
function restoreUnmarked() {
  let storage = null;
  try { storage = localStorage; } catch { /* blocked: the page's overlay has no saved changes either */ }
  for (const rev of readStore(storage, EXTENSION_KEY).revisions) {
    const el = rev.path === win_path(document) ? resolveTarget(document, rev) : null;
    if (el && textOf(el) === normalize(rev.proposed)) restoreOriginal(el);
  }
}

// The page may change its texts before the review opens again.
function forgetTexts() { originalHtml = new WeakMap(); }

function canSave() {
  try {
    localStorage.setItem(`${EXTENSION_KEY}:test`, '1');
    localStorage.removeItem(`${EXTENSION_KEY}:test`);
    return true;
  } catch { return false; }
}

// One click on the toolbar button. A page with its own overlay gets that one opened or closed, never a second one.
function toggle() {
  const own = pageButton();
  const running = host?.isConnected; // a page that rebuilt its <body> dropped the overlay: start again
  close();
  if (own) { own.click(); return; }
  if (running) return;
  const lang = resolveLang(undefined, document.documentElement.getAttribute('lang'));
  const saves = canSave();
  stop = initReview(document, window, {
    endpoint: '',
    telemetry: 'off',
    storageKey: EXTENSION_KEY,
    lang,
    messages: extensionMessages(lang, saves),
  });
  host = pageButton().getRootNode().host; // there was none before, so this one is ours
  if (find('fab').getAttribute('aria-expanded') === 'false') find('fab').click();
  if (!saves) find('status').textContent = EXTENSION_TEXT[lang].noStorage;
  find('fab').addEventListener('click', () => { if (!isOn()) forgetTexts(); });
  watch();
}

globalThis.humanfeedbackToggle = toggle;
toggle();
