# Kabutoshi

[Open the Kabutoshi preview](https://cianmanrun.github.io/Kabutoshi/)

![Kabutoshi homepage](preview.png)

This edition includes the five illustrated field notes, swarm directory, odds calculator, FAQ, interactive coin artwork form, protocol notebook, and two separately labelled archive examples. The main directory starts empty.

## Preview scope

Pages serves recorded Bitcoin data from 29 December 2026. The example work and token records predate Kabutoshi. Launch submission and live share submission are disabled. The launch page supports connecting and disconnecting a Solana wallet. The launch form previews its artwork locally. The example transaction shown in the notebook uses the Kabutoshi label.

The official X account is [@kabutoshisat](https://x.com/kabutoshisat). Only repository writers can publish the official mint. Update contract.json with a base58 Solana mint (empty to clear) and increment revision. Commit only this file to main to skip Pages rebuilding. Visible tabs check for a new version every 1.8 seconds while unset and 12 seconds when set, subject to network and caching. The preview never copies a placeholder address.

## Development

Run `python server.py --open` with Python 3.10 or later, or use `Start-Kabutoshi.cmd` on Windows. Open http://127.0.0.1:43871/ in a browser with WebGL 2. Pass an alternate port with `python server.py 43873 --open`.

The shared design is in `css/notebook.css`. The full-resolution logo and illustrations live in `img/` alongside compressed WebP versions. The added Caveat Brush and Kalam fonts are served locally with their OFL licenses in `fonts/`.

## Deployment

Push to main to run the Pages workflow. The staging script `.github/pages.py` packages `public-files.json` and the preview guard `local.js`. Build into a fresh directory with `python .github/pages.py _site`. Original archive files in `site/`, the source checksums, and the original browser report are retained separately and excluded from the Pages artifact.
