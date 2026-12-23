// The screen. It asks audit.js for answers and only decides how to show them.
import { audit, OK, parseCents, PROBLEM, readPrices, REVIEW, summary, WINDOW } from "./audit.js";
import { isoDay, showDay, toCsv } from "./csv.js";
import { SAMPLE } from "./sample.js";
import { setUpScene, setUpShelf } from "./scene.js";
import { el, money, percent, picture, pictureFor } from "./show.js";
import { setUpSticker } from "./sticker.js";

const $ = (id) => document.getElementById(id);
const SHOW_AT_MOST = 200;               // a page with 20,000 charts would freeze

// ---- the sticker at the top ---------------------------------------------------
/** Put text in the drawing, smaller when it is longer, so it always fits. */
function fit(id, text, biggest) {
  $(id).textContent = text;
  $(id).style.fontSize = `${Math.min(biggest, 440 / text.length)}px`;
}

function drawSticker() {
  const [was, low, now] = ["q-was", "q-low", "q-now"].map((id) => parseCents($(id).value));
  if (!was || !low || now === null) {
    $("answer").textContent = "Write each price like 70.00.";
    return;
  }
  const claimed = percent(1 - now / was), prior = Math.min(was, low), real = percent(1 - now / prior);
  fit("o-claimed", claimed, 118);
  fit("u-real", real, 118);
  $("o-was").textContent = money(was);
  $("o-now").textContent = money(now);
  $("u-low").textContent = money(prior);
  $("answer").textContent = now >= prior ? `The sticker says ${claimed}, but this is not a sale.`
    : prior < was ? `The sticker says ${claimed}. The real discount is ${real}.` : `The sticker says ${claimed}, and that is honest.`;
  $("sticker-text").textContent = `Sale sticker. ${$("answer").textContent}`;
}

// ---- the 30 days before one sale, as a row of price stickers --------------------
function strip(sale) {
  const from = sale.day - WINDOW, parts = [];
  if (sale.history[0].day > from) parts.push({ days: Math.min(WINDOW, sale.history[0].day - from), price: null });
  sale.history.forEach((r, i) => {
    const start = Math.max(r.day, from), end = Math.min(sale.history[i + 1]?.day ?? sale.day, sale.day);
    if (end > start) parts.push({ days: end - start, price: r.price });
  });
  const top = Math.max(sale.price, ...parts.map((p) => p.price ?? 0));
  const tall = (price) => `${100 * (price / top)}%`;       // from zero, so heights compare fairly
  const days = el("div", { className: "days" });
  let marked = false;
  for (const p of parts) {
    const label = el("span", { textContent: p.price === null ? "no data" : money(p.price) });
    const bar = el("div", { className: "bar", title: `${p.price === null ? "No data" : money(p.price)} for ${p.days} day${p.days === 1 ? "" : "s"}` }, label);
    if (p.price === null) bar.classList.add("unknown");
    else {
      label.style.height = tall(p.price);
      if (!marked && !sale.usedFirstStep && p.price === sale.prior) { bar.classList.add("lowest"); marked = true; }
    }
    bar.style.flexGrow = p.days;
    days.append(bar);
  }
  const now = el("span", { textContent: money(sale.price) });
  now.style.height = tall(sale.price);
  return el("div", { className: "strip" }, days, el("div", { className: "now" }, now),
    el("small", { className: "ends" }, el("span", { textContent: "30 days before" }), el("span", { textContent: marked ? "yellow is the lowest" : "" })),
    el("small", { textContent: "The sale" }));
}

const TITLES = { [PROBLEM]: "Problem", [OK]: "Honest", [REVIEW]: "Check by hand" };

function card(sale) {
  const says = `The label said ${money(sale.was)}, so ${percent(sale.claimed)}.`;
  const really = sale.verdict !== PROBLEM ? "" : ` It should have said ${money(sale.prior)}` +
    (sale.real > 0 ? `, so ${percent(sale.real)}.` : ", so no discount at all.");
  return el("li", { className: sale.verdict },
    el("div", { className: "photo" }, picture(pictureFor(sale.product))),
    el("div", {}, el("h3", { textContent: sale.product }),
    el("p", {}, el("span", { className: "verdict", textContent: TITLES[sale.verdict] }), ` ${showDay(sale.day)}. ${says}${really}`),
    sale.verdict === PROBLEM ? "" : el("p", { textContent: sale.why }),
    strip(sale)));
}

// ---- results --------------------------------------------------------------------
let text = "", sales = [];

function drawList() {
  const wanted = $("filter").value;
  const list = sales.filter((s) => wanted === "all" || s.verdict === wanted);
  $("sales").replaceChildren(...list.slice(0, SHOW_AT_MOST).map(card));
  $("more").hidden = list.length > 0 && list.length <= SHOW_AT_MOST;
  $("more").textContent = list.length ? `Showing the first ${SHOW_AT_MOST} of ${list.length}. The report has all of them.` : "No sales in this group.";
}

function run(pickFilter = true) {
  const { rows, errors } = readPrices(text);
  sales = audit(rows, { growing: $("growing").checked });
  const n = summary(sales);
  $("results").hidden = false;
  $("tools").hidden = n.sales === 0;
  const plural = (count, word) => `${count.toLocaleString("en-GB")} ${word}${count === 1 ? "" : "s"}`;
  if (!n.sales) {
    $("result-title").textContent = rows.length ? "No sales found" : "This file can’t be checked";
    $("result-text").textContent = rows.length ? "No row has a was price that is higher than the price."
      : errors.length === 1 ? errors[0] : "No row could be read. The reasons are below.";
  } else {
    $("result-title").textContent = n.problems ? `${plural(n.problems, "sale")} with a problem` : "No problems found";
    $("result-text").textContent = `${plural(n.sales, "sale")} checked: ${n.problems} with a problem, ${n.ok} honest, ${n.review} to check by hand.`;
  }
  $("errors").hidden = errors.length === 0 || (!rows.length && errors.length === 1);
  $("errors").querySelector("summary").textContent = `${plural(errors.length, "row")} could not be read`;
  $("errors").querySelector("ul").replaceChildren(...errors.slice(0, 100).map((e) => el("li", { textContent: e })));
  if (pickFilter) $("filter").value = n.problems ? PROBLEM : n.review ? REVIEW : "all";
  if (n.sales) drawList(); else { $("sales").replaceChildren(); $("more").hidden = true; }
}

function start(newText) {
  text = newText;
  run();
  $("result-title").focus({ preventScroll: true });
  $("results").scrollIntoView();
}

const isStill = () => document.documentElement.classList.contains("still") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const shelf = setUpShelf((sale) => {
  $("q-was").value = money(sale.was);
  $("q-now").value = money(sale.price);
  $("q-low").value = money(sale.prior);
  drawSticker();
  stick(isStill());
});
const stick = setUpSticker($("sticker"), $("peel"), () => shelf.reveal());
$("quick").addEventListener("input", () => { shelf.clear(); drawSticker(); });
$("quick").addEventListener("submit", (e) => e.preventDefault());
$("sample").addEventListener("click", () => start(SAMPLE));
$("file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";                                   // so the same file can be chosen again
  if (file) start(await file.text());
});
$("growing").addEventListener("change", () => { if (text) run(false); });
$("filter").addEventListener("change", drawList);
$("download").addEventListener("click", () => {
  const cents = (c) => (c === null ? "" : c / 100), pct = (x) => (x === null ? "" : Math.round(x * 1000) / 10);
  const rows = [["product", "sale_start", "sale_price", "was_price_shown", "lowest_30_days", "discount_shown_pct", "real_discount_pct", "verdict", "reason"],
    ...sales.map((s) => [s.product, isoDay(s.day), cents(s.price), cents(s.was), cents(s.prior), pct(s.claimed), pct(s.real), TITLES[s.verdict], s.why])];
  const url = URL.createObjectURL(new Blob(["\uFEFF" + toCsv(rows)], { type: "text/csv" }));
  el("a", { href: url, download: "honestsale-report.csv" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
setUpScene();
shelf.pick("Wireless headphones");
