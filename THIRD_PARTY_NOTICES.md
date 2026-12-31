# Third Party Notices

TraceDocs includes the following browser-side libraries in `public_src/vendor/`:

- **JSZip 3.10.2** — Copyright 2009–2016 Stuart Knightley. Dual licensed under MIT or GPL-3.0. JSZip also uses pako, released under the MIT License. Sources: <https://github.com/Stuk/jszip> and <https://github.com/nodeca/pako>.
- **PDF.js 6.5.438** — Copyright 2024 Mozilla Foundation. Licensed under the Apache License, Version 2.0. Source and license: <https://github.com/mozilla/pdf.js> and <https://www.apache.org/licenses/LICENSE-2.0>.

The root `LICENSE` applies to TraceDocs-authored project files. Third-party files remain subject to their respective licenses and notices above.

## Studio and research

* DM Sans variable Latin, @fontsource-variable/dm-sans 6.0.0, copyright 2014 The DM Sans Project Authors. [SIL Open Font License 1.1](public_src/studio/OFL-dm-sans.txt).
* Source Serif 4 variable Latin, @fontsource-variable/source-serif-4 6.0.1, copyright 2014 The Source Serif 4 Project Authors. [SIL Open Font License 1.1](public_src/studio/OFL-source-serif-4.txt).
* The original Olfi contributions are identified in acceptance/README.md and experiments/olfi/README.md. The second handoff's source is preserved separately from the browser port.
* See [dataset and model terms](benchmark/DATASETS.md) and [paired excerpt sources](docs/research/preview-study.md). No pretrained model binaries or raw SciFact corpus are bundled.
* npm dependencies are pinned by package-lock.json. The official MCP SDK, Zod and bundled third-party components retain their distribution licenses.
