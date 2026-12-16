# Dataset as Policy (DaP): project page

The page of the paper *Dataset as Policy: Generalizing Dexterity through Agentic Composition*:
<https://jingliangli.com/DaP/>

It is a static site in `docs/` (one HTML file, two style sheets, one script, no build step), served by GitHub Pages
from the `docs/` folder of the `main` branch.

## Preview

    python3 tools/serve.py          # http://127.0.0.1:8128/

`tools/serve.py` answers byte ranges, which a browser needs to seek in the videos. Add `?static` to the address to
show every part without motion, for example for a screenshot.

## How the page is built

A white page set like a printed paper: a centred title page (logos, the title in two lines, the authors with
their marks), a mosaic of four robot runs, then Abstract, Real-Robot Experiments, Data Engine, Method and BibTeX.
The videos come before the method. The Data Engine stands on a pale band, the other sections on white.
After Figure 1 stands the video of the paper (2 min 10 s, with music; the cut without the title card) in a dark console, as wide as the window
allows while the whole picture fits under the navigation; its chapters are listed under it.

- `docs/index.html`: all text. The success counts appear under the clips, in `CHARTS` at the top of the chart code
  in `docs/scripts/site.js`, and in the `<noscript>` table: change all three.
- `docs/styles/tokens.css`: colours, typefaces, sizes. Lengths are in rem; 1rem is 16px up to a 1440px window and
  grows to 22px on very wide ones, so the layout keeps its proportions there.
- `docs/styles/site.css`: layout and components.
- `docs/scripts/site.js`: videos that play in view, the stage list of the salt task (its boundaries are the
  `data-bounds` of the list, in seconds of the recording), the chart, the figure lightbox.
- The video of the paper is fetched only when the visitor starts it (a click on the picture or on a chapter): the
  1080p file in a wide window, the 720p file on a phone. With a mouse the page draws its own controls; a touch
  screen keeps the browser's. While it plays, the page around it is dark; a click beside it, Esc, or scrolling on
  holds it. The chapter starts are the `data-bounds` of the chapter list, in seconds.
- Type: Marcellus (headings), ET Book (text and every numeral), Instrument Sans (navigation, buttons), served
  from `docs/assets/fonts`. No italic; mathematics is set by KaTeX.
- The name DaP is drawn, not typed: the outlines of Playfair Display Bold, as an SVG symbol at the top of
  `docs/index.html`. The navigation refers to it, and no font file is served for it.
- From the jsDelivr CDN, pinned by version and by an integrity hash: KaTeX 0.16.10 (equations) and Lenis 1.1.13
  (damped scrolling). Both load beside the page and nothing waits for them; without them the page shows the equations as plain text and scrolls natively.
- Visits: a small grey mark at the right under the footer shows the visits of today and in total, counted by
  hits.sh under the key `jingliangli.com/DaP` (history: <https://hits.sh/jingliangli.com/DaP/>). The script asks for
  the mark when the page loads, on the live site only; `?nocount` or `?static` in the address keeps a visit out.
- Phones: the last block of `site.css` (up to 700px) sets the title page, the tiles, the success rates as rows and
  the enlarged figure that is moved sideways; wider windows do not see it. Every clip is silent and starts by
  itself. Where a browser asks for a touch first (an iPhone in Low Power Mode, some in-app browsers), the clip shows
  a play mark and the next tap anywhere starts all of them; inside WeChat the app's bridge starts them.
  The poster of a clip is also laid over it as an image and stays until the clip shows a frame of its own, so a
  clip that is still loading or not yet started is never a black box; on the title page the large clip loads first.

## Where things come from

| Part | Source |
| --- | --- |
| Text, numbers, figure captions | the paper |
| `docs/assets/fig/` | Figs. 1 to 3 of the paper, rendered from its PDF |
| Equations | Sec. III of the paper, written as TeX in `docs/index.html` |
| Chart of success rates | the paper's counts of successful trials, in `docs/scripts/site.js` |
| `docs/assets/fonts/` | Marcellus and Instrument Sans (SIL Open Font License), ET Book (MIT, see the licence file) |
| The name DaP | outlines of Playfair Display Bold (SIL Open Font License) |
| `docs/assets/img/sharpa.svg`, `marslab.png` | the logos of the two affiliations |
| `docs/assets/video/` | cut by `tools/encode.sh` (the crop, the range and the speed of every clip are in its table) |
| `docs/assets/video/film-1080p.mp4`, `film-720p.mp4` | the video of the paper, made outside this repository and encoded for the page (H.264, about 2.7 and 1.0 Mbit/s) |
| `docs/assets/poster/film.jpg`, `film-2x.jpg` | a frame of its opening shot, at 1920 and 3840 px |
| `docs/assets/paper/DaP.pdf` | the paper as submitted to arXiv on 2026-12-09 (10 pages), kept for links that already point to it |
| "Paper" buttons, BibTeX | arXiv:2612.14378; the buttons open the PDF, https://arxiv.org/pdf/2612.14378 (abstract page: https://arxiv.org/abs/2612.14378) |

Every robot clip is one continuous take at a constant speed, which the badge on the clip states; in the video of the
paper the speed varies. The clips of the
dataset play at real speed. Two cameras recorded the runs. The clips show the close view, except the salt task
in Real-Robot Experiments, which shows the view of the second camera with the robot's head in the picture. The two
demonstrations of "Unscrew bottle cap" are cut upright around the hands and stand side by side in one tile.
