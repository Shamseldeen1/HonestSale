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

const REST = 17, OFF = 55;                          // how far the corner lifts by itself, and when we call it peeled

/** Connects the drawing, the mouse and the slider. onOff runs when a person has peeled the sticker. */
export function setUpSticker(svg, slider, onOff) {
  const part = (id) => svg.querySelector(id);
  let moving = 0, from = null;

  const draw = () => {
    const amount = slider.value / 100, { stuck, flap } = fold(amount);
    part("#stuck-shape").setAttribute("points", path(stuck));
    part("#flap").setAttribute("points", path(flap));
    part("#shade").setAttribute("points", path(flap.map(([x, y]) => [x + 10, y + 12])));
    // Near the end the sticker leaves the page, so it fades instead of covering the title.
    const fade = Math.max(0, Math.min(1, (0.7 - amount) / 0.2));
    part("#flap").style.opacity = String(fade);
    part("#shade").style.opacity = String(fade * 0.16);
  };
  const set = (value) => { slider.value = value; draw(); };
  const byHand = () => { cancelAnimationFrame(moving); if (slider.value >= OFF) onOff(); };
  slider.addEventListener("input", () => { draw(); byHand(); });

  // Dragging: how far did the pointer move towards the top left corner?
  svg.addEventListener("pointerdown", (e) => {
    cancelAnimationFrame(moving);
    from = { x: e.clientX, y: e.clientY, value: Number(slider.value) };
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener("pointermove", (e) => {
    if (!from) return;
    const moved = (from.x - e.clientX) + (from.y - e.clientY);
    set(from.value + (moved / (2 * svg.clientWidth)) * 100);
    byHand();
  });
  const stop = () => { from = null; };
  svg.addEventListener("pointerup", stop);
  svg.addEventListener("pointercancel", stop);

  /** Put on a fresh sticker. Its corner lifts a little, to show that it can be peeled. */
  return function stick(still) {
    cancelAnimationFrame(moving);
    if (still) { set(REST); return; }
    set(0);
    svg.classList.remove("slap");
    svg.getBoundingClientRect();                    // makes the browser start the animation again
    svg.classList.add("slap");
    const start = performance.now() + 450;
    moving = requestAnimationFrame(function step(now) {
      const t = Math.max(0, Math.min(1, (now - start) / 700));
      set(REST * (1 - (1 - t) ** 3));
      if (t < 1) moving = requestAnimationFrame(step);
    });
  };
}
