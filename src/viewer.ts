import { Modal, type App } from "obsidian";
import { animate, reduced } from "./motion";
import { t } from "./strings";
import { iconButton } from "./ui";

interface Place { x: number; y: number; z: number }
interface Grip { x: number; y: number; spread: number; moved: boolean }

/** 図の全画面表示。1本の指で動かし、2本で拡大し、2回たたくと全体と拡大を切り替える */
export class DiagramViewer extends Modal {
  private svg: SVGSVGElement;
  private w: number;
  private h: number;
  private from: DOMRect;
  private place: Place = { x: 0, y: 0, z: 1 };
  private fingers = new Map<number, { x: number; y: number }>();
  private grip: Grip = { x: 0, y: 0, spread: 0, moved: false };
  private tapped = 0;
  private paper: HTMLElement;
  private onResize = () => { this.place = this.whole(); this.put(); };

  constructor(app: App, source: SVGSVGElement) {
    super(app);
    this.from = source.getBoundingClientRect();
    const box = source.viewBox.baseVal;
    this.w = box?.width || this.from.width;
    this.h = box?.height || this.from.height;
    this.svg = source.cloneNode(true) as SVGSVGElement;
    // Obsidianの図は、地の色や線の色をまわりの箱の変数から受け取る
    const parent = source.parentElement;
    this.paper = this.contentEl.createDiv({ cls: "m3e-paper m3e-scope", attr: { "data-ignore-swipe": "true" } });
    this.paper.createDiv({ cls: `${parent?.className ?? ""} m3e-sheet-of-paper` }).append(this.svg);
  }

  onOpen() {
    this.containerEl.addClass("m3e-viewer");
    this.modalEl.setAttrs({ role: "dialog", "aria-label": t("diagram") });
    this.svg.setCssStyles({ width: `${this.w}px`, height: `${this.h}px`, maxWidth: "none" });
    iconButton(this.contentEl, "close", "m3e-close", t("close"), () => this.close()).focus({ preventScroll: true });
    const { paper } = this;
    paper.addEventListener("pointerdown", (e) => this.down(e));
    paper.addEventListener("pointermove", (e) => this.move(e));
    paper.addEventListener("pointerup", (e) => this.up(e));
    paper.addEventListener("pointercancel", (e) => this.up(e));
    paper.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.place = this.scaled(this.place.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY);
      this.put();
    }, { passive: false });
    this.scope.register([], "0", () => this.go(this.whole()));
    this.scope.register(null, "+", () => this.step(1.4));
    this.scope.register(null, "=", () => this.step(1.4));
    this.scope.register(null, "-", () => this.step(1 / 1.4));
    this.scope.register([], "ArrowLeft", () => this.pan(80, 0));
    this.scope.register([], "ArrowRight", () => this.pan(-80, 0));
    this.scope.register([], "ArrowUp", () => this.pan(0, 80));
    this.scope.register([], "ArrowDown", () => this.pan(0, -80));
    paper.win.addEventListener("resize", this.onResize);

    const fit = (this.place = this.whole());
    // 大きな図は、文字が読める大きさで先頭から見せる。2回たたけば全体に戻る
    if (fit.z < 0.9) {
      const z = 1.1;
      this.place = { x: Math.max(16, (paper.win.innerWidth - this.w * z) / 2), y: Math.max(56, fit.y + (this.h * (fit.z - z)) / 2), z };
    }
    this.put();
    const { from } = this;
    animate(this.svg, [{ transform: `translate(${from.left}px, ${from.top}px) scale(${from.width / this.w})` }, { transform: this.svg.style.transform }]);
  }

  onClose() {
    this.paper.win.removeEventListener("resize", this.onResize);
    this.contentEl.empty();
  }

  private whole(): Place {
    const { innerWidth: W, innerHeight: H } = this.paper.win, z = Math.min((W - 32) / this.w, (H - 220) / this.h);
    return { x: (W - this.w * z) / 2, y: (H - this.h * z) / 2 - 24, z };
  }

  /** (cx, cy) にある点を動かさずに倍率を変える */
  private scaled(want: number, cx: number, cy: number): Place {
    const { x, y, z } = this.place, to = Math.min(12, Math.max(this.whole().z * 0.7, want));
    return { x: cx - ((cx - x) * to) / z, y: cy - ((cy - y) * to) / z, z: to };
  }

  private put() {
    const { x, y, z } = this.place;
    this.svg.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
  }

  private go(to: Place) {
    const before = this.svg.style.transform;
    this.place = to;
    this.put();
    if (!reduced(this.paper.win)) animate(this.svg, [{ transform: before }, { transform: this.svg.style.transform }]);
    return false;
  }

  private step(by: number) {
    const { innerWidth, innerHeight } = this.paper.win;
    return this.go(this.scaled(this.place.z * by, innerWidth / 2, innerHeight / 2));
  }

  private pan(dx: number, dy: number) {
    return this.go({ ...this.place, x: this.place.x + dx, y: this.place.y + dy });
  }

  private hold(moved: boolean): Grip {
    const [a, b] = [...this.fingers.values()];
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.hypot(a.x - b.x, a.y - b.y), moved } : { ...a, spread: 0, moved };
  }

  private down(e: PointerEvent) {
    this.paper.setPointerCapture(e.pointerId);
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.grip = this.hold(false);
  }

  private move(e: PointerEvent) {
    if (!this.fingers.has(e.pointerId)) return;
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const last = this.grip, now = this.hold(true);
    if (!last.moved && !now.spread && Math.hypot(now.x - last.x, now.y - last.y) < 6) return;
    if (now.spread && last.spread) this.place = this.scaled((this.place.z * now.spread) / last.spread, now.x, now.y);
    this.place = { ...this.place, x: this.place.x + now.x - last.x, y: this.place.y + now.y - last.y };
    this.grip = now;
    this.put();
  }

  private up(e: PointerEvent) {
    if (!this.fingers.delete(e.pointerId)) return;
    if (this.fingers.size) { this.grip = this.hold(true); return; }
    const fit = this.whole();
    if (this.place.z < fit.z) { this.go(fit); return; }
    if (this.grip.moved || e.type !== "pointerup") return;
    const now = performance.now();
    if (now - this.tapped > 300) { this.tapped = now; return; }
    this.tapped = 0;
    this.go(this.place.z > fit.z * 1.05 ? fit : this.scaled(fit.z * 2.6, e.clientX, e.clientY));
  }
}
