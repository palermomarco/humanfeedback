// Issue text per language. Flat dot-prefixed keys; `{name}` placeholders.

export type IssueLang = 'en' | 'it';

export const ISSUE_MESSAGES: Record<IssueLang, Record<string, string>> = {
  en: {
    'issue.title': 'Content review — {reviewer} — {date} ({count})',
    'issue.count.one': '{n} change',
    'issue.count.other': '{n} changes',
    'issue.intro': 'Content review submitted by **{reviewer}** from the preview overlay.',
    'issue.page': 'Page: {url}',
    'issue.node': '- Node: {selector} ({tag})',
    'issue.note_node': '- Note on element: {selector} ({tag})',
    'issue.element_note': 'Element note',
    'issue.tag_none': 'n/a',
    'issue.original': '**Original**',
    'issue.proposed': '**Proposed**',
    'issue.comment': '**Comment**',
    'issue.page_note': 'Page note',
    'issue.raw': 'Raw data (JSON)',
    'issue.part': ' — part {part} of {total}',
  },
  it: {
    'issue.title': 'Revisione testi — {reviewer} — {date} ({count})',
    'issue.count.one': '{n} modifica',
    'issue.count.other': '{n} modifiche',
    'issue.intro': "Revisione dei testi inviata da **{reviewer}** dall'overlay di anteprima.",
    'issue.page': 'Pagina: {url}',
    'issue.node': '- Nodo: {selector} ({tag})',
    'issue.note_node': "- Nota sull'elemento: {selector} ({tag})",
    'issue.element_note': "Nota sull'elemento",
    'issue.tag_none': 'n/d',
    'issue.original': '**Originale**',
    'issue.proposed': '**Proposta**',
    'issue.comment': '**Commento**',
    'issue.page_note': 'Nota sulla pagina',
    'issue.raw': 'Dati grezzi (JSON)',
    'issue.part': ' — parte {part} di {total}',
  },
};

export function msg(lang: IssueLang, key: string, vars: Record<string, string | number> = {}): string {
  const text = ISSUE_MESSAGES[lang][key] ?? ISSUE_MESSAGES.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}
