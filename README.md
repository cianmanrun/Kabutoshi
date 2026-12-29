# Kabutoshi

[Open the Kabutoshi preview](https://cianmanrun.github.io/Kabutoshi/)

![Kabutoshi homepage](preview.png)

This edition includes the five illustrated field notes, swarm directory, odds calculator, FAQ, interactive coin artwork form, protocol notebook, and two separately labelled archive examples. The main directory starts empty.

## Preview scope

Pages serves recorded Bitcoin data from 29 December 2026. The example work and token records predate Kabutoshi. Launch submission, wallet connections and live share submission are disabled. The launch form previews its artwork locally. The example transaction shown in the notebook uses the Kabutoshi label.

The official X account is [@kabutoshisat](https://x.com/kabutoshisat). The contract remains unset in `js/ca.js` until an official mint is supplied. The preview never copies a placeholder address.

## Development

Run `python server.py --open` with Python 3.10 or later, or use `Start-Kabutoshi.cmd` on Windows. Open http://127.0.0.1:43871/ in a browser with WebGL 2. Pass an alternate port with `python server.py 43873 --open`.

The shared design is in `css/notebook.css`. The full-resolution logo and illustrations live in `img/` alongside compressed WebP versions. The added Caveat Brush and Kalam fonts are served locally with their OFL licenses in `fonts/`.

## Deployment

Push to main to run the Pages workflow. The staging script `.github/pages.py` packages `public-files.json` and the preview guard `local.js`. Build into a fresh directory with `python .github/pages.py _site`. Original archive files in `site/`, the source checksums, and the original browser report are retained separately and excluded from the Pages artifact.
