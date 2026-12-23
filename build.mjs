// main.js と styles.css を作る。見た目の元は m3e-markdown.css(スニペット)で、プラグインはそこに自分の部品の分だけを足す
import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";

await build({ entryPoints: ["src/main.ts"], outfile: "main.js", bundle: true, minify: true, format: "cjs", target: "es2022", external: ["obsidian", "@codemirror/state", "@codemirror/view"] });
const css = await Promise.all(["m3e-markdown.css", "src/plugin.css", "src/app.css"].map((f) => readFile(f, "utf8")));
await writeFile("styles.css", css.join("\n"));
