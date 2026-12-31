# App Store listing

Drafts for App Store Connect, Mac app, version 0.1.0. Limits and rules were read on 31 December 2026 from Apple's pages linked below. "Marco fills this in" marks what is not in this repository.

## App information

| Field | Value |
|---|---|
| Platform | macOS |
| Name (30 characters) | humanfeedback. Whether it is free shows only when the app record is made |
| Primary language | English (U.S.). Add Italian as a second language. Apple asks for one language only. The app itself is also in Spanish, French, German and Brazilian Portuguese, and people there see the English listing until it is translated |
| Bundle ID | `dev.humanfeedback.safari`. Marco confirms it. It cannot change after the first upload |
| SKU | `humanfeedback-safari` |
| Primary category | Developer Tools. The app says the same |
| Secondary category | Productivity |
| Content rights | No third-party content |
| Age rating | Answer "None" or "No" to every question: no web browsing inside the app, no messaging, no published user content, no advertising. Expected result: 4+ |
| License agreement | Apple's standard one |
| Privacy policy URL | Marco fills this in. The text is a draft in [../PRIVACY.md](../PRIVACY.md) |
| Price | Marco fills this in |
| EU trader status | Marco fills this in. A trader's address, phone number and email address are shown on the product page |

Sources: [app information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information), [age ratings](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions), [trader status](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements).

## English

**Subtitle** (30 characters)

```text
Review text on web pages
```

**Promotional text** (170 characters, optional)

```text
Click a text or an image on a web page, write the change you want, and copy all changes as a prompt, a link or a file.
```

**Description** (4000 characters)

```text
humanfeedback is a Safari extension for reviewing the text of a web page on the page itself.

Click its button in the Safari toolbar, then:

- Click a text and type the new version. Add a comment if it helps.
- Click an image or a video to leave a note about it.
- Leave a note about the whole page.

Each change gets a number on the page and a row in the list. When you are done, take the changes with you:

- As a prompt for an AI coding agent that has the source code of the site. The prompt is in English.
- As a link that contains the changes. The other person needs the humanfeedback extension to see them.
- As a JSON file.

Click the button again to close the review and see the published page. Your saved changes stay in Safari until you clear them.

The extension does not change the website for anyone else. It does not publish anything.

Privacy

The extension runs only on the page you are looking at, after you click its button. It sends nothing to its developer or to anyone else, makes no network request of its own, and has no account.

When you save a change or load a review from a link, the extension saves the page's address and title, the original text, the proposed text and the comments in the storage of the site you review. If you enter your name, it is saved there too, as you type it. The scripts of that site can read all this. "Clear all" removes the changes but not your name: delete the name in the review panel, or clear the site's data.

The prompt, the link and the file contain your name if you entered it. A share link contains the page's full address and the whole review: anyone who has the link can read it.

If the site's own humanfeedback starts while the extension is on the page, even with its review closed, the extension closes and first saves your changes as a file in your downloads folder. It does not send them to the site.

Closing a review or undoing a change puts the page's own markup back. If it holds an image or a frame, Safari may load it again from the address the page gives.

Limits

- It cannot run where Safari does not let extensions run.
- It reviews the page itself, not other pages embedded in it.
- Loading the page again closes the review. Click the button to open it again.

The app only installs the extension and shows how to turn it on. The source code is public under the MIT license.
```

**Keywords** (100 bytes)

```text
feedback,website,proofread,copy,edit,comment,annotate,client,content,markup,agent,prompt,notes
```

## Italian

**Subtitle**

```text
Rivedi i testi delle pagine
```

**Promotional text**

```text
Clicca un testo o un'immagine su una pagina web, scrivi la modifica che vuoi e copia tutto come prompt, link o file.
```

**Description**

```text
humanfeedback è un'estensione per Safari per rivedere i testi di una pagina web direttamente sulla pagina.

Premi il suo pulsante nella barra degli strumenti di Safari, poi:

- Clicca un testo e scrivi la nuova versione. Se serve, aggiungi un commento.
- Clicca un'immagine o un video per lasciare una nota.
- Lascia una nota sull'intera pagina.

Ogni modifica ha un numero sulla pagina e una riga nell'elenco. Quando hai finito, porti via le modifiche:

- Come prompt per un agente AI che ha il codice sorgente del sito. Il prompt è in inglese.
- Come link che contiene le modifiche. Per vederle, l'altra persona deve avere l'estensione humanfeedback.
- Come file JSON.

Premi di nuovo il pulsante per chiudere la revisione e vedere la pagina pubblicata. Le modifiche salvate restano in Safari finché non le cancelli.

L'estensione non cambia il sito per gli altri. Non pubblica niente.

Privacy

L'estensione funziona solo sulla pagina che stai guardando, dopo che premi il suo pulsante. Non invia nulla allo sviluppatore né ad altri, non fa richieste di rete proprie e non ha account.

Quando salvi una modifica o carichi una revisione da un link, l'estensione salva l'indirizzo e il titolo della pagina, il testo originale, il testo proposto e i commenti nella memoria del sito che stai rivedendo. Se scrivi il tuo nome, salva lì anche quello, mentre lo scrivi. Gli script di quel sito possono leggere tutto questo. "Cancella tutto" elimina le modifiche ma non il nome: cancella il nome nel pannello di revisione, oppure cancella i dati del sito.

Il prompt, il link e il file contengono il tuo nome, se l'hai scritto. Un link di condivisione contiene l'indirizzo completo della pagina e tutta la revisione: chiunque abbia il link può leggerla.

Se il humanfeedback del sito si avvia mentre l'estensione è sulla pagina, anche con la revisione chiusa, l'estensione si chiude e prima salva le tue modifiche in un file nella cartella dei download. Non le invia al sito.

Quando chiudi una revisione o annulli una modifica, torna il codice originale della pagina. Se contiene un'immagine o un riquadro, Safari può caricarli di nuovo dall'indirizzo indicato dalla pagina.

Limiti

- Non funziona dove Safari non permette le estensioni.
- Rivede la pagina, non altre pagine incorporate al suo interno.
- Se ricarichi la pagina la revisione si chiude. Premi il pulsante per riaprirla.

L'app serve solo a installare l'estensione e a mostrare come attivarla. Il codice sorgente è pubblico con licenza MIT.
```

**Keywords**

```text
feedback,sito,correzione,bozze,testi,modifica,commenti,note,cliente,contenuti,revisione,prompt
```

## Version

| Field | Value |
|---|---|
| Version | 0.1.0 |
| Copyright | 2026 Marco Palermo |
| Support URL | Marco fills this in. The page has to show real contact information |
| Marketing URL (optional) | https://humanfeedback.dev |
| What's new | Not asked for the first version |
| Release | Manual, so that approval does not publish it |

Source: [platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information).

## Pictures

1 to 10 for each language, PNG or JPEG without transparency, one of 1280 x 800, 1440 x 900, 2560 x 1600 or 2880 x 1800 ([source](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)). Ready, 1280 x 800:

- English: `store/1-edit-en.jpg`, `store/2-list-en.jpg`
- Italian: `store/1-edit-it.jpg`, `store/2-list-it.jpg`

They show the real extension on a made-up page, drawn by WebKit 17.4.1 and not by Safari, so there is no Safari window or toolbar button in them. A picture of the whole Safari window is better for the first place: take it during the test in Safari.

The icon is in the app.

## App privacy

Answer: **No, we do not collect data from this app.** The product page then says "Data Not Collected". Apple counts data as collected when it is sent off the device and the developer or a partner can read it. The extension sends nothing. What a person copies, shares or downloads goes where that person puts it, not to the developer. ([source](https://developer.apple.com/app-store/app-privacy-details/))

## Export compliance

The app and the extension contain no encryption, and `Info.plist` says so (`ITSAppUsesNonExemptEncryption` is false), so App Store Connect should not ask. If it does: no encryption. ([source](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance))

## App Review

Contact name, email address and phone number: Marco fills this in. Sign-in required: no.

**Notes** (4000 bytes)

```text
This app contains a Safari web extension. The app itself only shows how to turn the extension on.

How to test:
1. Open the app and click "Quit and Open Safari Settings…". In Extensions, select humanfeedback.
2. Open any web page with text, for example https://example.com.
3. Click the humanfeedback button in the Safari toolbar. A review panel appears at the bottom left.
4. Click the heading of the page, change the text and click Save. The change appears in the list with a number on the page.
5. Click "Copy prompt for agent", "Copy share link" or "Download file" to take the changes out.
6. Click the toolbar button again. The panel closes and the published text is back.

No account is needed. The extension uses the activeTab and scripting permissions and asks for access to no website. It makes no network request of its own and loads no remote code. Closing a review or undoing a change puts the page's own markup back, and Safari may then load an image or a frame of the page again.

Saved changes, and the reviewer's name if entered, stay in the storage of the reviewed site; loading a review from a link saves data there too. "Clear all" leaves the name in place. The prompt, the link and the file contain the name if it was entered. A share link contains the page's full address and the whole review, so anyone who has it can read it. If the site's own humanfeedback starts while the extension is on the page, even with its review closed, the extension first saves the changes as a file in the downloads folder.

The app has the network client entitlement because its window is a WKWebView, which stays blank in the sandbox without it. It loads one local file and opens no connection.
```

## Building and uploading

Two ways, both with a paid Apple Developer Program membership.

1. **Xcode**, with the app in this folder: see "Build" in [README.md](README.md). Apple's [table of supported versions](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/) accepts Mac apps built with Xcode 6 or later and uploaded with Xcode 14 or later, so Xcode 15.4 is enough. The [requirement for Xcode 26](https://developer.apple.com/news/upcoming-requirements/?id=04282026a) names the SDKs for iOS, iPadOS, tvOS, visionOS and watchOS, not macOS, but its first words are "Apps uploaded to App Store Connect", so only an upload settles it. Xcode 26 needs [macOS 15.6 or later](https://developer.apple.com/support/xcode/).
2. **The packager in App Store Connect**, without Xcode or a Mac: upload the files of `extension/dist/safari` (the build also makes a zip) and Apple [makes the app](https://developer.apple.com/documentation/safariservices/packaging-and-distributing-safari-web-extensions-with-app-store-connect). The app in this folder, with its texts in six languages, is then not used, and the two notes above about its window and its entitlement have to go. Not tried.

The first way is the one prepared here. The second is the way out if Apple refuses Xcode 15.4.
