import { MarkdownRenderChild, Platform, TFile, type MarkdownPostProcessorContext } from "obsidian";
import type M3eReader from "./main";
import type { Measure } from "./main";
import { animate, tick } from "./motion";
import { FootnoteSheet } from "./sheets";
import { CALLOUTS, japanese, t } from "./strings";
import { iconButton } from "./ui";
import { DiagramViewer } from "./viewer";

const TARGETS = "pre, table, .callout, .contains-task-list, .mermaid, .block-language-tikz, .footnote-link";
const DIAGRAMS = ".mermaid, .block-language-tikz";
const LONG = 28;
// 罫線の文字や + と - の枠で描いた図は、折り返すと崩れる
const DRAWN = /[\u2500-\u257f]|^\s*\+[-=+]{3,}/m;
// 打つ邪魔をせず、紙とスライドでは中身を隠さないために、部品を働かせない場所。styles.css の範囲と合わせる
const OUTSIDE = ".markdown-source-view, .print, .reveal, .kanban-plugin";

/** Obsidianが組んだ1区切り分の本文に足した部品。取り除く手順を、足すたびに undo へ積む */
export class Dressing extends MarkdownRenderChild {
  private undo: (() => void)[] = [];
  private refreshers: (() => void)[] = [];

  constructor(el: HTMLElement, private ctx: MarkdownPostProcessorContext, private reader: M3eReader) {
    super(el);
  }

  onload() {
    this.reader.dressings.add(this);
    this.dress();
  }

  onunload() {
    this.reader.dressings.delete(this);
    this.strip();
  }

  /** 折り返しやカードの切り替えを、作り直さずに映す */
  refresh() {
    for (const f of this.refreshers) f();
  }

  redress() {
    this.strip();
    this.dress();
  }

  private strip() {
    for (const f of this.undo.splice(0).reverse()) f();
    this.refreshers = [];
  }

  private dress() {
    const { settings } = this.reader, root = this.containerEl;
    for (const pre of root.findAll("pre:not(.frontmatter)")) this.code(pre, settings.codeTools);
    if (settings.tableTools) for (const table of root.findAll("table:not(.dataview)")) this.table(table as HTMLTableElement);
    if (settings.progress) for (const list of root.findAll(".contains-task-list")) this.progress(list);
    if (settings.callouts && japanese) for (const callout of root.findAll(".callout")) this.title(callout);
    if (settings.diagrams) this.diagrams(root);
    if (settings.footnotes && Platform.isMobile) for (const link of root.findAll(".footnote-link[data-footref]")) this.footnote(link);
  }

  private add(el: HTMLElement, ...names: string[]) {
    el.addClass(...names);
    this.undo.push(() => el.removeClass(...names));
  }

  private code(pre: HTMLElement, tools: boolean) {
    const code = pre.find(":scope > code");
    if (!code) return;
    const lang = [...pre.classList].find((c) => c.startsWith("language-"))?.slice(9);
    if (lang && /^[\w+#.-]{1,20}$/.test(lang)) {
      pre.setCssProps({ "--m3e-code-lang": `"${lang}"` });
      this.undo.push(() => pre.style.removeProperty("--m3e-code-lang"));
    }
    if (!tools) return;
    const text = code.textContent ?? "", drawn = DRAWN.test(text), lines = text.trimEnd().split("\n").length;
    let own = false;
    const wrap = iconButton(pre, "wrap", "m3e-wrap", t("wrap"), () => {
      if (!drawn) return void this.reader.change({ codeWrap: !this.reader.settings.codeWrap });
      own = !own;
      show();
    });
    const show = () => {
      const on = drawn ? own : this.reader.settings.codeWrap;
      pre.toggleClass("m3e-nowrap", !on);
      wrap.setAttr("aria-pressed", String(on));
    };
    this.add(pre, "m3e-code");
    this.undo.push(() => { wrap.remove(); pre.removeClass("m3e-nowrap"); });
    this.refreshers.push(show);
    show();
    if (lines > LONG) this.fold(pre, lines);
  }

  private fold(pre: HTMLElement, lines: number) {
    const all = pre.createEl("button", { cls: "m3e-all", text: t("all", lines), attr: { type: "button" } });
    this.add(pre, "m3e-long");
    this.undo.push(() => all.remove());
    all.addEventListener("click", () => {
      const from = pre.offsetHeight;
      pre.removeClass("m3e-long");
      all.remove();
      const to = Math.min(pre.offsetHeight, from + pre.win.innerHeight);
      animate(pre, [{ height: `${from}px` }, { height: `${to}px` }]);
      // 押したボタンが消えるので、続きから読み上げとキーボードの操作ができるようにする
      pre.tabIndex = -1;
      pre.focus({ preventScroll: true });
    });
  }

  private table(table: HTMLTableElement) {
    const box = table.parentElement;
    if (!box) return;
    const rows = table.tBodies[0]?.rows.length ?? 0;
    let width = 0, bar: HTMLElement | null = null, toggle: HTMLElement | null = null;
    const show = () => {
      if (!bar || !toggle) return;
      const cards = this.reader.settings.tableCards;
      if (cards) label();
      table.toggleClass("m3e-cards", cards);
      toggle.setAttr("aria-pressed", String(cards));
    };
    const label = () => {
      if (table.hasAttribute("data-m3e-labeled")) return;
      table.setAttr("data-m3e-labeled", "");
      const heads = [...(table.tHead?.rows[0]?.cells ?? [])].map((c) => c.textContent?.trim() ?? "");
      for (const row of [...(table.tBodies[0]?.rows ?? [])]) [...row.cells].forEach((cell, i) => heads[i] && cell.setAttr("data-m3e-h", heads[i]));
    };
    const measure: Measure = () => {
      if (!box.clientWidth || (bar && box.clientWidth === width) || !box.hasClass("el-table") || box.closest(OUTSIDE)) return;
      width = box.clientWidth;
      if (bar) {
        table.removeClass("m3e-wide", "m3e-cards");
        bar.remove();
        bar = toggle = null;
      }
      if (box.scrollWidth > width + 1) return widen;
    };
    const widen = () => {
      if (bar) return;
      bar = createDiv("m3e-bar");
      bar.createSpan({ text: t("rows", rows) });
      toggle = iconButton(bar, "cards", "", t("cards"), () => {
        tick();
        void this.reader.change({ tableCards: !this.reader.settings.tableCards });
      });
      box.insertBefore(bar, table);
      table.addClass("m3e-wide");
      show();
    };
    this.refreshers.push(show);
    // 文字の大きさや書体が変わると、箱の幅はそのままで表だけが広がる
    for (const el of [box, table]) this.reader.watch(el, measure);
    this.undo.push(() => {
      for (const el of [box, table]) this.reader.unwatch(el, measure);
      bar?.remove();
      table.removeClass("m3e-wide", "m3e-cards");
      table.removeAttribute("data-m3e-labeled");
      for (const cell of table.findAll("[data-m3e-h]")) cell.removeAttribute("data-m3e-h");
    });
  }

  private progress(list: HTMLElement) {
    const items = list.findAll(":scope > .task-list-item");
    if (items.length < 3) return;
    const show = () => list.setCssProps({ "--m3e-v": String(items.filter((li) => li.hasClass("is-checked")).length / items.length) });
    this.add(list, "m3e-prog");
    show();
    // 欄を押すと、Obsidianは一覧を組み直さずに li のクラスだけを変える
    const checks = new MutationObserver(show);
    checks.observe(list, { subtree: true, attributes: true, attributeFilter: ["class"] });
    this.undo.push(() => { checks.disconnect(); list.style.removeProperty("--m3e-v"); });
  }

  private title(callout: HTMLElement) {
    const type = callout.dataset.callout ?? "", inner = callout.find(":scope > .callout-title > .callout-title-inner"), text = inner?.textContent;
    if (!inner || !Object.hasOwn(CALLOUTS, type) || text?.toLowerCase() !== type) return;
    inner.setText(CALLOUTS[type]);
    this.undo.push(() => inner.setText(text));
  }

  private diagrams(root: HTMLElement) {
    for (const block of root.findAll(DIAGRAMS)) this.diagram(block);
    // 起動してすぐは、Obsidianが図の部品を読み込み終えるまで、図のもとの文字が置いてある
    if (!root.find("pre > code.language-mermaid")) return;
    const arrival = new MutationObserver(() => { for (const block of root.findAll(DIAGRAMS)) if (!block.hasClass("m3e-diagram")) this.diagram(block); });
    arrival.observe(root, { childList: true, subtree: true });
    this.undo.push(() => arrival.disconnect());
  }

  private diagram(block: HTMLElement) {
    const open = () => {
      const svg = block.find("svg:not(.svg-icon)") as unknown as SVGSVGElement | null;
      if (svg) this.reader.show(new DiagramViewer(this.reader.app, svg));
    };
    const button = iconButton(createDiv(), "open", "m3e-expand", t("zoom"), open);
    const tap = (e: MouseEvent) => {
      if (e.defaultPrevented || block.closest(OUTSIDE) || (e.target as Element).closest("a, button, .internal-link, .clickable")) return;
      if (!block.win.getSelection()?.isCollapsed) return;
      open();
    };
    block.after(button);
    this.add(block, "m3e-diagram");
    block.addEventListener("click", tap);
    this.undo.push(() => { button.remove(); block.removeEventListener("click", tap); });
  }

  private footnote(link: HTMLElement) {
    const id = link.dataset.footref ?? "";
    const tap = (e: MouseEvent) => {
      const { app } = this.reader, file = app.vault.getAbstractFileByPath(this.ctx.sourcePath);
      const note = file instanceof TFile && app.metadataCache.getFileCache(file)?.footnotes?.find((f) => f.id === id);
      if (!note || link.closest(OUTSIDE)) return;
      e.preventDefault();
      e.stopPropagation();
      this.reader.show(new FootnoteSheet(app, file, note, link.textContent ?? ""));
    };
    link.addEventListener("click", tap);
    this.undo.push(() => link.removeEventListener("click", tap));
  }
}

export function dress(reader: M3eReader, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
  if (el.querySelector(TARGETS)) ctx.addChild(new Dressing(el, ctx, reader));
}
