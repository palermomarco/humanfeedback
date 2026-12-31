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
| Tags (optional) | Leave blank |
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

Save a change to preview it on the page. Click the toolbar button again to see the published version. If the site allows local storage, your proposals stay in this browser on this site. Closing the review discards unfinished edits. After a reload, click the button to resume.

Copy the review as a prompt, download a JSON file or copy a link. The link contains the page’s full address and the entire review. Anyone who has it can read it. To see the proposals on a page without humanfeedback, the recipient needs the extension and must click its button after opening the link.

The extension works on the top page. Firefox blocks extensions on some pages, including browser settings. If a site already runs humanfeedback, the button opens the site's own review tool, which follows that site's settings. If that tool starts while the extension is on the page, even with the review closed, the extension downloads a JSON backup of any saved changes before handing control to the site.

### Version notes

First Firefox release. Review text and images, add page notes and export the review as a prompt, JSON file or link.

## Italiano

### Riepilogo

Proponi correzioni e aggiungi note a una pagina web. Copia un prompt per un agente IA, scarica un file JSON o condividi un link alla revisione.

### Descrizione

Fai clic su humanfeedback nella barra degli strumenti di Firefox per rivedere la pagina aperta. Fai clic su un testo per correggerlo o su un’immagine per lasciare un commento. Puoi anche aggiungere una nota per l’intera pagina.

Salva la modifica per vederla in anteprima. Fai di nuovo clic sul pulsante per tornare alla versione pubblicata. Se il sito consente il salvataggio locale, le proposte restano nei dati del sito in questo browser. Se chiudi la revisione perdi le modifiche che non hai salvato. Dopo aver ricaricato la pagina, fai clic sul pulsante per riprendere.

Puoi copiare la revisione come prompt, scaricare un file JSON o copiare un link. Il link contiene l’indirizzo completo della pagina e tutta la revisione. Chiunque lo riceva può leggerla. Se il sito non usa già humanfeedback, per vedere le proposte sulla pagina serve l’estensione. Dopo aver aperto il link, fai clic sul suo pulsante.

L’estensione agisce sulla pagina principale. Firefox ne impedisce l’uso su alcune pagine, comprese le impostazioni del browser. Se il sito usa già humanfeedback, il pulsante apre lo strumento del sito, che segue le regole del gestore. Se lo strumento del sito si avvia mentre l’estensione è attiva sulla pagina, anche a revisione chiusa, l’estensione scarica le eventuali modifiche salvate in un file JSON prima di lasciare il controllo al sito.

### Note di versione

Prima versione per Firefox. Puoi correggere testi, commentare immagini, aggiungere note alla pagina ed esportare la revisione come prompt, file JSON o link.

## Images

Upload the shared [128 × 128 PNG icon](../src/icons/128.png). Mozilla's [upload validator](https://github.com/mozilla/addons-server/blob/e35b703540c8a9decaa104ac0e767e2e4a991fc2/src/olympia/devhub/views.py#L1014-L1069) accepts PNG and JPEG icons and can require a square of at least 128 px.

Marco should check the screenshot requirements in the live submission form. Mozilla's [public guide recommends 1280 × 800](https://extensionworkshop.com/documentation/develop/create-an-appealing-listing/). The upload validator can require a 4:3 aspect ratio instead. If that rule is active, capture the same views again at 1280 × 960.

Both PNG screenshots are 1280 × 800. They show the actual extension in Firefox 162.0.2 in a temporary profile. The local server served `examples/static-html/index.html` without its module script so the page could not start a second overlay. Use the same images in both locales.

| Image | English caption | Italian caption |
| --- | --- | --- |
| [edit.png](store/edit.png) | Correct the heading and add a comment before saving. | Correggi il titolo e aggiungi un commento prima di salvare. |
| [review.png](store/review.png) | Check the proposed heading and page note, then choose how to share them. | Controlla il titolo proposto e la nota alla pagina, poi scegli come condividerli. |

## Privacy policy

Use the [shared privacy draft](../PRIVACY.md). The localized text below describes the same behavior.

### English

The humanfeedback extension collects and sends no data. It makes no network requests of its own, requires no account and uses no telemetry. It runs on the selected page when you click its button.

Your changes are saved in the reviewed site's local storage in your browser. If you enter your name, it is saved there as you type. The site's scripts can read both. **Clear all** removes the changes and keeps your name. To remove the name too, erase it in the review panel or clear the site's data.

If you enter a name, it appears in the copied prompt, the downloaded JSON file and the review link. The link includes the full page address and the entire review. Anyone with the link can read it. Check the contents before sharing.

Closing a review or undoing an edit restores the page's original markup. Firefox may reload an image or frame from the address supplied by the page.

If the site already runs humanfeedback, the button opens the site's own tool. The site's settings and privacy policy apply to that tool. If it starts while the extension is on the page, even with the review closed, the extension automatically downloads any saved changes as a JSON file for you. It does not send them to the site.

### Italiano

L’estensione humanfeedback non raccoglie né invia dati. Non effettua richieste di rete proprie, non richiede un account e non usa telemetria. Si attiva sulla pagina aperta quando fai clic sul pulsante.

Le modifiche vengono salvate nella memoria locale del sito nel browser. Se inserisci il tuo nome, viene salvato nello stesso spazio mentre lo digiti. Gli script del sito possono leggere sia le modifiche sia il nome. **Cancella tutto** elimina le modifiche e conserva il nome. Per rimuovere anche il nome, cancellalo nel pannello di revisione oppure elimina i dati del sito.

Se inserisci il tuo nome, compare nel prompt copiato, nel file JSON scaricato e nel link alla revisione. Il link contiene l’indirizzo completo della pagina e tutta la revisione. Chiunque abbia il link può leggerla. Controlla il contenuto prima di condividerlo.

Quando chiudi la revisione o annulli una modifica, l’estensione ripristina il codice originale della pagina. Firefox potrebbe ricaricare un’immagine o un frame dall’indirizzo indicato dalla pagina.

Se il sito usa già humanfeedback, il pulsante apre lo strumento del sito. A quello strumento si applicano le impostazioni e l’informativa sulla privacy del sito. Se si avvia mentre l’estensione è attiva sulla pagina, anche a revisione chiusa, l’estensione scarica automaticamente le eventuali modifiche salvate in un file JSON per te. Non le invia al sito.

## Notes for reviewers

No login, service or credentials are needed. Build from the source ZIP root with Node.js 20+ and Info-ZIP 3.0 using `node extension/build.mjs firefox`. See `extension/firefox/README.md` for the build environment and the five dynamic HTML warnings. The build combines the overlay and launcher into a readable isolated content script. All code ships in the package.

Run `node extension/test/pages.mjs 8123` from the source root. Visit `http://localhost:8123/strict`, press the action, edit the heading and save. Add an image comment and a page note. Copy a prompt, download the review or copy a link. In a clean profile with the extension installed, open the link and press the action to load the proposals. On `/own`, the action toggles the page's existing tool. On `/blocked`, the extension ignores the blocked script's endpoint and telemetry attributes.

The extension only processes information locally. The site's scripts can read changes and the optional name in local storage. The name is saved while typing and survives **Clear all** until erased separately or the site's data is cleared. The extension makes no network request of its own. Restoring markup can cause Firefox to reload page resources. Clipboard exports require user action. If the site's overlay starts while the extension is on the page, the extension saves a local JSON backup of any saved changes, even with the review closed. The extension has no server, transmission destination or optional data collection. See Mozilla's [data consent guidance](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/) and [add-on policies](https://extensionworkshop.com/documentation/publish/add-on-policies/).
