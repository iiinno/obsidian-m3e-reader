const PATHS = {
  toc: "M4 6h16M8 12h12M12 18h8",
  wrap: "M4 6h16M4 12h13a3 3 0 0 1 0 6h-4M15 15.5 12.5 18l2.5 2.5M4 18h4",
  cards: "M4 4.5h16v6.5H4zM4 14h16v5.5H4zM7 7.7h5M7 16.7h5",
  open: "M13.5 4.5h6v6M19.5 4.5l-8 8M10 5.5H4.5v14h14V14",
  close: "m6 6 12 12M18 6 6 18",
};

export function icon(parent: HTMLElement, name: keyof typeof PATHS) {
  parent.createSvg("svg", { cls: "m3e-icon", attr: { viewBox: "0 0 24 24", "aria-hidden": "true" } }).createSvg("path", { attr: { d: PATHS[name] } });
}

export function iconButton(parent: HTMLElement, name: keyof typeof PATHS, cls: string, label: string, onClick: (e: MouseEvent) => void) {
  const button = parent.createEl("button", { cls: `m3e-tool ${cls}`, attr: { type: "button", "aria-label": label } });
  icon(button, name);
  button.addEventListener("click", onClick);
  return button;
}
