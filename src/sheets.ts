import { Component, MarkdownRenderer, Modal, Platform, type App, type FootnoteCache, type HeadingCache, type TFile } from "obsidian";
import { t } from "./strings";

/** 目次。今いる章を示して開く。パソコンではボタンの上に小さく開き、本文を暗くしない */
export class ContentsSheet extends Modal {
  constructor(app: App, private headings: HeadingCache[], private current: number, private pane: DOMRect, private pick: (index: number) => void) {
    super(app);
  }

  onOpen() {
    this.containerEl.addClass("m3e-sheet");
    this.setTitle(t("contents"));
    if (!Platform.isMobile) {
      const { innerWidth, innerHeight } = this.containerEl.win, { right, bottom, width, height } = this.pane;
      this.containerEl.addClass("m3e-popover");
      this.modalEl.setCssProps({ "--m3e-right": `${innerWidth - right}px`, "--m3e-bottom": `${innerHeight - bottom}px`, "--m3e-w": `${width}px`, "--m3e-h": `${height}px` });
    }
    const top = Math.min(...this.headings.map((h) => h.level));
    const list = this.contentEl.createDiv({ cls: "m3e-list", attr: { "data-ignore-swipe": "true" } });
    this.headings.forEach((h, i) => {
      const row = list.createEl("button", { cls: "m3e-row", text: plain(h.heading), attr: { type: "button", "data-m3e-level": Math.min(4, h.level - top + 1) } });
      if (i === this.current) row.setAttrs({ "aria-current": "location" });
      row.addEventListener("click", () => { this.close(); this.pick(i); });
    });
    const now = list.children[Math.max(0, this.current)] as HTMLElement | undefined;
    // 開く動きが始まる前に、今いる章を見える所へ置く
    list.win.requestAnimationFrame(() => { now?.scrollIntoView({ block: "center" }); now?.focus({ preventScroll: true }); });
    list.addEventListener("keydown", (e) => {
      const to = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      const next = to && list.children[[...list.children].indexOf(list.doc.activeElement!) + to];
      if (!next) return;
      e.preventDefault();
      (next as HTMLElement).focus();
    });
  }

  onClose() {
    this.contentEl.empty();
  }
}

/** 脚注の中身を、本文から離れずに読む */
export class FootnoteSheet extends Modal {
  private component = new Component();

  constructor(app: App, private file: TFile, private note: FootnoteCache, private label: string) {
    super(app);
  }

  async onOpen() {
    this.containerEl.addClass("m3e-sheet");
    this.setTitle(t("footnote", this.label));
    this.component.load();
    const { start, end } = this.note.position, source = await this.app.vault.cachedRead(this.file);
    const text = source.slice(start.offset, end.offset).replace(/^\[\^[^\]]+\]:[ \t]*/, "").replace(/^(?: {4}|\t)/gm, "");
    const body = this.contentEl.createDiv("markdown-rendered m3e-scope");
    await MarkdownRenderer.render(this.app, text, body, this.file.path, this.component);
    body.addEventListener("click", (e) => {
      const link = (e.target as Element).closest<HTMLElement>("a.internal-link");
      if (!link) return;
      e.preventDefault();
      this.close();
      void this.app.workspace.openLinkText(link.dataset.href ?? "", this.file.path);
    });
  }

  onClose() {
    this.component.unload();
    this.contentEl.empty();
  }
}

/** 見出しの行から、書き方の記号を外す */
export function plain(heading: string) {
  return heading
    .replace(/!?\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|~~|==|`)(.+?)\1/g, "$2")
    .replace(/\*(\S[^*]*)\*/g, "$1")
    .trim();
}
