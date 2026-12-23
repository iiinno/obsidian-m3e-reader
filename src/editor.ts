import { StateField, type EditorState, type Extension, type Text } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet } from "@codemirror/view";
import { editorLivePreviewField } from "obsidian";
import type M3eReader from "./main";
import { t } from "./strings";
import { icon } from "./ui";
import { DiagramViewer } from "./viewer";

const FENCE = /^\s{0,3}(`{3,}|~{3,})/;
const TASK = /^(?:[-*+]|\d{1,9}[.)])\s+\[(.)\](?:\s|$)/;
const ITEM = /^(?:([-*+])|\d{1,9}([.)]))\s/;
const BREAK = /^(?:#{1,6}\s|>|(?:[-*_]\s*){3,}$)/;

export interface Tasks { at: number; done: number; all: number }

/** 確認の欄が3つ以上ある一覧を探す。閲覧表示と同じく、入れ子の中は数えない */
export function findTasks(doc: Text): Tasks[] {
  const found: Tasks[] = [];
  let now: Tasks | null = null, fence = "", kind = "", blank = false, n = 0, at = 0, front = false;
  const end = () => { if (now && now.all >= 3) found.push(now); now = null; };
  for (const iter = doc.iterLines(); !iter.next().done; at += iter.value.length + 1) {
    const line = iter.value;
    if (n++ === 0 && line === "---") { front = true; continue; }
    if (front) { front = line !== "---"; continue; }
    const mark = FENCE.exec(line)?.[1];
    if (fence) { if (mark?.startsWith(fence) && line.trim() === mark) fence = ""; continue; }
    if (mark) { fence = mark; if (!/^\s/.test(line)) end(); continue; }
    if (!line.trim()) { blank = true; continue; }
    const task = TASK.exec(line), item = ITEM.exec(line);
    if (item) {
      // 記号の種類が変わると、別の一覧になる
      const mine = item[1] ?? item[2];
      if (mine !== kind) end();
      kind = mine;
      now ??= { at, done: 0, all: 0 };
      if (task) { now.all++; if (task[1] !== " ") now.done++; }
    } else if (now && !/^\s/.test(line) && (blank || BREAK.test(line))) end();
    blank = false;
  }
  end();
  return found;
}

class Progress extends WidgetType {
  constructor(private tasks: Tasks) { super(); }
  eq({ tasks }: Progress) { return tasks.done === this.tasks.done && tasks.all === this.tasks.all; }
  get estimatedHeight() { return 36; }
  toDOM(view: EditorView) {
    const el = view.dom.doc.createElement("div");
    el.className = "m3e-progress";
    this.updateDOM(el);
    return el;
  }
  // 作り直さずに書き換えると、波が伸び縮みして見える
  updateDOM(el: HTMLElement) {
    const { done, all } = this.tasks;
    el.setCssProps({ "--m3e-v": String(done / all) });
    el.setText(`${done} / ${all}`);
    return true;
  }
}

const isLive = (state: EditorState) => state.field(editorLivePreviewField, false) ?? false;

const progress = StateField.define<{ live: boolean; marks: DecorationSet }>({
  create: (state) => draw(state),
  update: (value, { docChanged, state }) => (docChanged || isLive(state) !== value.live ? draw(state) : value),
  provide: (field) => EditorView.decorations.from(field, ({ marks }) => marks),
});

function draw(state: EditorState) {
  const live = isLive(state), found = live ? findTasks(state.doc) : [];
  return { live, marks: Decoration.set(found.map((tasks) => Decoration.widget({ widget: new Progress(tasks), block: true, side: -1 }).range(tasks.at))) };
}

const BLOCK = ".cm-lang-mermaid, .cm-lang-tikz";

/** 図を押すと大きく開く。ボタンは、Obsidianの「ブロックを編集」と同じく、マウスを乗せたときに出る */
const diagrams = (reader: M3eReader) => ViewPlugin.define(({ contentDOM: dom }) => {
  const open = (block: Element) => {
    const svg = block.querySelector<SVGSVGElement>(":scope > :not(.embed-actions) svg:not(.svg-icon)");
    if (svg) reader.show(new DiagramViewer(reader.app, svg));
    return !!svg;
  };
  const hover = (e: MouseEvent) => {
    const block = (e.target as Element).closest(BLOCK), actions = block?.querySelector<HTMLElement>(":scope > .embed-actions");
    if (!block || !actions || actions.querySelector(".m3e-action")) return;
    const button = actions.createDiv({ cls: "embed-action m3e-action", attr: { "aria-label": t("zoom") }, prepend: true });
    icon(button, "open");
    button.addEventListener("click", () => open(block));
  };
  const click = (e: MouseEvent) => {
    const target = e.target as Element, block = target.closest(BLOCK);
    if (block && !target.closest("a, .embed-actions, .internal-link, .clickable") && open(block)) e.preventDefault();
  };
  dom.addEventListener("mouseover", hover);
  dom.addEventListener("click", click);
  return {
    destroy() {
      dom.removeEventListener("mouseover", hover);
      dom.removeEventListener("click", click);
      for (const button of Array.from(dom.querySelectorAll(".m3e-action"))) button.remove();
    },
  };
});

/** 編集表示に足す部品。設定に合わせて選ぶ */
export const editing = (reader: M3eReader): Extension[] => [
  ...(reader.settings.progress ? [progress] : []),
  ...(reader.settings.diagrams ? [diagrams(reader)] : []),
];
