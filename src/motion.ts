const FRAME = 1 / 240;

// M3 Expressive のばね(剛さ380、減衰0.8)を linear() に直す。styles.css の --m3e-base と同じ動き
function solve(stiff: number, damp: number): KeyframeAnimationOptions {
  const drag = 2 * Math.sqrt(stiff) * damp, points = [0];
  let x = 0, speed = 0, time = 0;
  for (let i = 1; i < 288; i++) {
    speed += (stiff * (1 - x) - drag * speed) * FRAME;
    x += speed * FRAME;
    time += FRAME;
    if (i % 4 === 0) points.push(+x.toFixed(4));
    if (Math.abs(1 - x) < 0.0025 && Math.abs(speed) < 0.06) break;
  }
  return { duration: time * 1000, easing: `linear(${points.join(",")},1)` };
}
export const BASE = solve(380, 0.8);

export const reduced = (win: Window) => win.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function animate(el: Element, frames: Keyframe[], options: KeyframeAnimationOptions = BASE): Animation | null {
  return reduced(el.win) ? null : el.animate(frames, options);
}

// 触れていないページで vibrate を呼ぶと、Chromiumがコンソールに警告を出す
export function tick(firm = false) {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(firm ? 12 : 6);
}
