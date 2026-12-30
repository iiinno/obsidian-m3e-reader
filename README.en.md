# M3E Reader for Obsidian

[日本語](README.md)

This plugin restyles all of Obsidian in Material 3 Expressive. Notes get the Markdown look and controls of [mado](https://github.com/iiinno/mado), in both Live Preview and Reading view. On mobile, only the notes change. It never modifies your notes and makes no network requests.

![Live Preview on desktop, with rounded tabs and sidebar, a callout and checklist progress](画面.png)

If you only want the look inside notes, use [`m3e-markdown.css`](m3e-markdown.css) as a CSS snippet instead.

## What it does

### Whole-app styling

On desktop, the plugin restyles tabs, sidebars, menus, the command palette, settings, search results, backlinks, outline, tags, the new tab view, Kanban boards, canvas, and the graph. A large button at the top of the left ribbon creates a new note.

To keep another theme, or to leave everything outside your notes unchanged, turn off **Style the whole app** in Settings → M3E Reader.

### Inside notes (Live Preview and Reading view)

- **Contents**: a button at the bottom right shows your reading progress and opens the headings. After jumping, another button takes you back. It hides while you type and can also be opened from the command palette.
- **Checklist progress**: lists with three or more checkboxes display completion progress as a wave (excluded from nested lists in Live Preview).
- **Diagrams**: click a Mermaid or TikZ diagram to open it full screen with pan and zoom, and press Esc to close.
- **Copy code**: copy a whole code block from the icon in its header.

### Reading view only

- **Code**: toggle line wrapping from the top-right button, and fold blocks longer than 28 lines with an option to expand them.
- **Tables**: overflowing tables get a button that turns each row into a vertical card.

On phones, footnotes open in place and long notes show a scrub handle along the right edge to jump by section.

## Install

Obsidian 1.13.0 or later is required.

1. Download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/iiinno/obsidian-m3e-reader/releases/latest).
2. Create the folder `.obsidian/plugins/m3e-reader/` in your vault and place the three files in it.
3. In Settings → Community plugins, reload the list and turn on **M3E Reader**.

On mobile, place the same files in the same vault folder and enable the plugin on that device. After replacing the files with a newer version, restart Obsidian.

## Usage

### Settings

The plugin works with default settings. To customize it, open Settings → M3E Reader, where you can toggle whole-app styling (desktop only), pick the seed color and body font, turn off individual components, and choose default states for code wrapping and table cards.

### CSS snippet only

To style only note content without installing the plugin, copy [`m3e-markdown.css`](m3e-markdown.css) into `.obsidian/snippets/` and enable `m3e-markdown` in Settings → Appearance → CSS snippets. Interactive components are not included in the snippet. You can customize `--m3e-seed`, `--m3e-font`, and `--m3e-code-label` at the top of the file.

## Limits

- In Live Preview, blank lines keep their full height, so gaps between paragraphs are slightly wider than in Reading view.
- On mobile and with the CSS snippet alone, sidebars and menus remain unchanged.
- Views from community plugins other than Kanban may only change color.
- Tables inside callouts or lists cannot be switched to card view.

## Build and verification

```sh
npm install
npm run build
```

Tested with Obsidian 1.16.2 on Linux. Phone layouts were checked by emulation. Real Android and iOS devices, PDF export, slide view, and screen readers have not been tested.

## License

MIT License
