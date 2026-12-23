# M3E Reader for Obsidian

[日本語](README.md)

This plugin restyles all of Obsidian in Material 3 Expressive. Notes get the Markdown look and controls of [mado](https://github.com/iiinno/mado), in both Live Preview and Reading view. On mobile, only the notes change. It does not change your notes and makes no network requests.

![Live Preview on desktop, with rounded tabs and sidebar, a callout and checklist progress](画面.png)

## Install

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/iiinno/obsidian-m3e-reader/releases/latest).
2. Create the folder `.obsidian/plugins/m3e-reader/` in your vault and put the three files in it.
3. In Settings → Community plugins, reload the list and turn on **M3E Reader**.

Obsidian 1.13.0 or later is required. After you replace the files with a newer version, restart Obsidian.

If you only want the look inside notes, use [`m3e-markdown.css`](m3e-markdown.css) as a CSS snippet instead.

## The whole app

On desktop, the plugin also restyles tabs, sidebars, menus, the command palette, settings, search results, the empty tab, Kanban boards, canvas and the graph. A large button at the top of the ribbon creates a new note.

To keep another theme, or to leave everything outside your notes as it was, turn off **Style the whole app** in Settings → M3E Reader.

## What it adds to notes

In Live Preview and Reading view:

- **Contents**: a button at the bottom right shows how far you have read and opens the headings. After a jump, another button takes you back. It hides while you type.
- **Checklist progress**: lists with three or more checkboxes show progress as a wave.
- **Diagrams**: click a Mermaid or TikZ diagram to open it full screen, with pan and zoom.
- **Copy code**: copy a whole block from its header.

In Reading view only:

- **Code**: wrap long lines, and fold blocks longer than 28 lines.
- **Tables**: show each row of an overflowing table as a card.

On phones, footnotes open in place and long notes get a scrub handle.

In Settings → M3E Reader you can change the seed color and the text font, and turn off most of these parts.

## Limits

- Views from community plugins other than Kanban may only change color.
- In Live Preview, blank lines keep their full height, so gaps between paragraphs are slightly wider than in Reading view.
- Tested with Obsidian 1.16.2 on Linux. Phone layouts were checked by emulation. Real Android and iOS devices, PDF export and screen readers have not been tested.

## Build

```sh
npm install
npm run build
```

## License

MIT License
