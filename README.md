# Dataset as Policy (DaP): project page

The page of the paper *Dataset as Policy: Generalizing Dexterity through Agentic Composition*:
<https://jingliangli.com/DaP/>

It is a static site in `docs/` (one HTML file, one style sheet, one script, no build step), served by GitHub Pages
from the `docs/` folder of the `main` branch.

## Preview

    python3 tools/serve.py          # http://127.0.0.1:8128/

`tools/serve.py` answers byte ranges, which a browser needs to seek in the videos. Add `?static` to the address to
show every part without motion, for example for a screenshot.

## How the page is built

A white sheet lies between framed dark screens. The first screen (five robot runs) holds still while the sheet slides
over it; the long task has its own dark screen in the middle; the sheet's last scroll uncovers the closing screen.

- `docs/index.html`: all text. Numbers appear once in the results and once in the table of baselines: change both.
- `docs/styles/site.css`: the tokens at the top set colours, type sizes and spacing.
- `docs/scripts/site.js`: no dependencies. Fonts come from Google Fonts, and damped scrolling from Lenis on jsDelivr
  (pinned by version and by an integrity hash); the page works without either.

## Where things come from

| Part | Source |
| --- | --- |
| Text, numbers, figure captions | the paper |
| `docs/assets/fig/` | Figs. 1 to 3 of the paper, rendered from its PDF; `eq-wrist.svg` is its equation, typeset by LaTeX |
| Table of baselines | the paper's table of trials, written into `docs/index.html` |
| `docs/assets/video/` | cut by `tools/encode.sh` (the crop, the range and the speed of every clip are in its table) |
| `docs/assets/paper/DaP.pdf` | the arXiv build of the paper |

Every robot clip is one continuous take at a constant speed, which the badge on the clip states. The clips of the
dataset play at real speed.
