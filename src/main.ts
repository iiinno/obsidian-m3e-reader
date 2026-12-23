import type { Extension } from "@codemirror/state";
import { MarkdownView, Platform, Plugin, type Modal } from "obsidian";
import { dress, type Dressing } from "./dress";
import { editing } from "./editor";
import { Reader } from "./reader";
import { DEFAULTS, parse, SettingTab, type Settings } from "./settings";
import { japanese, t } from "./strings";

// ほかのプラグインが本文を組み終えてから部品を足す
const AFTER_OTHERS = 1000;
const SEEDS = { mado: () => "#006876", accent: () => "hsl(var(--accent-h) var(--accent-s) var(--accent-l))", custom: (s: Settings) => s.seedColor };
const FONTS = { system: 'system-ui, "Noto Sans JP", sans-serif', obsidian: "var(--font-text)" };

/** 大きさを読み、変えるべきことがあれば、それを書く関数を返す */
export type Measure = () => (() => void) | void;

export default class M3eReader extends Plugin {
  settings: Settings = { ...DEFAULTS };
  dressings = new Set<Dressing>();
  private modal?: Modal;
  // Obsidianは渡した配列そのものを覚える。設定を変えたら、中身を入れ替えて知らせる
  private editing: Extension[] = [];
  private readers = new Map<MarkdownView, Reader>();
  private painted = new Map<HTMLElement, string[]>();
  private watched = new Map<Element, Measure>();
  // 大きさを全部読んでから、まとめて書く。交互にすると、表の数だけ配置の計算が走る
  private observer = new ResizeObserver((entries) => { for (const write of entries.map(({ target }) => this.watched.get(target)?.())) write?.(); });

  async onload() {
    this.settings = parse(await this.loadData());
    this.addSettingTab(new SettingTab(this));
    this.whenStyled(() => this.registerMarkdownPostProcessor((el, ctx) => dress(this, el, ctx), AFTER_OTHERS));
    this.editing.push(...editing(this));
    this.registerEditorExtension(this.editing);
    this.addCommand({
      id: "open-contents",
      name: t("openContents"),
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView), reader = view && this.readers.get(view);
        if (!reader) return false;
        if (!checking) reader.openContents();
        return true;
      },
    });
    if (!Platform.isMobile) this.addRibbonIcon("pencil", t("newNote"), () => this.command("file-explorer:new-file")).addClass("m3e-fab");
    const sync = () => this.sync();
    this.registerEvent(this.app.workspace.on("layout-change", sync));
    this.registerEvent(this.app.workspace.on("active-leaf-change", sync));
    this.registerEvent(this.app.workspace.on("file-open", () => { for (const reader of this.readers.values()) reader.update(); }));
    this.registerEvent(this.app.workspace.on("editor-change", (_, view) => { if (view instanceof MarkdownView) this.readers.get(view)?.typed(); }));
    this.registerEvent(this.app.workspace.on("window-open", sync));
    this.registerEvent(this.app.workspace.on("window-close", (_, win) => this.painted.delete(win.document.body)));
    this.app.workspace.onLayoutReady(sync);
  }

  onunload() {
    this.modal?.close();
    for (const dressing of [...this.dressings]) dressing.unload();
    for (const reader of this.readers.values()) reader.destroy();
    this.readers.clear();
    this.observer.disconnect();
    for (const [body, names] of this.painted) {
      body.removeClass("m3e-app");
      for (const name of names) body.style.removeProperty(name);
    }
    this.app.workspace.trigger("css-change");
  }

  async change(part: Partial<Settings>) {
    const before = this.settings;
    this.settings = { ...before, ...part };
    // 折り返しとカードの切り替えは、今ある部品に映すだけで済む
    const light = Object.keys(part).every((k) => k === "codeWrap" || k === "tableCards");
    for (const dressing of [...this.dressings]) light ? dressing.refresh() : dressing.redress();
    if (!light) {
      this.paint();
      this.editing.splice(0, Infinity, ...editing(this));
      this.app.workspace.updateOptions();
      for (const reader of this.readers.values()) reader.update();
    }
    await this.saveData(this.settings);
  }

  show(modal: Modal) {
    this.modal = modal;
    modal.open();
  }

  watch(el: Element, measure: Measure) {
    this.watched.set(el, measure);
    // 見張り済みの要素をもう一度渡しても通知は来ない。いったん外して、今の大きさを必ず知らせる
    this.observer.unobserve(el);
    this.observer.observe(el);
  }

  unwatch(el: Element, measure: Measure) {
    // Obsidianは箱を使い回すので、次の中身がもう見張りを始めていることがある
    if (this.watched.get(el) !== measure) return;
    this.watched.delete(el);
    this.observer.unobserve(el);
  }

  /** 使っている途中で有効にすると、styles.css は onload の後に届く。囲みの絵はObsidianが本文を組むときにCSSから読むので、届いてから組み直させる */
  private whenStyled(start: () => void) {
    // スニペットにはない、プラグインの部品の名前で見分ける
    const styled = () => document.head.findAll("style").some((el) => el.textContent?.includes(".m3e-dock"));
    if (!this.app.workspace.layoutReady || styled()) return start();
    const arrival = new MutationObserver(() => {
      if (!styled()) return;
      arrival.disconnect();
      start();
    });
    arrival.observe(document.head, { childList: true });
    this.register(() => arrival.disconnect());
  }

  private sync() {
    const views = new Set<MarkdownView>();
    this.app.workspace.iterateAllLeaves(({ view }) => { if (view instanceof MarkdownView) views.add(view); });
    for (const [view, reader] of this.readers) {
      if (views.has(view) && reader.alive) continue;
      reader.destroy();
      this.readers.delete(view);
    }
    for (const view of views) if (!this.readers.has(view)) this.readers.set(view, new Reader(this, view));
    this.paint();
  }

  private command(id: string) {
    (this.app as unknown as { commands: { executeCommandById(id: string): void } }).commands.executeCommandById(id);
  }

  /** 設定の色と書体を、開いているすべての窓に渡す */
  private paint() {
    const { settings } = this, props: Record<string, string> = {
      "--m3e-seed": SEEDS[settings.seed](settings),
      "--m3e-font": FONTS[settings.font],
      ...(japanese ? {} : { "--m3e-code-label": `"${t("code")}"`, "--m3e-shell-label": `"${t("shell")}"`, "--m3e-diff-label": `"${t("diff")}"`, "--m3e-text-label": `"${t("text")}"` }),
    };
    const bodies = new Set([document.body]);
    this.app.workspace.iterateAllLeaves((leaf) => { bodies.add(leaf.view.containerEl.doc.body); });
    for (const body of bodies) {
      body.setCssProps(props);
      body.toggleClass("m3e-app", settings.app && !Platform.isMobile);
      this.painted.set(body, Object.keys(props));
    }
  }
}
