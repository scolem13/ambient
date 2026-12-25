# Ambient Generator

The music site's Ambient Generator as an app of its own: plain HTML, no Quarto, installable (a PWA), works with no internet.

- **Run it here:** `node scripts/serve.mjs`, then http://127.0.0.1:8790/ (this machine only). No packages to install.
- **Publish it:** `node scripts/stamp.mjs`, then put the contents of `site/` at the root of an https address. Paths start with `/`,
  so a sub-folder (`name.github.io/ambient/`) will not work; a domain of its own will. `site/_headers` is for Cloudflare.
- **Test it:** `node tests/app.test.cjs` (the app) and `node tests/layers.test.cjs` (layers and Routing displays); both need Google Chrome, and `NEG=1` must fail.
- `node tests/drones.test.cjs` (`NEG=1` must fail): the tanpura, held temple bell, organ, throat singing and sub drones (`ambient-drones.js`, string in `site/apps/shared/tanpura.js`, organ = the band's in `band/sounds.js`), and the Cell panel's "level is off" message. Nobody has listened to them yet.
- `node tests/bell-editor.test.cjs` (`NEG=1` must fail): the bell editor (`bell-editor.js`): bells and the singing bowl reshaped by hand, their partials, rubbing the bowl, and the bowl as an instrument. The shape rules are approximations, and nobody has listened to it yet.
- `node tests/struck-bell.test.cjs` (`NEG=1` must fail): the Struck bell panel (`sb*` settings and the `Bell` hub in `ambient-kit.js`): strike, tolling, pitch, the edited bell, and all the bells in the loops' and the Cell's menus.
- `node tests/in-c.test.cjs` (`NEG=1` must fail): the Cell board performing its rows in order (`ambient-ensemble.js`), Terry Riley's *In C* on it (`in-c-notes.js`), and the Program's regions of rows (`e:Rows 1 to 5`).
- `node tests/nature.test.cjs` (`NEG=1` must fail): the recorded rain, wind, thunderstorms and birdsong (`ambient-nature.js`, files and their CC0 sources in `site/samples/nature/SOURCES.md`) in every Noise menu, offline, levels, stop.
- `node tests/arrange.test.cjs` (`NEG=1` must fail): the Program's Tracks view (`ambient-arrange.js`): a row per section, regions from each lane's steps, keys, drags, inspector, editing while it runs, mute / solo / volume / automation on the sections' hubs, saving a section as a preset, Cue changes and Go.
- `node tests/score.test.cjs` (`NEG=1` must fail): the live score (`ambient-score.js`): bars on the made-up grid, ties, chords, both views. The Tracks test also covers Bounce to lanes and the Cell board option.

## What is where

| | |
|---|---|
| `site/index.html`, `app.css`, `app.js` | the page, its look, and what the app adds (offline, updates, saving a take as WAV) |
| `site/apps/shared/` | the generator itself: copies of the music site's files, listed in `upstream.json` |
| `site/sf/`, `site/fonts/` | piano, electric piano and flute samples (MusyngKite soundfont); Oswald, JetBrains Mono, Source Serif 4, Roboto Flex |
| `site/sw.js` | written by `scripts/stamp.mjs`; edit `scripts/sw.template.js` instead |

## Updates

`sw.js` carries a version made from the contents of every file. When it changes, an open app says "A new version is ready".
Forgetting `stamp.mjs` before publishing means installed copies never see the change.

## Keeping in step with the music site

Edit the files in `site/apps/` freely; `upstream.json` remembers which commit they came from.

    node scripts/upstream.mjs status ~/Projects/everything-music-site     what changed on each side (after git fetch there)
    node scripts/upstream.mjs pull   ~/Projects/everything-music-site     bring the site's newer versions in, merged with the changes here
    node scripts/upstream.mjs patch  ~/Projects/everything-music-site > ambient.patch
                                                                          the changes here; in the site: git apply --3way ambient.patch

Changed here so far, both off unless the page asks: `window.AMB_LOCAL_FONTS` (ambient-panels.js) and `window.AmbientTakeExport`
(ambient-kit.js, what a recorded take does when there is no DAW beside the page).

Added here: `ambient-layers.js` (more noises and drones; its hooks are in -kit, -panels, -program, -synth and -tech) and `ambient-route-views.js`
(the other Routing displays, hooked into -route). In the music site, load both after `ambient-route.js` and before `ambient-kit.js`.

## To check before making it public

- The licences of the samples and fonts have not been checked.
- *In C* (`in-c-notes.js`) is © Associated Music Publishers (Wise Music). The music site says it has the publisher's permission; check that it covers this app too.
- Not tried on a real phone: installing, sound with the screen locked, the microphone.
