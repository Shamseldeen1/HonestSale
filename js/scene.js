// The pictures and the motion: the shop window, the belt, the scanner and the thirty nights.
// Every number shown here comes from the example shop and is checked by audit.js.
import { audit, OK, readPrices, REVIEW } from "./audit.js";
import { SAMPLE } from "./sample.js";
import { el, money, percent, picture, pictureFor } from "./show.js";

const $ = (id) => document.getElementById(id);
const latest = [...new Map(audit(readPrices(SAMPLE).rows).map((s) => [s.product, s])).values()];
const ON_SHELF = ["Desk lamp", "Wireless headphones", "Coffee grinder", "Winter coat"];

/** The four products in the window. onPick gets the sale that belongs to the product. */
export function setUpShelf(onPick) {
  const items = ON_SHELF.map((name) => {
    const sale = latest.find((s) => s.product === name);
    const tag = el("span", { className: "tag", textContent: percent(sale.claimed) });
    const button = el("button", { type: "button", className: "item" },
      tag, el("span", { className: "arch" }, picture(pictureFor(name))), el("span", { className: "name", textContent: name }));
    button.dataset.id = pictureFor(name);
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => pick(name));
    return { name, sale, tag, button };
  });
  $("shelf").append(...items.map((i) => i.button));
  const mark = (name) => items.forEach((i) => i.button.setAttribute("aria-pressed", String(i.name === name)));
  function pick(name) {
    mark(name);
    onPick(items.find((i) => i.name === name).sale);
  }
  return {
    pick,
    clear: () => mark(null),                    // the visitor typed other numbers
    reveal() {                                  // the sticker is off, so the tag tells the truth too
      const chosen = items.find((i) => i.button.getAttribute("aria-pressed") === "true");
      if (!chosen) return;
      chosen.tag.textContent = percent(chosen.sale.real);
      chosen.tag.classList.add("true");
    },
  };
}

function setUpBelt() {
  const colours = ["#ffe500", "#ff86b5", "#37dcf2", "#4be3a4", "#ff9a55", "#c9b3ff"];
  const known = latest.filter((s) => s.verdict !== REVIEW);     // never show a number we can't confirm
  const one = () => known.map((s, i) => {
    const text = s.verdict === OK ? `${s.product}: ${percent(s.claimed)} and honest`
      : `${s.product}: says ${percent(s.claimed)}, really ${percent(s.real)}`;
    const node = el("span", {}, picture(pictureFor(s.product)), text);
    node.style.setProperty("--c", colours[i % colours.length]);
    return node;
  });
  // Two equal halves. When the first half has moved out, the belt jumps back and nobody sees it.
  const half = () => [...one(), ...one(), ...one()];
  $("ticker").append(...half(), ...half());
}

/** Run something once, when it first comes into view. */
function whenSeen(node, run) {
  new IntersectionObserver((entries, watcher) => {
    if (entries.some((e) => e.isIntersecting)) { watcher.disconnect(); run(); }
  }, { threshold: 0.35 }).observe(node);
}

const noMotion = () => document.documentElement.classList.contains("still") || matchMedia("(prefers-reduced-motion: reduce)").matches;

function setUpScanner() {
  const words = { problem: "Problem", ok: "Honest", review: "Check" };
  const rows = latest.map((s) => {
    const stamp = el("i", { textContent: percent(s.claimed) });
    const row = el("div", {}, picture(pictureFor(s.product)), el("span", {}, el("b", { textContent: s.product }), `${money(s.was)} to ${money(s.price)}`), stamp);
    return { row, finish() { row.className = `done ${s.verdict}`; stamp.textContent = words[s.verdict]; } };
  });
  $("scan").append(el("hr"), ...rows.map((r) => r.row));
  whenSeen($("scan"), () => {
    if (noMotion()) { rows.forEach((r) => r.finish()); return; }
    $("scan").classList.add("run");
    rows.forEach((r, i) => setTimeout(r.finish, (2800 * (i + 0.7)) / rows.length));
  });
}

function setUpNights() {
  const box = document.querySelector(".nights");
  for (let i = 0; i < 30; i++) {                // 13 days at 89, then 17 days at 129
    const low = i < 13, night = el("span", { className: low ? "low" : "" });
    night.style.height = `${low ? (100 * 89) / 129 : 100}%`;
    night.style.transitionDelay = `${i * 35}ms`;
    box.append(night);
  }
  box.classList.add("wait");
  whenSeen(box, () => box.classList.remove("wait"));
}

export function setUpScene() {
  setUpBelt();
  setUpScanner();
  setUpNights();
  $("motion").addEventListener("click", () => {
    const still = document.documentElement.classList.toggle("still");
    $("motion").setAttribute("aria-pressed", String(still));
  });
}
