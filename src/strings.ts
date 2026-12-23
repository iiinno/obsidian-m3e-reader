import { getLanguage } from "obsidian";

const ja = {
  contents: "目次",
  openContents: "目次を開く",
  back: "元の場所へ",
  wrap: "長い行を折り返す",
  all: "すべて表示({n}行)",
  rows: "{n}行",
  cards: "1行ずつのカードで見る",
  zoom: "図を大きく見る",
  close: "閉じる",
  diagram: "図",
  footnote: "脚注 {n}",
  scrub: "文書の中を動く",
  code: "コード", shell: "シェル", diff: "差分", text: "テキスト",

  newNote: "ノートを作る",

  look: "見た目",
  app: "Obsidian全体に広げる", appDesc: "タブ、サイドバー、メニュー、設定の画面も同じ見た目にします。切ると、ノートの中だけが変わります。",
  seed: "色のもと",
  seedDesc: "ここから色相だけを取ります。どの色でも、文字の読みやすさは変わりません。",
  seedMado: "青緑(mado と同じ)", seedAccent: "Obsidianのアクセントカラー", seedCustom: "好きな色",
  seedColor: "好きな色",
  font: "本文の書体",
  fontSystem: "端末の標準", fontObsidian: "Obsidianの設定",
  parts: "部品",
  codeTools: "コードの操作", codeToolsDesc: "折り返しのボタンを置き、長いコードを畳みます。",
  codeWrap: "長い行を折り返す", codeWrapDesc: "コードの右上のボタンでも切り替えられます。",
  tableTools: "表の操作", tableToolsDesc: "はみ出す表に、カード表示へ切り替えるボタンを置きます。",
  tableCards: "はみ出す表をカードで見る", tableCardsDesc: "表の右上のボタンでも切り替えられます。",
  progress: "確認の欄の進み具合", progressDesc: "確認の欄が3つ以上ある一覧の上に、済んだ割合を波で示します。",
  callouts: "囲みの日本語の題", calloutsDesc: "題を書いていない囲みを「メモ」「注意」のように表示します。",
  diagrams: "図の拡大", diagramsDesc: "図を押すと画面いっぱいに開き、動かしながら見られます。",
  footnotes: "脚注をその場で読む", footnotesDesc: "スマートフォンで脚注の番号を押すと、本文から離れずに中身を開きます。",
  contentsButton: "目次のボタン", contentsButtonDesc: "読み進めると右下に現れ、読んだ割合を縁に示します。打っている間は隠れます。",
  scrubber: "長いノートのつまみ", scrubberDesc: "スマートフォンで長いノートを動かしている間、右の縁に現れます。",
};

const en: typeof ja = {
  contents: "Contents",
  openContents: "Open contents",
  back: "Back to position",
  wrap: "Wrap long lines",
  all: "Show all ({n} lines)",
  rows: "{n} rows",
  cards: "View rows as cards",
  zoom: "Enlarge diagram",
  close: "Close",
  diagram: "Diagram",
  footnote: "Footnote {n}",
  scrub: "Move through the note",
  code: "Code", shell: "Shell", diff: "Diff", text: "Text",

  newNote: "New note",

  look: "Look",
  app: "Style the whole app", appDesc: "Also restyles tabs, sidebars, menus and settings. When off, only notes change.",
  seed: "Seed color",
  seedDesc: "Only the hue is used, so text stays readable with any color.",
  seedMado: "Teal (same as mado)", seedAccent: "Obsidian accent color", seedCustom: "Custom",
  seedColor: "Custom color",
  font: "Text font",
  fontSystem: "System", fontObsidian: "Obsidian setting",
  parts: "Parts",
  codeTools: "Code tools", codeToolsDesc: "Adds a wrap button and folds long code.",
  codeWrap: "Wrap long lines", codeWrapDesc: "You can also use the button on each code block.",
  tableTools: "Table tools", tableToolsDesc: "Adds a card view button to tables that overflow.",
  tableCards: "Show overflowing tables as cards", tableCardsDesc: "You can also use the button on each table.",
  progress: "Checklist progress", progressDesc: "Shows progress as a wave on lists with three or more checkboxes.",
  callouts: "Localized callout titles", calloutsDesc: "Translates default callout titles when Obsidian is set to Japanese.",
  diagrams: "Diagram viewer", diagramsDesc: "Opens diagrams full screen, with pan and zoom.",
  footnotes: "Read footnotes in place", footnotesDesc: "On phones, tapping a footnote number opens it without leaving the text.",
  contentsButton: "Contents button", contentsButtonDesc: "Appears at the bottom right as you read, with progress around its edge.",
  scrubber: "Scrub handle for long notes", scrubberDesc: "On phones, appears at the right edge while a long note is moving.",
};

export const japanese = getLanguage() === "ja";
const table = japanese ? ja : en;
export type Text = keyof typeof ja;
export const t = (key: Text, n?: string | number) => (n === undefined ? table[key] : table[key].replace("{n}", String(n)));

// Obsidianは、題のない囲みに種類の名前を英語で入れる
export const CALLOUTS: Record<string, string> = {
  note: "メモ", info: "情報", todo: "やること", tip: "ヒント", hint: "ヒント", important: "重要",
  warning: "注意", attention: "注意", caution: "警告", danger: "危険", error: "エラー", bug: "不具合",
  failure: "失敗", fail: "失敗", missing: "不足", success: "完了", check: "完了", done: "完了",
  question: "質問", help: "質問", faq: "よくある質問", example: "例", quote: "引用", cite: "引用",
  abstract: "要約", summary: "要約", tldr: "要約",
};
