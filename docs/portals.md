# Putting Duilt on Poki and CrazyGames

`npm run build:portal` makes two folders, `dist-poki` and `dist-crazygames`, 7 MB and 132 files each. Zip the inside of a folder and upload it.

## What is different from the website

- The site's own script is loaded first. `src/net/portal.js` tells it when loading ends and when play starts and stops.
- An advert may show behind the loading screen of a second world. There is none before the first world of a visit, and none during play.
- There is no sign-in, no cloud save, no inviting a friend and no crash report. Worlds stay in the browser.
- Without the site's script (an advert blocker, a test page) the game runs as usual.

## Rules checked, 25 December 2026

| Rule | Duilt |
|---|---|
| CrazyGames: first download 50 MB at most, 20 MB for its phone home page | 7 MB in total |
| CrazyGames: 1,500 files at most | 132 |
| CrazyGames: no sign-in by email or Google of our own | none |
| Poki: no outgoing links, no splash screen | none; the loading screen shows the game's name |
| Poki: no other servers without a yes | none |

Sources: docs.crazygames.com/requirements, sdk.poki.com/requirements, sdk.poki.com/external-resources. They were read through a web search, because both sites are blocked from the build machine. Read them once more before you upload.

## Before you upload

1. Make a developer account on each site. That is a contract, so it needs you.
2. Read the deal. Some of Poki's offers ask for the game to be on Poki only.
3. CrazyGames asks for saves in its own store once a game is chosen for a full launch. That store holds 1 MB. A Duilt world can be larger, so this needs work then.
4. Both ask for pictures and a short film (LAUNCH-47).
