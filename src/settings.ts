import { Platform, PluginSettingTab, type SettingDefinition, type SettingDefinitionItem } from "obsidian";
import type M3eReader from "./main";
import { japanese, t, type Text } from "./strings";

export interface Settings {
  app: boolean;
  seed: "mado" | "accent" | "custom";
  seedColor: string;
  font: "system" | "obsidian";
  codeTools: boolean;
  codeWrap: boolean;
  tableTools: boolean;
  tableCards: boolean;
  progress: boolean;
  callouts: boolean;
  diagrams: boolean;
  footnotes: boolean;
  contentsButton: boolean;
  scrubber: boolean;
}

export const DEFAULTS: Settings = {
  app: true, seed: "mado", seedColor: "#006876", font: "system",
  codeTools: true, codeWrap: true, tableTools: true, tableCards: false,
  progress: true, callouts: true, diagrams: true, footnotes: true,
  contentsButton: true, scrubber: true,
};

// data.json は手で書き換えられるので、知っている項目の正しい型の値だけを受け取る
export function parse(data: unknown): Settings {
  const out: Settings = { ...DEFAULTS };
  if (typeof data !== "object" || data === null) return out;
  const raw = data as Record<string, unknown>;
  if (raw.seed === "accent" || raw.seed === "custom") out.seed = raw.seed;
  if (raw.font === "obsidian") out.font = raw.font;
  if (typeof raw.seedColor === "string" && /^#[0-9a-f]{6}$/i.test(raw.seedColor)) out.seedColor = raw.seedColor;
  for (const key of Object.keys(DEFAULTS) as (keyof Settings)[]) {
    const value = raw[key];
    if (typeof DEFAULTS[key] === "boolean" && typeof value === "boolean") Object.assign(out, { [key]: value });
  }
  return out;
}

export class SettingTab extends PluginSettingTab {
  constructor(private reader: M3eReader) {
    super(reader.app, reader);
  }

  getControlValue(key: string): unknown {
    return this.reader.settings[key as keyof Settings];
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    await this.reader.change({ [key]: value });
    this.refreshDomState();
  }

  getSettingDefinitions(): SettingDefinitionItem<keyof Settings>[] {
    const has = (key: "codeTools" | "tableTools") => () => this.reader.settings[key];
    const toggle = (key: Text & keyof Settings, desc: Text, visible?: () => boolean): SettingDefinition<keyof Settings> =>
      ({ name: t(key), desc: t(desc), control: { type: "toggle", key }, visible });
    return [
      {
        type: "group", heading: t("look"), items: [
          ...(Platform.isMobile ? [] : [toggle("app", "appDesc")]),
          { name: t("seed"), desc: t("seedDesc"), control: { type: "dropdown", key: "seed", options: { mado: t("seedMado"), accent: t("seedAccent"), custom: t("seedCustom") } } },
          { name: t("seedColor"), control: { type: "color", key: "seedColor" }, visible: () => this.reader.settings.seed === "custom" },
          { name: t("font"), control: { type: "dropdown", key: "font", options: { system: t("fontSystem"), obsidian: t("fontObsidian") } } },
        ],
      },
      {
        type: "group", heading: t("parts"), items: [
          toggle("codeTools", "codeToolsDesc"),
          toggle("codeWrap", "codeWrapDesc", has("codeTools")),
          toggle("tableTools", "tableToolsDesc"),
          toggle("tableCards", "tableCardsDesc", has("tableTools")),
          toggle("progress", "progressDesc"),
          ...(japanese ? [toggle("callouts", "calloutsDesc")] : []),
          toggle("diagrams", "diagramsDesc"),
          toggle("contentsButton", "contentsButtonDesc"),
          ...(Platform.isMobile ? [toggle("footnotes", "footnotesDesc"), toggle("scrubber", "scrubberDesc")] : []),
        ],
      },
    ];
  }
}
