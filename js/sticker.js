// The sticker that peels. Geometry only: it knows nothing about prices.
//
// Imagine a square sticker, side 400. We fold it along a diagonal line x + y = c.
// Everything below the line has been peeled. To draw the folded part, mirror it over the
// line: the point (x, y) lands on (c - y, c - x).
const SIDE = 400;

const path = (points) => points.map((p) => p.join(",")).join(" ");

/** amount: 0 = stuck down, 1 = gone. Returns the part still stuck, and the folded part. */
export function fold(amount) {
  const c = 2 * SIDE * (1 - amount);
  if (amount <= 0) return { stuck: [[0, 0], [SIDE, 0], [SIDE, SIDE], [0, SIDE]], flap: [] };
  if (c >= SIDE) {                                   // only the corner is lifted
    const k = c - SIDE;
    return { stuck: [[0, 0], [SIDE, 0], [SIDE, k], [k, SIDE], [0, SIDE]], flap: [[SIDE, k], [k, k], [k, SIDE]] };
  }
  const k = c - SIDE;                                // past the middle, so k is negative
  return { stuck: [[0, 0], [c, 0], [0, c]], flap: [[c, 0], [c, k], [k, k], [k, c], [0, c]] };
}

export function setUpSticker(svg, slider) {
  const part = (id) => svg.querySelector(id);
  const draw = () => {
    const amount = slider.value / 100, { stuck, flap } = fold(amount);
    part("#stuck-shape").setAttribute("points", path(stuck));
    part("#flap").setAttribute("points", path(flap));
    part("#shade").setAttribute("points", path(flap.map(([x, y]) => [x + 10, y + 12])));
    // Near the end the sticker leaves the page, so it fades instead of covering the title.
    const fade = String(Math.max(0, Math.min(1, (0.7 - amount) / 0.2)));
    part("#flap").style.opacity = fade;
    part("#shade").style.opacity = String(fade * 0.16);
  };
  const set = (value) => { slider.value = value; draw(); };
  slider.addEventListener("input", draw);

  // Dragging: how far did the pointer move towards the top left corner?
  let from = null;
  svg.addEventListener("pointerdown", (e) => {
    from = { x: e.clientX, y: e.clientY, value: Number(slider.value) };
    svg.setPointerCapture(e.pointerId);
    userTouched = true;
  });
  svg.addEventListener("pointermove", (e) => {
    if (!from) return;
    const moved = (from.x - e.clientX) + (from.y - e.clientY);
    set(from.value + (moved / (2 * svg.clientWidth)) * 100);
  });
  const stop = () => { from = null; };
  svg.addEventListener("pointerup", stop);
  svg.addEventListener("pointercancel", stop);

  // One small movement on arrival shows that the sticker can be peeled.
  let userTouched = false;
  slider.addEventListener("pointerdown", () => { userTouched = true; });
  slider.addEventListener("keydown", () => { userTouched = true; });
  const REST = 17;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) set(REST);
  else {
    draw();
    const start = performance.now() + 500;
    requestAnimationFrame(function step(now) {
      if (userTouched) return;
      const t = Math.max(0, Math.min(1, (now - start) / 900));
      set(REST * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(step);
    });
  }
}
