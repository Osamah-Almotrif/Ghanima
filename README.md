<p align="center"><b>English</b> · <a href="README.ar.md">العربية</a></p>

<p align="center"><img src="icons/128.png" width="96" alt="Ghanima icon"></p>

<h1 align="center">Ghanima · غنيمة</h1>

<p align="center">A browser extension that alerts you to free games and opens their official store page, so you can get them yourself.</p>

<p align="center"><a href="https://chromewebstore.google.com/detail/ncolcdjlcmiknjmhgmpjjaplicibokjn"><img src="docs/install.png" width="411" alt="Install from the Chrome Web Store"></a></p>

<p align="center">Free. Works in Chrome and Edge, and updates itself.</p>

<p align="center">
  <img src="docs/popup.png" width="340" alt="The Ghanima popup, listing free games and when each one ends">
  &nbsp;
  <img src="docs/settings.png" width="340" alt="Ghanima settings, with stores and languages">
</p>

## What it does

- **Alerts you** when a new free game drops, and reminds you before Epic and Luna offers end.
- **Click any game** to see it bigger, with its picture and details, and a button that copies its name.
- **Go one by one:** a side panel next to the store page takes you from one game to the next.
- **Got it / Hide:** removes a game from the list, with an undo button. Games you finished stay in a list at the bottom while their offer is on, so you can put one back.
- **No guessing:** settings show how many games each store has right now, and the list tells you what your settings are hiding.
- **Filters:** lowest original price, and whether to show add-ons (DLC).
- **Adds up** the original price of the games you got.
- **English and Arabic:** asks which one you prefer the first time. Change it later at the top of settings.

It never presses the store's button for you. Make sure the price is zero before you get any game.

## Content filter

Ghanima checks each game's content rating on Steam before showing it:

| Rating | What happens |
|---|---|
| Sexual game | Never shown, not in the list and not in alerts |
| Has some nudity or sexual scenes | Listed by name only, without a picture, in a "Hidden for their content" section |
| No rating found | Shown with its picture hidden, and a button to show it |
| None of these | Shown as usual |

The filter can miss things, because it depends on what each developer declared on Steam. To correct it, [`filter.txt`](filter.txt) is a manual list of games to block or allow. Changes there reach everyone without an update. If something slips through, [open an issue](https://github.com/Osamah-Almotrif/Ghanima/issues).

**Your responsibility:** what you open, get, and play is up to you. The developer is not responsible for how you use Ghanima.

## Install

1. Open [Ghanima on the Chrome Web Store](https://chromewebstore.google.com/detail/ncolcdjlcmiknjmhgmpjjaplicibokjn).
2. In Chrome, click **Add to Chrome**. In Edge, click **Get extension** at the top of the page.
3. Pin the icon from the extensions button 🧩. The shortcut is <kbd>Alt</kbd> + <kbd>G</kbd>.

New versions reach you by themselves.

**Installed it from the ZIP before?** Install it from the store, then remove the old one so you don't get every alert twice. Your settings and lists don't move over.

<details>
<summary><b>Install by hand</b>, if you want to edit the code</summary>

1. [Download the ZIP](https://github.com/Osamah-Almotrif/Ghanima/archive/refs/heads/main.zip) and extract it to a permanent folder. The browser runs the extension from there, so don't move or delete it later.
2. Open `edge://extensions` in Edge, or `chrome://extensions` in Chrome.
3. Turn on **Developer mode** and leave it on.
4. Click **Load unpacked** and choose the folder that has `manifest.json` directly inside it, usually `Ghanima-main`. If you see "Manifest file is missing", open the folder and choose the one inside.

**To update:** download the ZIP again and replace the files in the same folder, then open Ghanima. It restarts itself and keeps your settings and lists.

After you edit the code, click the reload button ⟳ on the Ghanima card in the extensions page.

</details>

## Stores

| Store | On by default | Notes |
|---|---|---|
| Epic Games | ✅ | Weekly and daily offers from Epic's own list |
| Amazon Luna | ✅ | Needs an Amazon Prime subscription |
| Steam | ✅ | Checked in two sources. Often has add-ons only |
| GOG | ✅ | |
| Ubisoft | ✅ | |
| EA | ✅ | |
| Epic Mobile | Off | Android only |
| Xbox & Microsoft | Off | |
| Stove | Off | |
| itch.io | Off | |
| IndieGala | Off | Told users about a security incident in October 2026 |

The lists are global, so some games may not be available in your country. The Epic list is set to Saudi Arabia. To use another country, install it by hand and change `country=SA` on the `EPIC_FEED` line in `lib.js`.

## Privacy

- No access to your accounts, cookies, browsing history, or the pages you visit.
- Your settings and game list stay in your browser.
- It connects to these only, and `manifest.json` blocks connections to anything else:
  - Epic's official list
  - [LootScraper](https://github.com/eikowagenknecht/lootscraper) for Luna and part of Steam
  - [GamerPower](https://www.gamerpower.com/) for the other stores
  - Steam, to look up the content rating of each game in the list
  - `filter.txt` in this repository, the filter's manual list
- Game pictures load from Epic, Amazon, Steam, and GamerPower servers.
- It only opens official store sites. Every link is built on the store's official domain or checked against it.

## Add a language

Open `i18n.js`, copy the whole `en` block, translate it, and give it its own language code. It then shows up in settings by itself.

## Files

| File | What it does |
|---|---|
| `manifest.json` | Extension definition and permissions |
| `i18n.js` | All text, in every language |
| `lib.js` | Stores, reading the lists, and allowed sites |
| `filter.js` / `filter.txt` | The content filter and its manual list |
| `background.js` | Regular checks and alerts |
| `popup.html` / `popup.js` | The popup and settings |
| `panel.html` / `panel.js` | The side panel |
| `ui.js` / `popup.css` | Shared parts and styling |

## License

The code is under the [MIT license](LICENSE). The Lalezar and IBM Plex Sans Arabic fonts are under the OFL license, with their texts in the `fonts` folder. Game names and pictures belong to their owners.
