# Chrome Web Store listing draft

## Store fields

| Field | Entry |
| --- | --- |
| Name | humanfeedback |
| [Category](https://developer.chrome.com/docs/webstore/best-practices#choose-category-well) | Developer Tools. The review maps proposed edits to page paths and CSS selectors so a web developer can find and update the source. |
| Homepage | https://github.com/palermomarco/humanfeedback |
| Publisher contact | Marco fills this in |
| Support URL | Marco fills this in |
| Privacy policy URL | Marco fills this in |
| Store icon | [128 × 128 PNG](../src/icons/128.png) |
| Global screenshot | [1280 × 800 PNG](store/screenshot-1280x800.png) showing a saved correction and a page note |
| [Small promotional tile](https://developer.chrome.com/docs/webstore/images) | Optional 440 × 280 image. Google lists extensions without one after those with one. No tile is included. |
| Mature content | No |

The [manifest description](https://developer.chrome.com/docs/extensions/reference/manifest/description) supplies the short description through `__MSG_description__`. Use the packaged `description.message` in each [locale](../src/_locales/). The name is the same in all six. English is the default.

The [listing dashboard](https://developer.chrome.com/docs/webstore/cws-dashboard-listing#localize_your_listing) offers a separate detailed description for each packaged locale. Spanish, French, German and Brazilian Portuguese have their own short summaries. Enter the matching text below in each language so the store can show a localized description and the global screenshot. Google documents no guaranteed translation or English fallback for an empty detailed description.

## Detailed descriptions

### English · en

Review a web page where you see it. Click humanfeedback, read the first-use notice, agree and click again on the page. Click text to propose a correction, click an image to comment on it or add a page note. Save to preview the change. Click the toolbar button again to see the published page.

The extension reads text and images. When you save a change or load a review from a link, it stores the page path and title, original text, proposed text and comments in the site's local browser storage, if available. The path and element selector locate the edit. The title labels the page in the prompt. Site scripts can read this storage. Your optional name is saved as you type. Clear all removes the changes. Erase the name separately or clear the site's data.

Copy a prompt for an AI agent, download JSON or share a link. All three include your name if entered. Anyone with the link can read the entire review and the full page address. On sites without humanfeedback, open the link and click the extension to see the changes.

The extension makes no network request of its own. It cannot send a review to a site. If the site already runs humanfeedback, its own tool opens under its own settings. If it starts while the extension is on the page, even with its review closed, the extension saves your changes as a file in Downloads before closing. Chrome restricts extensions on some pages, including browser settings.

### Italiano · it

Rivedi una pagina direttamente sul sito. Al primo clic su humanfeedback leggi l’informativa, accetta e fai di nuovo clic sul pulsante dalla pagina. Seleziona un testo da correggere, un’immagine da commentare o aggiungi una nota alla pagina. Salva per vedere l’anteprima. Fai di nuovo clic sul pulsante per tornare alla versione pubblicata.

L’estensione legge testi e immagini. Quando salvi una modifica o carichi una revisione da un link, memorizza il percorso e il titolo della pagina, il testo originale, quello proposto e i commenti nei dati locali del sito, se disponibili. Il percorso e il selettore identificano l’elemento da modificare. Il titolo identifica la pagina nel prompt. Gli script del sito possono leggere questi dati. Se inserisci il nome, viene salvato mentre scrivi e rimane anche dopo aver cancellato tutte le modifiche. Cancellalo a parte oppure elimina i dati del sito.

Copia un prompt per un agente IA, scarica un file JSON o condividi un link. Tutti e tre includono il nome, se inserito. Chiunque abbia il link può leggere la revisione e l’indirizzo completo della pagina. Se il sito non usa humanfeedback, apri il link e fai clic sull’estensione per vedere le modifiche.

L’estensione non fa richieste di rete proprie e non può inviare la revisione al sito. Se il sito usa già humanfeedback, si apre il suo strumento con le sue impostazioni. Se si avvia mentre l’estensione è sulla pagina, anche con la revisione chiusa, prima di chiudersi l’estensione salva le modifiche in un file nella cartella Download. Chrome blocca le estensioni su alcune pagine, comprese le impostazioni del browser.

### Español · es

Revisa una página sin salir del sitio. Al primer clic, lee el aviso y acepta. Vuelve a pulsar humanfeedback en la página. Corrige un texto, comenta una imagen o añade una nota a la página. Guarda para ver el resultado y pulsa de nuevo para volver a la versión publicada.

La extensión lee textos e imágenes. Cuando guardas un cambio o cargas una revisión desde un enlace, guarda en el almacenamiento local del sitio, si está disponible, la ruta y el título de la página, el texto original, la propuesta y los comentarios. La ruta y el selector permiten localizar el elemento. El título encabeza la sección de la página en las instrucciones para el agente. Los scripts del sitio pueden leer estos datos. Tu nombre opcional se guarda mientras escribes y permanece al borrar los cambios. Bórralo por separado o elimina los datos del sitio.

Copia instrucciones para un agente de IA, descarga un archivo JSON o comparte un enlace. Los tres incluyen tu nombre si lo escribiste. Quien tenga el enlace puede leer toda la revisión y la dirección completa. Si el sitio no usa humanfeedback, abre el enlace y pulsa la extensión para ver los cambios.

La extensión no hace solicitudes de red propias ni envía revisiones al sitio. Si el sitio usa humanfeedback, se abre su herramienta con su configuración. Si se inicia mientras la extensión está en la página, aunque la revisión esté cerrada, la extensión guarda los cambios en un archivo en Descargas antes de cerrarse. Chrome restringe el uso de extensiones en algunas páginas, como la configuración del navegador.

### Français · fr

Relisez une page directement sur le site. Au premier clic, lisez les informations et donnez votre accord. Cliquez à nouveau sur humanfeedback depuis la page. Corrigez un texte, commentez une image ou ajoutez une note à la page. Enregistrez pour voir le résultat et cliquez à nouveau pour revenir à la version publiée.

L’extension lit les textes et les images. Lorsque vous enregistrez une modification ou chargez une relecture depuis un lien, elle conserve le chemin et le titre de la page, le texte original, le texte proposé et les commentaires dans le stockage local du site, si disponible. Le chemin et le sélecteur permettent de retrouver l’élément. Le titre sert d’en-tête dans les consignes pour l’agent. Les scripts du site peuvent lire ces données. Votre nom facultatif est enregistré pendant la saisie et reste après la suppression des modifications. Effacez-le séparément ou supprimez les données du site.

Copiez des consignes pour un agent IA, téléchargez un fichier JSON ou partagez un lien. Tous trois contiennent votre nom si vous l’avez saisi. Toute personne disposant du lien peut lire la relecture complète et l’adresse entière de la page. Sur un site sans humanfeedback, ouvrez le lien et cliquez sur l’extension pour voir les modifications.

L’extension ne fait aucune requête réseau de son propre chef et ne peut pas envoyer la relecture au site. Si le site utilise humanfeedback, son outil s’ouvre avec ses propres réglages. S’il démarre pendant que l’extension est sur la page, même si la relecture est fermée, l’extension enregistre les modifications dans un fichier dans Téléchargements avant de se fermer. Chrome limite les extensions sur certaines pages, notamment les paramètres du navigateur.

### Deutsch · de

Prüfen Sie eine Webseite direkt im Browser. Lesen Sie beim ersten Klick den Hinweis und stimmen Sie zu. Klicken Sie auf der Seite erneut auf humanfeedback. Korrigieren Sie einen Text, kommentieren Sie ein Bild oder fügen Sie eine Seitennotiz hinzu. Speichern Sie die Änderung, um eine Vorschau zu sehen. Klicken Sie erneut auf das Symbol, um zur veröffentlichten Seite zurückzukehren.

Die Erweiterung liest Texte und Bilder. Wenn Sie eine Änderung speichern oder eine Prüfung über einen Link laden, speichert sie Seitenpfad und Titel, Originaltext, Textvorschlag und Kommentare im lokalen Speicher der Website, sofern verfügbar. Über Pfad und Selektor findet sie das Element wieder. Der Titel dient als Überschrift im Prompt. Die Skripte der Website können diese Daten lesen. Wenn Sie Ihren Namen angeben, wird er schon bei der Eingabe gespeichert und bleibt beim Löschen aller Änderungen erhalten. Entfernen Sie ihn separat oder löschen Sie die Websitedaten.

Kopieren Sie einen Prompt für einen KI-Agenten, laden Sie eine JSON-Datei herunter oder teilen Sie einen Link. Alle drei enthalten Ihren Namen, wenn Sie ihn eingegeben haben. Wer den Link hat, kann die gesamte Prüfung und die vollständige Seitenadresse lesen. Auf Websites ohne humanfeedback öffnen Sie den Link und klicken auf die Erweiterung, um die Änderungen zu sehen.

Die Erweiterung stellt keine eigenen Netzwerkanfragen und sendet keine Vorschläge an die Website. Nutzt die Website humanfeedback, öffnet sich ihr Werkzeug mit ihren Einstellungen. Startet es, solange die Erweiterung auf der Seite ist, auch bei geschlossener Prüfung, speichert die Erweiterung die Änderungen vor dem Schließen als Datei im Downloadordner. Auf einigen Seiten wie den Browsereinstellungen sperrt Chrome Erweiterungen.

### Português do Brasil · pt_BR

Revise uma página no próprio site. No primeiro clique, leia o aviso e aceite. Volte à página e clique novamente em humanfeedback. Corrija um texto, comente uma imagem ou adicione uma nota à página. Salve para ver o resultado e clique de novo para voltar à versão publicada.

A extensão lê textos e imagens. Quando você salva uma alteração ou carrega uma revisão por um link, ela guarda o caminho e o título da página, o texto original, o texto proposto e os comentários no armazenamento local do site, se disponível. O caminho e o seletor permitem localizar o elemento. O título identifica a página no prompt. Os scripts do site podem ler esses dados. Seu nome opcional é salvo enquanto você digita e permanece depois de apagar todas as alterações. Apague o nome separadamente ou limpe os dados do site.

Copie um prompt para um agente de IA, baixe um arquivo JSON ou compartilhe um link. Os três incluem seu nome, se preenchido. Qualquer pessoa com o link pode ler toda a revisão e o endereço completo da página. Em sites sem humanfeedback, abra o link e clique na extensão para ver as alterações.

A extensão não faz solicitações de rede próprias nem envia a revisão ao site. Se o site usa humanfeedback, a ferramenta dele abre com as configurações do site. Se ela iniciar enquanto a extensão estiver na página, mesmo com a revisão fechada, a extensão salva as alterações em um arquivo na pasta Downloads antes de fechar. O Chrome restringe extensões em algumas páginas, como as configurações do navegador.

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
| Web history | Saving a change or loading a review from a link stores the page path and title. The path and selector locate the edited element. The title labels the page in the prompt. A share link contains the full page address. |
| Website content | Page text and image context, including selectors. Saving a change or loading a shared review stores original and proposed text and comments in the reviewed site's local storage. |

Leave Health information, Financial and payment information, Authentication information, Personal communications, Location and User activity unchecked. The tool does not seek those categories or log clicks, mouse movements or keystrokes. Typing updates the review fields. The extension makes no network request of its own. Restoring markup can cause Chrome to reload an image or frame from the page. The site can read its own storage. The site's own overlay has separate settings.

Google [announced dashboard changes on December 16, 2026](https://developer.chrome.com/blog/cws-updates-dec-2026) for January 2027, with a four-week transition from rollout. After the transition every submission and update needs a valid privacy policy URL, even for an item declaring no collection. Select at least one category or choose **I do not collect any user data**. This draft discloses the three categories above because the FAQ includes local handling. Leave the no-collection box unchecked. Leave **Other user data** unchecked too. Google reserves it for off-device transmissions outside the existing categories. The extension makes none.

The owner should confirm all three certifications cover actual practice. No sale to third parties, no unrelated use or transfer, and no use or transfer for credit decisions or lending.

## Reviewer test instructions

1. No login is needed. Visit an ordinary HTTPS page such as https://example.com/ and click humanfeedback in the Extensions menu. Close the agreement tab without accepting. The page stays unchanged. Click again, read the disclosure and choose **Agree and continue**.
2. Return to the page and click again. Propose a headline correction, save and add a page note. Enter a test name. Click the toolbar button to restore the published text. Click again to see the saved changes.
3. Copy a prompt, download a JSON file and copy a share link. All three include the test name. Open the link in a new tab and click the extension to see the review. **Share review** opens native sharing when available or copies a link. No review is sent to a server by the extension.
4. Confirm **Clear all** twice. The changes disappear and the name remains until erased separately or the site's data is cleared. On a restricted page such as `chrome://version/` the button shows `!` with an explanation.

## Before submission

- Publish the privacy policy at a stable public URL and include an affirmative Limited Use statement on the extension's site. Suggested wording once confirmed by the owner — “humanfeedback uses review data only for its page review features and complies with the Chrome Web Store User Data Policy, including its Limited Use requirements.”
- Keep the data disclosure prominent in all six descriptions and publish the same information in the privacy policy. The [program policies](https://developer.chrome.com/docs/webstore/program-policies/policies#disclosure_requirements) call for consent before installation. Google’s [Purple Nickel guidance](https://developer.chrome.com/docs/webstore/troubleshooting#udp-prominent-disclosure) accepts prominent disclosure in the store listing. [FAQ 10](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) also calls for explicit consent inside the product before data handling. The agreement appears after installation and before any review, including one opened from a link. With both disclosures in place there is no need to wait for a reply from Google about consent before submitting.
- **Open question about encryption at rest.** [FAQ 9](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) requires strong encryption at rest and gives no exception for local data. The [handling requirements](https://developer.chrome.com/docs/webstore/program-policies/policies#handling_requirements) require secure handling and modern cryptography for transmission, without an explicit encryption-at-rest rule. Site storage contains readable JSON. The extension adds no encryption. Consider this when assessing compliance.
- Marco must decide whether to declare **trader** or **non-trader** status for the EU and complete any required verification. Use [Google’s trader disclosure guide](https://developer.chrome.com/docs/webstore/program-policies/trader-disclosure) to determine whether this publication is part of a business or professional activity.
- Register or use a [developer account](https://developer.chrome.com/docs/webstore/register), verify the publisher contact, enable [two-step verification](https://developer.chrome.com/docs/webstore/program-policies/two-step-verification), fill in the contact fields and check the package, locales and distribution in the dashboard. No listing has been submitted.
