import type { EditorView } from "@codemirror/view";
import { Platform, type HeadingCache, type MarkdownView } from "obsidian";
import type M3eReader from "./main";
import { animate, tick } from "./motion";
import { ContentsSheet, plain } from "./sheets";
import { t } from "./strings";
import { icon } from "./ui";

// つまみが動ける範囲。上はObsidianの見出し、下は操作部と目次のボタンを避ける
const TRACK_TOP = 120, TRACK_BOTTOM = 190, THUMB = 64;

const FLASH: Keyframe[] = [
  { backgroundColor: "var(--m3e-soft)", offset: 0 },
  { backgroundColor: "var(--m3e-soft)", offset: 0.25 },
  { backgroundColor: "transparent", offset: 1 },
].map((frame) => ({ ...frame, backgroundClip: "content-box", borderRadius: "8px" }));

/** 本文の上に浮かぶ、移動のための部品。1つのタブに1組だけ置き、閲覧表示と編集表示の両方で使う */
export class Reader {
  private page: HTMLElement;
  private cm: EditorView;
  private dock: HTMLElement;
  private button: HTMLElement;
  private chapterTip: HTMLElement;
  private chip: HTMLElement;
  private thumb: HTMLElement;
  private thumbTip: HTMLElement;
  private win: Window;
  private frame = 0;
  private top = 0;
  private counted = 0;
  private shown = "";
  private chapter?: number;
  private origin = { line: 0, top: 0 };
  private drag?: { grip: number; from: { line: number; top: number } };
  private timers: { count?: number; chapter?: number; chip?: number; thumb?: number } = {};
  private onMove = () => this.dock.removeClass("m3e-typing");
  private onScroll = () => { this.frame ||= this.win.requestAnimationFrame(() => { this.frame = 0; this.update(); }); };

  constructor(private reader: M3eReader, private view: MarkdownView) {
    const host = view.contentEl;
    this.win = host.win;
    this.page = view.previewMode.containerEl.find(".markdown-preview-view");
    this.cm = (view.editor as unknown as { cm: EditorView }).cm;
    this.dock = host.createDiv("m3e-dock");
    this.chip = this.dock.createEl("button", { cls: "m3e-chip", text: t("back"), attr: { type: "button" } });
    this.chapterTip = this.dock.createDiv({ cls: "m3e-chapter", attr: { "aria-hidden": "true" } });
    this.button = this.dock.createEl("button", { cls: "m3e-contents", attr: { type: "button", "aria-label": t("contents") } });
    icon(this.button, "toc");
    this.thumb = this.dock.createDiv({ cls: "m3e-thumb", attr: { "aria-hidden": "true", "data-ignore-swipe": "true" } });
    this.thumbTip = this.thumb.createDiv("m3e-thumb-tip");
    // 押しても、編集中のカーソルの場所を手放さない
    this.dock.addEventListener("mousedown", (e) => e.preventDefault());
    this.button.addEventListener("click", () => this.openContents());
    this.chip.addEventListener("click", () => { this.goBack(); });
    this.thumb.addEventListener("pointerdown", (e) => this.grab(e));
    this.thumb.addEventListener("pointermove", (e) => this.pull(e));
    for (const name of ["pointerup", "pointercancel"] as const) this.thumb.addEventListener(name, () => this.release());
    for (const el of [this.page, this.cm.scrollDOM]) el.addEventListener("scroll", this.onScroll, { passive: true });
    host.addEventListener("pointermove", this.onMove, { passive: true });
    this.onScroll();
  }

  destroy() {
    for (const el of [this.page, this.cm.scrollDOM]) el.removeEventListener("scroll", this.onScroll);
    this.view.contentEl.removeEventListener("pointermove", this.onMove);
    this.win.cancelAnimationFrame(this.frame);
    for (const id of Object.values(this.timers)) this.win.clearTimeout(id);
    this.dock.remove();
  }

  get alive() {
    const { contentEl } = this.view;
    return this.dock.win === this.win && [this.dock, this.page, this.cm.dom].every((el) => contentEl.contains(el));
  }

  private get editing() {
    return this.view.getMode() === "source";
  }

  private get scroller() {
    return this.editing ? this.cm.scrollDOM : this.page;
  }

  /** 打っている間は隠す。マウスを動かすと戻る */
  typed() {
    if (this.cm.hasFocus) this.dock.addClass("m3e-typing");
  }

  openContents() {
    const headings = this.headings();
    if (headings.length) this.reader.show(new ContentsSheet(this.reader.app, headings, this.current(headings), this.dock.getBoundingClientRect(), (i) => this.jump(headings[i])));
  }

  /** 読むのを先に、書くのを後にまとめる。交互にすると、流している間に配置の計算が増える */
  update() {
    const { settings } = this.reader, { scroller: s } = this, y = s.scrollTop, room = s.scrollHeight - s.clientHeight, long = room > s.clientHeight * 3;
    if (settings.scrubber && Platform.isMobile && long) this.showThumb(y / room);
    const now = performance.now();
    if (now - this.counted < 100) return this.later("count", 100, () => this.update());
    this.counted = now;
    const shown = `${this.view.getMode()} ${this.view.file?.path}`;
    if (shown !== this.shown) {
      this.shown = shown;
      this.chapter = undefined;
      this.hideChip();
      this.dock.removeClass("m3e-scrubbing");
    }
    const headings = this.headings(), on = settings.contentsButton && headings.length > 1 && y > 80;
    const chapter = on ? this.current(headings) : undefined, forward = y > this.top;
    this.top = y;
    this.dock.toggleClass("m3e-reading", on);
    if (chapter === undefined) return;
    this.button.setCssProps({ "--m3e-read": Math.min(1, y / room).toFixed(3) });
    this.announce(headings, chapter, forward);
  }

  private headings(): HeadingCache[] {
    const { file } = this.view;
    return (file && this.reader.app.metadataCache.getFileCache(file)?.headings) || [];
  }

  /** 画面の外の本文は組まれていないので、上端の行から数え、見えている見出しの分だけ進める */
  private current(headings: HeadingCache[]) {
    const { top, height } = this.scroller.getBoundingClientRect();
    if (this.editing) {
      const at = this.cm.state.doc.lineAt(this.cm.lineBlockAtHeight(top + height * 0.3 - this.cm.documentTop).from).number - 1;
      return headings.findLastIndex((h) => h.position.start.line <= at);
    }
    const line = this.view.previewMode.getScroll();
    let i = headings.findLastIndex((h) => h.position.start.line <= line);
    for (const el of this.attached()) {
      const y = el.getBoundingClientRect().top - top;
      if (y > 2 && y <= height * 0.3) i++;
    }
    return Math.min(i, headings.length - 1);
  }

  private attached() {
    return this.page.findAll("[data-heading]").filter((el) => !el.closest(".markdown-embed"));
  }

  /** 読んでいる章が変わったら、目次のボタンから見出しを伸ばして知らせる */
  private announce(headings: HeadingCache[], now: number, forward: boolean) {
    const was = this.chapter;
    this.chapter = now;
    if (was === undefined || was === now || now < 0 || !forward || this.drag) return;
    this.chapterTip.setText(plain(headings[now].heading));
    this.dock.addClass("m3e-telling");
    this.later("chapter", 1500, () => this.dock.removeClass("m3e-telling"));
  }

  private jump(heading: HeadingCache) {
    const from = this.here();
    this.glide(heading.position.start.line, heading);
    this.offerWayBack(from);
  }

  /** 行へ移る。表示の位置は先に決め、来た向きだけを短い動きで示す。遠くても待たせない */
  private glide(line: number, heading?: HeadingCache) {
    const { scroller: s } = this, before = s.scrollTop;
    this.view.currentMode.applyScroll(line);
    this.place(heading);
    const reach = s.clientHeight * 0.4, by = Math.max(-reach, Math.min(reach, s.scrollTop - before));
    // 編集表示は、見えている位置から次に組む行を決める。動きを付けると計算が狂う
    const sizer = !this.editing && s.find(".markdown-preview-sizer");
    if (sizer && by) animate(sizer, [{ transform: `translateY(${by}px)` }, { transform: "none" }]);
    // 初めて組まれた本文は、図や表の高さが後から決まる。落ち着くまで見出しの位置を合わせ直す
    let tries = 0;
    const settle = () => {
      const target = this.place(heading);
      if (++tries < 12) this.win.requestAnimationFrame(settle);
      else if (target) animate(target, FLASH, { duration: 1400 });
    };
    this.win.requestAnimationFrame(settle);
  }

  private place(heading?: HeadingCache) {
    if (!heading) return;
    const top = this.scroller.getBoundingClientRect().top, header = this.view.containerEl.find(".view-header")?.getBoundingClientRect();
    const margin = Math.max(24, header ? header.bottom - top + 12 : 0);
    if (this.editing) return this.placeLine(heading.position.start.line, top + margin);
    const away = (el: HTMLElement) => el.getBoundingClientRect().top - top;
    const target = this.attached().filter((el) => el.dataset.heading === heading.heading).sort((a, b) => Math.abs(away(a)) - Math.abs(away(b)))[0];
    if (target) {
      const by = away(target) - margin - this.shift();
      if (Math.abs(by) > 1) this.scroller.scrollTop += by;
    }
    return target;
  }

  private placeLine(line: number, to: number) {
    const { cm } = this;
    if (line >= cm.state.doc.lines) return;
    const { from } = cm.state.doc.line(line + 1), by = cm.documentTop + cm.lineBlockAt(from).top - to;
    if (Math.abs(by) > 1) cm.scrollDOM.scrollTop += by;
    const { node } = cm.domAtPos(from);
    return (node.instanceOf(HTMLElement) ? node : node.parentElement)?.closest<HTMLElement>(".cm-line") ?? undefined;
  }

  /** 動かしている途中の、見た目だけのずれ */
  private shift() {
    const sizer = this.page.find(".markdown-preview-sizer");
    return sizer ? new DOMMatrix(getComputedStyle(sizer).transform).f : 0;
  }

  private here() {
    return { line: this.view.currentMode.getScroll(), top: this.scroller.scrollTop };
  }

  /** 画面1枚分より遠くへ移ったとき、元の場所へ戻る札を出す。続けて動いたときは、最初の場所を覚えておく */
  private offerWayBack(from: { line: number; top: number }) {
    if (!this.dock.hasClass("m3e-moved")) this.origin = from;
    if (Math.abs(this.scroller.scrollTop - this.origin.top) <= this.scroller.clientHeight) return;
    this.dock.addClass("m3e-moved");
    this.later("chip", 6000, () => this.hideChip());
  }

  private goBack() {
    this.hideChip();
    // 編集表示は、一度見た所の高さを覚えているので、同じ位置に戻せる
    if (this.editing) this.cm.scrollDOM.scrollTop = this.origin.top;
    else this.glide(this.origin.line);
  }

  private hideChip() {
    this.dock.removeClass("m3e-moved");
  }

  private showThumb(at: number) {
    if (!this.drag) this.putThumb(at);
    this.dock.addClass("m3e-scrubbing");
    this.later("thumb", 1100, () => { if (!this.drag) this.dock.removeClass("m3e-scrubbing"); });
  }

  private putThumb(at: number) {
    this.thumb.style.transform = `translateY(${TRACK_TOP + Math.min(1, Math.max(0, at)) * this.track()}px)`;
  }

  private track() {
    return this.scroller.clientHeight - TRACK_TOP - TRACK_BOTTOM - THUMB;
  }

  private grab(e: PointerEvent) {
    e.preventDefault();
    this.thumb.setPointerCapture(e.pointerId);
    this.drag = { grip: e.clientY - this.thumb.getBoundingClientRect().top, from: this.here() };
    this.dock.addClass("m3e-dragging");
    this.name(false);
    tick();
  }

  private pull(e: PointerEvent) {
    if (!this.drag) return;
    const { scroller: s } = this, at = (e.clientY - s.getBoundingClientRect().top - this.drag.grip - TRACK_TOP) / this.track();
    this.putThumb(at);
    s.scrollTop = Math.min(1, Math.max(0, at)) * (s.scrollHeight - s.clientHeight);
    this.name(true);
  }

  private name(buzz: boolean) {
    const headings = this.headings(), i = this.current(headings), text = i < 0 ? (this.view.file?.basename ?? "") : plain(headings[i].heading);
    if (text === this.thumbTip.textContent) return;
    this.thumbTip.setText(text);
    if (buzz) tick();
  }

  private release() {
    if (!this.drag) return;
    const { from } = this.drag;
    this.drag = undefined;
    this.dock.removeClass("m3e-dragging");
    this.offerWayBack(from);
    this.showThumb(this.scroller.scrollTop / (this.scroller.scrollHeight - this.scroller.clientHeight));
  }

  private later(name: keyof typeof this.timers, ms: number, f: () => void) {
    this.win.clearTimeout(this.timers[name]);
    this.timers[name] = this.win.setTimeout(f, ms);
  }
}
