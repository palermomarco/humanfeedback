# Chrome Web Store listing draft

## Store fields

| Field | Entry |
| --- | --- |
| Name | humanfeedback |
| [Category](https://developer.chrome.com/docs/webstore/best-practices#choose_your_extensions_category_well) | Developer Tools. The review maps proposed edits to page paths and CSS selectors so a web developer can find and update the source. |
| Homepage | https://github.com/palermomarco/humanfeedback |
| Publisher contact | Marco fills this in |
| Support URL | Marco fills this in |
| Privacy policy URL | Marco fills this in |
| Store icon | [128 × 128 PNG](../src/icons/128.png) |
| Global screenshot | [1280 × 800 PNG](store/screenshot-1280x800.png) showing a saved correction and a page note |
| Mature content | No |

The [manifest description](https://developer.chrome.com/docs/extensions/reference/manifest/description) supplies the short description through `__MSG_description__`. Use the packaged `description.message` in each [locale](../src/_locales/). The name is the same in all six. English is the default.

The [listing dashboard](https://developer.chrome.com/docs/webstore/cws-dashboard-listing#localize_your_listing) offers a separate detailed description for each packaged locale. Spanish, French, German and Brazilian Portuguese have their own short summaries. Enter the matching text below in each language so the store can show a localized description and the global screenshot. Google documents no guaranteed translation or English fallback for an empty detailed description.

## Detailed descriptions

### English · en

Review a web page where you see it. Click humanfeedback, read the first-use notice, agree and click again on the page. Click text to propose a correction, click an image to comment on it or add a page note. Save to preview the change. Click the toolbar button again to see the published page.

The extension reads the page text and images. It uses the page address and title to match edits to the page. Original text, proposals and notes stay in that site's browser storage when available. Site scripts can read them. Your optional name is saved as you type. Clear all removes the changes. Erase the name separately or clear the site's data.

Copy a prompt for an AI agent, download JSON or share a link. All three include your name if entered. Anyone with the link can read the entire review and the full page address. On sites without humanfeedback, open the link and click the extension to see the changes.

The extension makes no network request of its own. It cannot send a review to a site. If the site already runs humanfeedback, its own tool opens under its own settings. If it starts during a review, the extension saves your changes as a file in Downloads before closing. Chrome restricts extensions on some pages, including browser settings.

### Italiano · it

Rivedi una pagina direttamente sul sito. Al primo clic su humanfeedback leggi l’informativa, accetta e fai di nuovo clic sul pulsante dalla pagina. Seleziona un testo da correggere, un’immagine da commentare o aggiungi una nota alla pagina. Salva per vedere l’anteprima. Fai di nuovo clic sul pulsante per tornare alla versione pubblicata.

L’estensione legge testi e immagini e usa l’indirizzo e il titolo per associare le modifiche alla pagina. Se il sito permette il salvataggio, testo originale, proposte e note restano nei dati locali del sito, accessibili ai suoi script. Se inserisci il nome, viene salvato mentre scrivi. Anche dopo aver cancellato tutte le modifiche, il nome rimane. Cancellalo a parte oppure elimina i dati del sito.

Copia un prompt per un agente IA, scarica un file JSON o condividi un link. Tutti e tre includono il nome, se inserito. Chiunque abbia il link può leggere la revisione e l’indirizzo completo della pagina. Se il sito non usa humanfeedback, apri il link e fai clic sull’estensione per vedere le modifiche.

L’estensione non fa richieste di rete proprie e non può inviare la revisione al sito. Se il sito usa già humanfeedback, si apre il suo strumento con le sue impostazioni. Se si avvia durante la revisione, prima di chiudersi l’estensione salva le modifiche in un file nella cartella Download. Chrome blocca le estensioni su alcune pagine, comprese le impostazioni del browser.

### Español · es

Revisa una página sin salir del sitio. Al primer clic, lee el aviso y acepta. Vuelve a pulsar humanfeedback en la página. Corrige un texto, comenta una imagen o añade una nota a la página. Guarda para ver el resultado y pulsa de nuevo para volver a la versión publicada.

La extensión lee textos e imágenes y usa la dirección y el título para asociar los cambios a la página. Si el sitio lo permite, guarda el texto original, las propuestas y las notas en el almacenamiento local del sitio, accesible a sus scripts. Tu nombre opcional se guarda mientras escribes y permanece al borrar los cambios. Bórralo por separado o elimina los datos del sitio.

Copia instrucciones para un agente de IA, descarga un archivo JSON o comparte un enlace. Los tres incluyen tu nombre si lo escribiste. Quien tenga el enlace puede leer toda la revisión y la dirección completa. Si el sitio no usa humanfeedback, abre el enlace y pulsa la extensión para ver los cambios.

La extensión no hace solicitudes de red propias ni envía revisiones al sitio. Si el sitio usa humanfeedback, se abre su herramienta con su configuración. Si se inicia durante la revisión, la extensión guarda los cambios en un archivo en Descargas antes de cerrarse. Chrome restringe el uso de extensiones en algunas páginas.

### Français · fr

Relisez une page directement sur le site. Au premier clic, lisez les informations et donnez votre accord. Cliquez à nouveau sur humanfeedback depuis la page. Corrigez un texte, commentez une image ou ajoutez une note à la page. Enregistrez pour voir le résultat et cliquez à nouveau pour revenir à la version publiée.

L’extension lit les textes et les images et utilise l’adresse et le titre pour rattacher les modifications à la page. Si le site le permet, le texte original, les propositions et les notes restent dans le stockage local du site, accessible à ses scripts. Votre nom facultatif est enregistré pendant la saisie et reste après la suppression des modifications. Effacez-le séparément ou supprimez les données du site.

Copiez des consignes pour un agent IA, téléchargez un fichier JSON ou partagez un lien. Tous trois contiennent votre nom si vous l’avez saisi. Toute personne disposant du lien peut lire la relecture complète et l’adresse entière de la page. Sur un site sans humanfeedback, ouvrez le lien et cliquez sur l’extension pour voir les modifications.

L’extension ne fait aucune requête réseau de son propre chef et ne peut pas envoyer la relecture au site. Si le site utilise humanfeedback, son outil s’ouvre avec ses propres réglages. S’il démarre pendant la relecture, l’extension enregistre les modifications dans un fichier dans Téléchargements avant de se fermer. Chrome limite les extensions sur certaines pages.

### Deutsch · de

Prüfe eine Webseite direkt im Browser. Lies beim ersten Klick den Hinweis, stimme zu und klicke auf der Seite erneut auf humanfeedback. Korrigiere Text, kommentiere ein Bild oder füge eine Seitennotiz hinzu. Speichere die Vorschau und klicke erneut auf das Symbol, um die veröffentlichte Seite zu sehen.

Die Erweiterung liest Texte und Bilder und ordnet Änderungen anhand von Adresse und Titel der Seite zu. Wenn die Website es zulässt, bleiben Originaltext, Vorschläge und Notizen im lokalen Speicher der Website. Ihre Skripte können diese Daten lesen. Dein optionaler Name wird beim Tippen gespeichert und bleibt beim Löschen aller Änderungen erhalten. Entferne ihn separat oder lösche die Websitedaten.

Kopiere einen Prompt für einen KI-Agenten, lade eine JSON-Datei herunter oder teile einen Link. Alle drei enthalten deinen Namen, wenn du ihn eingegeben hast. Wer den Link hat, kann die gesamte Prüfung und die vollständige Seitenadresse lesen. Auf Websites ohne humanfeedback öffnest du den Link und klickst auf die Erweiterung, um die Änderungen zu sehen.

Die Erweiterung stellt keine eigenen Netzwerkanfragen und sendet keine Vorschläge an die Website. Nutzt die Website humanfeedback, öffnet sich ihr Werkzeug mit ihren Einstellungen. Startet es während der Prüfung, speichert die Erweiterung die Änderungen vor dem Schließen als Datei im Downloadordner. Auf einigen Seiten sperrt Chrome Erweiterungen.

### Português do Brasil · pt_BR

Revise uma página no próprio site. No primeiro clique, leia o aviso e aceite. Volte à página e clique novamente em humanfeedback. Corrija um texto, comente uma imagem ou adicione uma nota à página. Salve para ver o resultado e clique de novo para voltar à versão publicada.

A extensão lê textos e imagens e usa o endereço e o título para associar as alterações à página. Se o site permitir, o texto original, as propostas e as notas ficam no armazenamento local do site, acessível aos scripts dele. Seu nome opcional é salvo enquanto você digita e permanece depois de apagar todas as alterações. Apague o nome separadamente ou limpe os dados do site.

Copie um prompt para um agente de IA, baixe um arquivo JSON ou compartilhe um link. Os três incluem seu nome, se preenchido. Qualquer pessoa com o link pode ler toda a revisão e o endereço completo da página. Em sites sem humanfeedback, abra o link e clique na extensão para ver as alterações.

A extensão não faz solicitações de rede próprias nem envia a revisão ao site. Se o site usa humanfeedback, a ferramenta dele abre com as configurações do site. Se ela iniciar durante a revisão, a extensão salva as alterações em um arquivo na pasta Downloads antes de fechar. O Chrome restringe extensões em algumas páginas.

## Privacy practices

Use the [privacy fields guide](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) and the [shared privacy text](../PRIVACY.md). These are proposed answers for the owner to verify in the dashboard.

**Single purpose** — Review the current web page by marking proposed text changes and notes on the page and exporting that review.

| Permission | Justification |
| --- | --- |
| `activeTab` | Grants temporary access to the page selected by the user when they click the toolbar button. There is no standing access to websites. |
| `scripting` | Runs the packaged review overlay in the top frame’s isolated world to start or close the review or toggle the site's existing tool. |
| `storage` | Remembers the first-use agreement as one local Boolean so it applies across sites. The extension stores reviews separately in the reviewed site's local storage. |

**Remote code** — No. The ZIP contains all extension code. No host permissions, background page scanning, accounts or telemetry.

### Data usage

The [User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) includes local handling. Use the following three labels from [Google's dashboard example](https://developer.chrome.com/static/docs/webstore/cws-dashboard-privacy/image/screenshot-data-certifi-1955439870c37.png).

| Select | Reason |
| --- | --- |
| Personally identifiable information | Optional reviewer name, saved while typing and included in prompts, downloads and links. |
| Web history | The reviewed page's path and title identify where changes belong. The current address is used for links. Only pages the user chooses to review are involved. |
| Website content | Text and image context, including selectors, original text, proposed replacements and notes used to prepare the review. |

Leave Health information, Financial and payment information, Authentication information, Personal communications, Location and User activity unchecked. The tool does not seek those categories or log clicks, mouse movements or keystrokes. Typing updates the review fields. The extension makes no network request of its own. Restoring markup can cause Chrome to reload an image or frame from the page. The site can read its own storage. The site's own overlay has separate settings.

The owner should confirm all three certifications cover actual practice. No sale to third parties, no unrelated use or transfer, and no use or transfer for credit decisions or lending.

## Reviewer test instructions

1. No login is needed. Visit an ordinary HTTPS page such as https://example.com/ and click humanfeedback in the Extensions menu. Close the agreement tab without accepting. The page stays unchanged. Click again, read the disclosure and choose **Agree and continue**.
2. Return to the page and click again. Propose a headline correction, save and add a page note. Enter a test name. Click the toolbar button to restore the published text. Click again to see the saved changes.
3. Copy a prompt, download a JSON file and copy a share link. All three include the test name. Open the link in a new tab and click the extension to see the review. **Share review** opens native sharing when available or copies a link. No review is sent to a server by the extension.
4. Confirm **Clear all** twice. The changes disappear and the name remains until erased separately or the site's data is cleared. On a restricted page such as `chrome://version/` the button shows `!` with an explanation.

## Before submission

- Publish the privacy policy at a stable public URL and include an affirmative Limited Use statement on the extension's site. Suggested wording once confirmed by the owner — “humanfeedback uses review data only for its page review features and complies with the Chrome Web Store User Data Policy, including its Limited Use requirements.”
- The [program policies](https://developer.chrome.com/docs/webstore/program-policies/policies#disclosure_requirements) call for disclosure and consent before installation. The first-use agreement is **after installation**, before the extension reads the page. Keep the disclosures prominent in every listing and verify the store installation flow with Google. The in-product step alone cannot establish pre-installation consent.
- [User Data FAQ questions 9 and 10](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) discuss encryption at rest and explicit in-product consent. The review is readable JSON in site storage. The extension does not encrypt it. Resolve the applicability of the storage requirement before certifying compliance.
- Register or use a [developer account](https://developer.chrome.com/docs/webstore/register), verify the publisher contact, enable [two-step verification](https://developer.chrome.com/docs/webstore/program-policies/two-step-verification), fill in the contact fields and check the package, locales and distribution in the dashboard. No listing has been submitted.
