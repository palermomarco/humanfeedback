// Text-review overlay: load it on preview/dev builds only.
// The reviewer edits blocks in place; revisions live in localStorage and are POSTed to the
// review Worker (see src/worker), which opens a GitHub issue.

export const STORAGE_KEY = 'review-overlay';
export const EDITABLE = 'h1,h2,h3,h4,h5,p,li,dt,dd,summary,blockquote,figcaption,th,td,a,button,label';

// UI strings. Flat dot-prefixed keys; `{name}` placeholders. `en` is the default language.
export const MESSAGES = {
  en: {
    'fab.label': 'Review',
    'fab.label_count': 'Review · {n}',
    'panel.title': 'Text review',
    'panel.reviewer': 'Reviewer name',
    'panel.key': 'Review key',
    'panel.empty': 'No pending changes.',
    'panel.note_suffix': ' (note)',
    'panel.delete': 'Delete',
    'panel.note': 'Page note',
    'panel.note_add': 'Add note',
    'panel.send': 'Send revisions',
    'panel.download': 'Download file',
    'panel.close': 'Close',
    'edit.original': 'Original text',
    'edit.comment': 'Comment (optional)',
    'edit.save': 'Save',
    'edit.cancel': 'Cancel',
    'edit.delete': 'Delete change',
    'status.need_reviewer': 'Enter the reviewer name.',
    'status.nothing': 'No changes to send.',
    'status.no_endpoint': 'Endpoint not configured: use "Download file".',
    'status.sending': 'Sending…',
    'status.sent': 'Sent. Reference: ',
    'status.sent_fallback': 'issue created',
    'error.send_failed': 'Sending failed.',
    'error.origin_not_allowed': 'This page is not allowed to send revisions.',
    'error.invalid_key': 'Invalid review key.',
    'error.too_large': 'Submission too large.',
    'error.invalid_format': 'Invalid format.',
    'error.invalid_payload': 'Invalid data.',
    'error.too_many_revisions': 'Too many changes in one submission.',
    'error.upstream_failed': 'Sending failed, try again later.',
    'error.misconfigured': 'The review service is not configured.',
    'error.not_found': 'Review service not found.',
  },
  it: {
    'fab.label': 'Revisione',
    'fab.label_count': 'Revisione · {n}',
    'panel.title': 'Revisione testi',
    'panel.reviewer': 'Nome revisore',
    'panel.key': 'Chiave di revisione',
    'panel.empty': 'Nessuna modifica in sospeso.',
    'panel.note_suffix': ' (nota)',
    'panel.delete': 'Elimina',
    'panel.note': 'Nota sulla pagina',
    'panel.note_add': 'Aggiungi nota',
    'panel.send': 'Invia revisioni',
    'panel.download': 'Scarica file',
    'panel.close': 'Chiudi',
    'edit.original': 'Testo originale',
    'edit.comment': 'Commento (facoltativo)',
    'edit.save': 'Salva',
    'edit.cancel': 'Annulla',
    'edit.delete': 'Elimina modifica',
    'status.need_reviewer': 'Inserire il nome del revisore.',
    'status.nothing': 'Nessuna modifica da inviare.',
    'status.no_endpoint': 'Endpoint non configurato: usare "Scarica file".',
    'status.sending': 'Invio in corso…',
    'status.sent': 'Inviate. Riferimento: ',
    'status.sent_fallback': 'issue creata',
    'error.send_failed': 'Invio non riuscito.',
    'error.origin_not_allowed': 'Origine non consentita',
    'error.invalid_key': 'Chiave di revisione non valida',
    'error.too_large': 'Invio troppo grande',
    'error.invalid_format': 'Formato non valido',
    'error.invalid_payload': 'Dati non validi',
    'error.too_many_revisions': 'Troppe modifiche in un solo invio',
    'error.upstream_failed': 'Invio non riuscito, riprovate più tardi',
    'error.misconfigured': 'Servizio di revisione non configurato',
    'error.not_found': 'Servizio di revisione non trovato',
  },
};

// explicit option > <html lang> base language > 'en'. Unsupported languages are skipped.
export function resolveLang(explicit, htmlLang) {
  for (const candidate of [explicit, htmlLang]) {
    const base = String(candidate ?? '').trim().toLowerCase().split('-')[0];
    if (Object.hasOwn(MESSAGES, base)) return base;
  }
  return 'en';
}

// `messages` is the merged string table for the resolved language; falls back to English, never to a raw key if English has it.
export function t(messages, key, vars = {}) {
  const text = messages?.[key] ?? MESSAGES.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

function normalize(text) {
  return String(text ?? '').trim().replace(/\s+/g, ' ');
}

function textOf(el) {
  return normalize(el.innerText ?? el.textContent ?? '');
}

export function cssPath(el) {
  const steps = [];
  let node = el;
  while (node && node.nodeType === 1 && node.tagName !== 'HTML') {
    if (node.id) {
      steps.unshift(`#${CSS.escape(node.id)}`);
      break;
    }
    if (node.tagName === 'BODY') { steps.unshift('body'); break; }
    let nth = 1;
    for (let sib = node.previousElementSibling; sib; sib = sib.previousElementSibling) {
      if (sib.tagName === node.tagName) nth += 1;
    }
    steps.unshift(`${node.tagName.toLowerCase()}:nth-of-type(${nth})`);
    node = node.parentElement;
  }
  return steps.join(' > ');
}

export function sectionOf(el) {
  if (/^H[1-3]$/.test(el.tagName)) return textOf(el).slice(0, 80);
  // Nearest preceding h1-h3 in document order.
  const all = el.ownerDocument.querySelectorAll('h1,h2,h3');
  let found = '';
  for (const heading of all) {
    const rel = heading.compareDocumentPosition(el);
    if (rel & Node.DOCUMENT_POSITION_PRECEDING) break; // heading after el
    if (rel & (Node.DOCUMENT_POSITION_FOLLOWING | Node.DOCUMENT_POSITION_CONTAINED_BY)) {
      found = textOf(heading);
    }
  }
  return found.slice(0, 80);
}

export function readStore(storage, key = STORAGE_KEY) {
  try {
    const value = JSON.parse(storage.getItem(key));
    return {
      reviewer: typeof value?.reviewer === 'string' ? value.reviewer : '',
      key: typeof value?.key === 'string' ? value.key : '',
      revisions: Array.isArray(value?.revisions) ? value.revisions : [],
    };
  } catch {
    return { reviewer: '', key: '', revisions: [] };
  }
}

export function writeStore(storage, state, key = STORAGE_KEY) {
  storage.setItem(key, JSON.stringify({
    reviewer: state.reviewer ?? '',
    key: state.key ?? '',
    revisions: state.revisions ?? [],
  }));
}

// `?review_key=XYZ` on the URL stores the access key and is stripped without a reload.
export function captureKey(win, state, param = 'review_key') {
  const url = new URL(win.location.href);
  const value = url.searchParams.get(param);
  if (!value) return false;
  state.key = value;
  url.searchParams.delete(param);
  win.history.replaceState(null, '', url.pathname + url.search + url.hash);
  return true;
}

// Element → innerHTML at page load, captured before the first edit so
// cancel/delete can restore inline markup (links, strong) instead of text.
const originalHtml = new WeakMap();

// Re-apply saved edits for this page when the stored original still matches.
export function applyRevisions(doc, state) {
  const applied = [];
  for (const rev of state.revisions) {
    if (rev.path !== win_path(doc) || !rev.selector) continue;
    const el = doc.querySelector(rev.selector);
    if (!el || textOf(el) !== rev.original) continue;
    if (!originalHtml.has(el)) originalHtml.set(el, el.innerHTML);
    el.textContent = rev.proposed;
    el.setAttribute('data-review-edited', '');
    applied.push(rev);
  }
  return applied;
}

function win_path(doc) {
  return doc.location?.pathname ?? doc.defaultView?.location?.pathname ?? '';
}

let revisionSeq = 0;
function newId() {
  return `r${Date.now().toString(36)}${(revisionSeq += 1).toString(36)}`;
}

// Upsert a revision for an element. `original` is the text captured before the
// edit; falls back to the element's current text. Returns the stored revision
// or null when the text is unchanged and the comment is empty.
export function saveRevision(doc, state, el, { original, proposed, comment }) {
  const selector = cssPath(el);
  const path = win_path(doc);
  const existing = state.revisions.find((rev) => rev.path === path && rev.selector === selector);
  original = normalize(original ?? existing?.original ?? textOf(el));
  proposed = normalize(proposed);
  comment = normalize(comment);
  if (proposed === original && !comment) {
    if (existing) state.revisions = state.revisions.filter((rev) => rev !== existing);
    el.removeAttribute('data-review-edited');
    return null;
  }
  const rev = {
    id: existing?.id ?? newId(),
    path,
    pageTitle: doc.title ?? '',
    selector,
    section: sectionOf(el),
    tag: el.tagName.toLowerCase(),
    original,
    proposed,
    comment,
    ts: Date.now(),
  };
  if (existing) Object.assign(existing, rev);
  else state.revisions.push(rev);
  el.setAttribute('data-review-edited', '');
  return rev;
}

export function pageNote(doc, state, comment) {
  const rev = {
    id: newId(),
    path: win_path(doc),
    pageTitle: doc.title ?? '',
    selector: null,
    section: '',
    tag: '',
    original: '',
    proposed: '',
    comment: normalize(comment),
    ts: Date.now(),
  };
  state.revisions.push(rev);
  return rev;
}

export function buildPayload(state) {
  return { reviewer: state.reviewer, revisions: state.revisions };
}

// POST the payload to the Worker. Returns the parsed body on 201, throws Error otherwise.
export async function sendRevisions(endpoint, state, fetchImpl) {
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Review-Key': state.key },
    body: JSON.stringify(buildPayload(state)),
  });
  let data = null;
  try { data = await response.json(); } catch { data = null; }
  if (response.status === 201) return data ?? {};
  const error = new Error(data?.error ?? `Send failed (${response.status})`);
  error.status = response.status;
  error.code = typeof data?.code === 'string' ? data.code : undefined;
  throw error;
}

const STYLES = `
[data-review-fab] { position: fixed; left: 1rem; bottom: 1rem; z-index: 800; padding: 0.5rem 1rem;
  background: var(--review-accent, #b3261e); color: var(--review-accent-ink, #ffffff); border: 0; border-radius: var(--review-radius, 4px);
  font-family: var(--review-font, system-ui, sans-serif); font-size: 0.875rem; cursor: pointer; }
[data-review-ui] { font-family: var(--review-font, system-ui, sans-serif); }
.review-on :is(${EDITABLE}):hover { outline: 2px dashed var(--review-accent, #b3261e); outline-offset: 2px; }
.review-on [data-review-ui] :is(${EDITABLE}):hover { outline: none; }
.review-on [data-review-edited] { outline: 2px solid var(--review-accent, #b3261e) !important; outline-offset: 2px; }
[data-review-edit-panel] { position: fixed; z-index: 810; width: min(22rem, calc(100vw - 2rem));
  background: var(--review-bg, #ffffff); border: 1px solid var(--review-line, #d0d0d0); border-radius: var(--review-radius, 4px);
  padding: 0.75rem; display: grid; gap: 0.5rem; color: var(--review-ink, #1a1a1a); font-size: 0.875rem; }
[data-review-edit-panel] details { font-size: 0.8rem; color: var(--review-ink, #1a1a1a); }
[data-review-edit-panel] details p { white-space: pre-wrap; margin: 0.25rem 0 0; }
[data-review-edit-panel] textarea, [data-review-main-panel] textarea,
[data-review-main-panel] input { width: 100%; box-sizing: border-box; padding: 0.4rem;
  border: 1px solid var(--review-line, #d0d0d0); border-radius: var(--review-radius, 4px); background: var(--review-surface, #ffffff);
  color: var(--review-ink, #1a1a1a); font: inherit; }
[data-review-panel-actions] { display: flex; gap: 0.5rem; flex-wrap: wrap; }
[data-review-ui] button { padding: 0.4rem 0.8rem; border: 1px solid var(--review-line, #d0d0d0);
  border-radius: var(--review-radius, 4px); background: var(--review-accent, #b3261e); color: var(--review-accent-ink, #ffffff);
  font: inherit; cursor: pointer; }
[data-review-ui] button[data-review-quiet] { background: transparent; color: var(--review-ink, #1a1a1a); }
[data-review-ui] button[disabled] { opacity: 0.6; cursor: default; }
[data-review-main-panel] { position: fixed; z-index: 810; left: 1rem; bottom: 4rem;
  width: min(26rem, calc(100vw - 2rem)); max-height: 70vh; overflow: auto;
  background: var(--review-bg, #ffffff); border: 1px solid var(--review-line, #d0d0d0); border-radius: var(--review-radius, 4px);
  padding: 1rem; display: grid; gap: 0.75rem; color: var(--review-ink, #1a1a1a); font-size: 0.875rem; }
[data-review-main-panel] h2 { font-size: 1rem; margin: 0; }
[data-review-group] { border-top: 1px solid var(--review-line, #d0d0d0); padding-top: 0.5rem; }
[data-review-group] > strong { display: block; margin-bottom: 0.25rem; }
[data-review-item] { display: flex; gap: 0.5rem; align-items: baseline; padding: 0.2rem 0; }
[data-review-item] > span { flex: 1; min-width: 0; }
[data-review-status] { font-size: 0.85rem; }
[data-review-ui] label { display: grid; gap: 0.25rem; font-size: 0.8rem; }
`;

function panelNear(rect, win) {
  const panel = win.document.createElement('div');
  panel.setAttribute('data-review-ui', '');
  panel.setAttribute('data-review-edit-panel', '');
  const top = Math.min(rect.bottom + 8, win.innerHeight - 320);
  const left = Math.min(Math.max(rect.left, 8), Math.max(8, win.innerWidth - 368));
  panel.style.top = `${Math.max(8, top)}px`;
  panel.style.left = `${left}px`;
  return panel;
}

function setEditable(el, on) {
  if (!on) { el.removeAttribute('contenteditable'); return; }
  try {
    el.setAttribute('contenteditable', 'plaintext-only');
    if (el.getAttribute('contenteditable') !== 'plaintext-only') throw new Error('unsupported');
    el.addEventListener('paste', (event) => {
      event.preventDefault();
      const text = event.clipboardData?.getData('text/plain') ?? '';
      el.ownerDocument.execCommand?.('insertText', false, text);
    });
  } catch {
    el.setAttribute('contenteditable', 'true');
    el.addEventListener('paste', (event) => {
      event.preventDefault();
      const text = event.clipboardData?.getData('text/plain') ?? '';
      el.ownerDocument.execCommand?.('insertText', false, text);
    });
  }
}

function openEditPanel(doc, win, state, el, persist, refreshFab, cfg) {
  closeEditPanel(doc);
  const original = state.revisions.find(
    (rev) => rev.path === win_path(doc) && rev.selector === cssPath(el),
  )?.original ?? textOf(el);
  const panel = panelNear(el.getBoundingClientRect(), win);
  panel.innerHTML = `
    <details><summary>${escapeHtml(cfg.tr('edit.original'))}</summary><p data-review-orig></p></details>
    <label>${escapeHtml(cfg.tr('edit.comment'))}<textarea data-review-comment rows="2"></textarea></label>
    <div data-review-panel-actions>
      <button type="button" data-review-save>${escapeHtml(cfg.tr('edit.save'))}</button>
      <button type="button" data-review-cancel data-review-quiet>${escapeHtml(cfg.tr('edit.cancel'))}</button>
      <button type="button" data-review-delete data-review-quiet hidden>${escapeHtml(cfg.tr('edit.delete'))}</button>
    </div>`;
  panel.querySelector('[data-review-orig]').textContent = original;
  const commentField = panel.querySelector('[data-review-comment]');
  const existing = state.revisions.find(
    (rev) => rev.path === win_path(doc) && rev.selector === cssPath(el),
  );
  if (existing) {
    commentField.value = existing.comment ?? '';
    panel.querySelector('[data-review-delete]').hidden = false;
  }
  if (!originalHtml.has(el)) originalHtml.set(el, el.innerHTML);
  const snapshot = el.innerHTML;
  doc.body.appendChild(panel);
  setEditable(el, true);
  el.focus();

  const close = () => { setEditable(el, false); panel.remove(); };
  const restoreSnapshot = () => { el.innerHTML = snapshot; };
  panel.querySelector('[data-review-save]').addEventListener('click', () => {
    saveRevision(doc, state, el, { original, proposed: textOf(el), comment: commentField.value });
    persist();
    refreshFab();
    close();
  });
  panel.querySelector('[data-review-cancel]').addEventListener('click', () => {
    restoreSnapshot();
    close();
  });
  panel.querySelector('[data-review-delete]').addEventListener('click', () => {
    state.revisions = state.revisions.filter((rev) => rev !== existing);
    el.innerHTML = originalHtml.get(el) ?? snapshot;
    el.removeAttribute('data-review-edited');
    persist();
    refreshFab();
    close();
  });
  if (el.__reviewKeydown) el.removeEventListener('keydown', el.__reviewKeydown);
  el.__reviewKeydown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      restoreSnapshot();
      close();
    } else if (event.key === 'Enter' && /^(H[1-5]|BUTTON|A|SUMMARY|LABEL|TH|DT|DD)$/.test(el.tagName)) {
      event.preventDefault();
      panel.querySelector('[data-review-save]').click();
    }
  };
  el.addEventListener('keydown', el.__reviewKeydown);
}

function closeEditPanel(doc) {
  doc.querySelectorAll('[data-review-edit-panel]').forEach((panel) => panel.remove());
  doc.querySelectorAll('[contenteditable]').forEach((el) => setEditable(el, false));
}

function renderMainPanel(doc, win, state, persist, refreshFab, cfg) {
  doc.querySelectorAll('[data-review-main-panel]').forEach((panel) => panel.remove());
  const panel = doc.createElement('div');
  panel.setAttribute('data-review-ui', '');
  panel.setAttribute('data-review-main-panel', '');

  const groups = new Map();
  for (const rev of state.revisions) {
    if (!groups.has(rev.path)) groups.set(rev.path, []);
    groups.get(rev.path).push(rev);
  }
  const items = [...groups.entries()].map(([path, revs]) => `
    <div data-review-group><strong><a href="${escapeHtml(path)}">${escapeHtml(path)}</a></strong>
      ${revs.map((rev) => `
        <div data-review-item>
          <span>${rev.selector ? `${escapeHtml(rev.section || rev.tag)} — ` : ''}${escapeHtml((rev.proposed || rev.comment || '').slice(0, 60))}${rev.selector ? '' : escapeHtml(cfg.tr('panel.note_suffix'))}</span>
          <button type="button" data-review-quiet data-review-del="${escapeHtml(rev.id)}">${escapeHtml(cfg.tr('panel.delete'))}</button>
        </div>`).join('')}
    </div>`).join('');

  panel.innerHTML = `
    <h2>${escapeHtml(cfg.tr('panel.title'))}</h2>
    <label>${escapeHtml(cfg.tr('panel.reviewer'))}<input type="text" data-review-reviewer value="${escapeHtml(state.reviewer)}" /></label>
    ${state.key ? '' : `<label>${escapeHtml(cfg.tr('panel.key'))}<input type="password" data-review-key /></label>`}
    ${state.revisions.length ? items : `<p>${escapeHtml(cfg.tr('panel.empty'))}</p>`}
    <div data-review-panel-actions>
      <button type="button" data-review-note data-review-quiet>${escapeHtml(cfg.tr('panel.note'))}</button>
      <button type="button" data-review-send>${escapeHtml(cfg.tr('panel.send'))}</button>
      <button type="button" data-review-download data-review-quiet>${escapeHtml(cfg.tr('panel.download'))}</button>
      <button type="button" data-review-close data-review-quiet>${escapeHtml(cfg.tr('panel.close'))}</button>
    </div>
    <div data-review-status role="status"></div>`;
  doc.body.appendChild(panel);

  const status = panel.querySelector('[data-review-status]');
  panel.querySelector('[data-review-reviewer]').addEventListener('input', (event) => {
    state.reviewer = event.target.value;
    persist();
  });
  panel.querySelector('[data-review-key]')?.addEventListener('input', (event) => {
    state.key = event.target.value;
    persist();
  });
  panel.querySelectorAll('[data-review-del]').forEach((button) => {
    button.addEventListener('click', () => {
      const removed = state.revisions.find((rev) => rev.id === button.dataset.reviewDel);
      state.revisions = state.revisions.filter((rev) => rev !== removed);
      if (removed?.path === win_path(doc) && removed.selector) {
        const el = doc.querySelector(removed.selector);
        if (el && originalHtml.has(el)) {
          el.innerHTML = originalHtml.get(el);
          el.removeAttribute('data-review-edited');
        }
      }
      persist();
      refreshFab();
      renderMainPanel(doc, win, state, persist, refreshFab, cfg);
    });
  });
  panel.querySelector('[data-review-note]').addEventListener('click', () => {
    const input = doc.createElement('textarea');
    input.setAttribute('data-review-note-input', '');
    input.placeholder = cfg.tr('panel.note');
    input.rows = 2;
    const wrap = doc.createElement('div');
    wrap.appendChild(input);
    const add = doc.createElement('button');
    add.type = 'button';
    add.textContent = cfg.tr('panel.note_add');
    add.addEventListener('click', () => {
      if (normalize(input.value)) {
        pageNote(doc, state, input.value);
        persist();
        refreshFab();
        renderMainPanel(doc, win, state, persist, refreshFab, cfg);
      }
    });
    wrap.appendChild(add);
    panel.insertBefore(wrap, status);
    input.focus();
  });
  panel.querySelector('[data-review-download]').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(buildPayload(state), null, 2)], { type: 'application/json' });
    const a = doc.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `review-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  const sendButton = panel.querySelector('[data-review-send]');
  sendButton.addEventListener('click', async () => {
    if (!state.reviewer.trim()) { status.textContent = cfg.tr('status.need_reviewer'); return; }
    if (!state.revisions.length) { status.textContent = cfg.tr('status.nothing'); return; }
    if (!cfg.endpoint) { status.textContent = cfg.tr('status.no_endpoint'); return; }
    sendButton.disabled = true;
    status.textContent = cfg.tr('status.sending');
    try {
      const data = await sendRevisions(cfg.endpoint, state, win.fetch.bind(win));
      state.revisions = [];
      persist();
      refreshFab();
      renderMainPanel(doc, win, state, persist, refreshFab, cfg);
      const fresh = doc.querySelector('[data-review-main-panel] [data-review-status]');
      if (fresh) {
        fresh.textContent = cfg.tr('status.sent');
        const link = doc.createElement('a');
        link.href = data.url ?? '';
        link.textContent = data.url || cfg.tr('status.sent_fallback');
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        fresh.appendChild(link);
      }
    } catch (error) {
      if (error?.status === 401) {
        // Wrong or expired key: drop it so the key field comes back.
        state.key = '';
        persist();
        renderMainPanel(doc, win, state, persist, refreshFab, cfg);
        const fresh = doc.querySelector('[data-review-main-panel] [data-review-status]');
        if (fresh) fresh.textContent = errorText(cfg, error);
      } else {
        status.textContent = errorText(cfg, error);
      }
    } finally {
      sendButton.disabled = false;
    }
  });
  panel.querySelector('[data-review-close]').addEventListener('click', () => panel.remove());
}

// Localized text for a send failure. Server text is never shown; unknown codes fall back to the generic message.
function errorText(cfg, error) {
  const key = `error.${error?.code}`;
  return cfg.tr(error?.code && Object.hasOwn(cfg.messages, key) ? key : 'error.send_failed');
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
}

let cleanupReview = null;

export function initReview(doc, win = doc.defaultView ?? globalThis.window, options = {}) {
  if (!doc?.body) return;
  cleanupReview?.();
  cleanupReview = null;
  // Each option falls back to a data attribute on the <script data-review-endpoint> tag, then to a default.
  const script = doc.querySelector('script[data-review-endpoint]');
  const attr = (name) => script?.getAttribute(`data-review-${name}`) ?? undefined;
  const lang = resolveLang(options.lang ?? attr('lang'), doc.documentElement.getAttribute('lang'));
  const messages = { ...MESSAGES[lang], ...options.messages };
  const cfg = {
    endpoint: options.endpoint ?? attr('endpoint') ?? '',
    keyParam: options.keyParam || attr('key-param') || 'review_key',
    storageKey: options.storageKey || attr('storage-key') || STORAGE_KEY,
    messages,
    tr: (key, vars) => t(messages, key, vars),
  };
  const state = readStore(win.localStorage, cfg.storageKey);
  const hadKey = captureKey(win, state, cfg.keyParam);
  const persist = () => writeStore(win.localStorage, state, cfg.storageKey);
  if (hadKey) persist();
  applyRevisions(doc, state);

  const style = doc.createElement('style');
  style.setAttribute('data-review-ui', '');
  style.textContent = STYLES;
  doc.head.appendChild(style);

  const fab = doc.createElement('button');
  fab.type = 'button';
  fab.setAttribute('data-review-ui', '');
  fab.setAttribute('data-review-fab', '');
  doc.body.appendChild(fab);

  const refreshFab = () => {
    const n = state.revisions.length;
    fab.textContent = n ? cfg.tr('fab.label_count', { n }) : cfg.tr('fab.label');
  };
  refreshFab();

  const setMode = (on) => {
    doc.documentElement.classList.toggle('review-on', on);
    fab.setAttribute('aria-pressed', String(on));
  };

  fab.addEventListener('click', () => {
    const on = !doc.documentElement.classList.contains('review-on');
    setMode(on);
    if (on) renderMainPanel(doc, win, state, persist, refreshFab, cfg);
    else {
      doc.querySelectorAll('[data-review-main-panel]').forEach((panel) => panel.remove());
      closeEditPanel(doc);
    }
  });

  const onClickCapture = (event) => {
    if (!doc.documentElement.classList.contains('review-on')) return;
    // Click inside the block being edited: move the caret, never navigate or reopen.
    if (event.target?.closest?.('[contenteditable]')) {
      event.preventDefault();
      return;
    }
    const el = event.target?.closest?.(EDITABLE);
    if (!el || el.closest('[data-review-ui]')) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    openEditPanel(doc, win, state, el, persist, refreshFab, cfg);
  };
  doc.addEventListener('click', onClickCapture, true);

  cleanupReview = () => {
    doc.removeEventListener('click', onClickCapture, true);
    fab.remove();
    style.remove();
    doc.querySelectorAll('[data-review-main-panel], [data-review-edit-panel]').forEach((n) => n.remove());
    doc.documentElement.classList.remove('review-on');
  };
}

if (typeof document !== 'undefined') initReview(document, window);
