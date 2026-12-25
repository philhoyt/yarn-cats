# Yarn Cats

A cat and yarn puzzle game for phones. No ads, lives, coins or timers.

Play it at [philhoyt.github.io/yarn-cats](https://philhoyt.github.io/yarn-cats/).

Tap a cat with a clear path to the top edge. It takes a cushion and bats down three yarn balls of its color. Fill all seven cushions and you lose.

## Layout

- `public/engine.js`: rules, level generator and solver. Runs in the page, a web worker and Node.
- `public/index.html`: drawing, sound and menus.
- `public/sw.js`: offline play.
- `scripts/icon.html`: draws the app icon.

No build step. Run locally with `npx serve public`. Test with `node test/engine.test.js`.

Levels come from the mode and level number. Changing the generator changes every level, including a half-finished one.

## Publishing

Every push to `main` runs the tests and publishes `public/` to GitHub Pages.

To host it yourself: `docker build -t yarn-cats . && docker run -p 8080:8080 yarn-cats`. Installing to the home screen and offline play need HTTPS.

## Credits

Meows are from [freesound.org](https://freesound.org) through [ESC-50](https://github.com/karolpiczak/ESC-50), trimmed and leveled:
[telesik 172639](https://freesound.org/people/telesik/sounds/172639/) and [dobroide 95695](https://freesound.org/people/dobroide/sounds/95695/) ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), [peridactyloptrix 214759](https://freesound.org/people/peridactyloptrix/sounds/214759/) (CC0). Keep the credit in the game menu.

Font: Grandstander, under the license in `public/font-license.txt`.
