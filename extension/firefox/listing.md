# Firefox Add-ons listing draft

Use the [submission guide](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/) and [Developer Hub](https://addons.mozilla.org/developers/). The field names may vary with the [new dashboard](https://blog.mozilla.org/addons/2026/11/20/unveiling-the-all-new-firefox-add-on-developer-hub/).

| Field | Draft |
| --- | --- |
| Distribution | On this site (listed on addons.mozilla.org) |
| Type and platform | Extension for Firefox desktop, all desktop operating systems, minimum 153.0. No Android |
| Name in all locales | humanfeedback |
| Preferred URL slug | `humanfeedback`, subject to availability |
| Version | 0.1.0 |
| Package languages | English (default), Italian, Spanish, French, German and Brazilian Portuguese (`pt_BR`) |
| Category | Web Development. Leave the second category empty |
| Homepage | https://github.com/palermomarco/humanfeedback |
| Support email | Marco fills this in |
| Support website | Marco fills this in |
| License | MIT, as in the packaged LICENSE |
| Experimental | No |
| Requires payment, additional services, software or hardware | No |
| End-user license agreement | No separate agreement |
| Source upload | Yes. Use the [separate source archive and instructions](README.md#build-and-reproduce-the-upload) |
| Privacy policy | Include the text below |
| Data collection | None required, none optional. No analytics, account, advertising, tracking or remote processing by the extension |
| Permissions | `activeTab` grants access to the selected tab after a click. `scripting` runs the packaged overlay there. No host permissions |

## Localized listing fields

On first upload, AMO [reads the manifest name and uses its description as the summary](https://github.com/mozilla/addons-server/blob/e35b703540c8a9decaa104ac0e767e2e4a991fc2/src/olympia/files/utils.py#L415-L424). It [resolves these fields for each supported locale](https://github.com/mozilla/addons-server/blob/e35b703540c8a9decaa104ac0e767e2e4a991fc2/src/olympia/addons/models.py#L996-L1056) from the packaged [messages files](https://github.com/mozilla/addons-server/blob/e35b703540c8a9decaa104ac0e767e2e4a991fc2/src/olympia/files/utils.py#L1124-L1164). Check the imported values in the submission form. Spanish, French, German and Brazilian Portuguese names and summaries should already be present. Keep the imported values or edit them in AMO. The English and Italian summaries below are suggested replacements.

Enter the long descriptions and screenshot captions separately. This draft provides those in English and Italian only. Import behavior was checked against Mozilla's server code without uploading the extension.

## English (US)

### Summary

Suggest text changes and add notes to a web page. Copy a prompt for an AI agent, download a JSON file or share a review link.

### Description

Click humanfeedback in the Firefox toolbar to review the current page. Click text to propose a correction, click an image to leave a comment, or add a note for the whole page.

Save a change to preview it on the page. Click the toolbar button again to see the published version. Your proposals stay in this browser on this site. Closing the review discards unfinished edits. After a reload, click the button to resume.

Copy the review as a prompt, download a JSON file or copy a link. The link contains the review. Anyone who has it can read it. To see the proposals on a page without humanfeedback, the recipient needs the extension and must click its button after opening the link.

The extension works on the top page. Firefox blocks extensions on some pages, including browser settings. If a site already runs humanfeedback, the button opens the site's own review tool, which follows that site's settings.

### Version notes

First Firefox release. Review text and images, add page notes and export the review as a prompt, JSON file or link.

## Italiano

### Riepilogo

Proponi correzioni e aggiungi note a una pagina web. Copia un prompt per un agente IA, scarica un file JSON o condividi un link alla revisione.

### Descrizione

Fai clic su humanfeedback nella barra degli strumenti di Firefox per rivedere la pagina aperta. Fai clic su un testo per correggerlo o su un’immagine per lasciare un commento. Puoi anche aggiungere una nota per l’intera pagina.

Salva la modifica per vederla in anteprima. Fai di nuovo clic sul pulsante per tornare alla versione pubblicata. Le proposte restano in questo browser, nei dati del sito. Se chiudi la revisione perdi le modifiche che non hai salvato. Dopo aver ricaricato la pagina, fai clic sul pulsante per riprendere.

Puoi copiare la revisione come prompt, scaricare un file JSON o copiare un link. Il link contiene la revisione e chiunque lo riceva può leggerla. Se il sito non usa già humanfeedback, per vedere le proposte sulla pagina serve l’estensione. Dopo aver aperto il link, fai clic sul suo pulsante.

L’estensione agisce sulla pagina principale. Firefox ne impedisce l’uso su alcune pagine, comprese le impostazioni del browser. Se il sito usa già humanfeedback, il pulsante apre lo strumento del sito, che segue le regole del gestore.

### Note di versione

Prima versione per Firefox. Puoi correggere testi, commentare immagini, aggiungere note alla pagina ed esportare la revisione come prompt, file JSON o link.

## Images

Mozilla [recommends 1280 × 800 screenshots](https://extensionworkshop.com/documentation/develop/create-an-appealing-listing/) and describes 32 × 32 and 64 × 64 icons or a vector icon. Use the shared [SVG](../src/icons/icon.svg) or [32 × 32 PNG](../src/icons/32.png). The package also contains 16, 48 and 128 px PNGs.

Both PNG screenshots are 1280 × 800. They show the actual extension in Firefox 162.0.2 in a temporary profile. The local server served `examples/static-html/index.html` without its module script so the page could not start a second overlay. Use the same images in both locales.

| Image | English caption | Italian caption |
| --- | --- | --- |
| [edit.png](store/edit.png) | Correct the heading and add a comment before saving. | Correggi il titolo e aggiungi un commento prima di salvare. |
| [review.png](store/review.png) | Check the proposed heading and page note, then choose how to share them. | Controlla il titolo proposto e la nota alla pagina, poi scegli come condividerli. |

## Privacy policy

Use the [shared privacy draft](../PRIVACY.md). The localized text below describes the same behavior.

### English

The humanfeedback extension makes no network requests and collects no data. It has no accounts or telemetry. It runs on the selected page when you click its button.

Saved proposals and notes are stored in the reviewed site's local storage in your browser. The site's scripts can read them. Remove them in the review panel or clear the site's data.

You choose whether to copy a prompt, download a file, or copy or share a link. Anyone with a review link can read the entire review. Check the contents before sharing.

If the site already runs humanfeedback, the button opens the site's own tool. The site's settings and privacy policy apply to that tool.

### Italiano

L’estensione humanfeedback non invia richieste di rete e non raccoglie dati. Non richiede un account e non usa telemetria. Si attiva sulla pagina aperta quando fai clic sul pulsante.

Le proposte e le note salvate restano nella memoria locale del sito nel browser. Gli script del sito possono leggerle. Puoi eliminarle dal pannello di revisione o cancellando i dati del sito.

Scegli tu se copiare un prompt, scaricare un file, copiare o condividere un link. Chiunque abbia il link può leggere l’intera revisione. Controlla il contenuto prima di condividerlo.

Se il sito usa già humanfeedback, il pulsante apre lo strumento del sito. A quello strumento si applicano le impostazioni e l’informativa sulla privacy del sito.

## Notes for reviewers

No login, service or credentials are needed. Build from the source ZIP root with Node.js 20+ and Info-ZIP 3.0 using `node extension/build.mjs firefox`. See `extension/firefox/README.md` for the build environment and the five dynamic HTML warnings. The build combines the overlay and launcher into a readable isolated content script. All code ships in the package.

Run `node extension/test/pages.mjs 8123` from the source root. Visit `http://localhost:8123/strict`, press the action, edit the heading and save. Add an image comment and a page note. Copy a prompt, download the review or copy a link. In a clean profile with the extension installed, open the link and press the action to load the proposals. On `/own`, the action toggles the page's existing tool. On `/blocked`, the extension ignores the blocked script's endpoint and telemetry attributes.

The extension only processes information locally. It writes site-local drafts. Clipboard and JSON exports require user action. The extension has no server, transmission destination or optional data collection. See Mozilla's [data consent guidance](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/) and [add-on policies](https://extensionworkshop.com/documentation/publish/add-on-policies/).
