// The screen. It asks audit.js for answers and only decides how to show them.
import { audit, OK, parseCents, PROBLEM, readPrices, REVIEW, summary, WINDOW } from "./audit.js";
import { isoDay, showDay, toCsv } from "./csv.js";
import { SAMPLE } from "./sample.js";

const $ = (id) => document.getElementById(id);
const money = (cents) => (cents / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 });
const percent = (x) => (Math.round(x * 100) > 0 ? `−${Math.round(x * 100)}%` : "0%");
const SHOW_AT_MOST = 200;               // a page with 20,000 charts would freeze

/** Make an element. Text goes in as text, never as HTML, so a file can't inject code. */
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// ---- the two labels at the top ----------------------------------------------
function drawLabels() {
  const [was, low, now] = ["q-was", "q-low", "q-now"].map((id) => parseCents($(id).value));
  if (!was || !low || now === null) return;            // still typing
  $("t-claimed").textContent = percent(1 - now / was);
  $("t-was").textContent = money(was);
  $("t-now").textContent = $("t-now2").textContent = money(now);
  const prior = Math.min(was, low), real = now < prior;
  $("t-real").textContent = real ? percent(1 - now / prior) : "Not a sale";
  $("t-real").classList.toggle("small", !real);
  $("t-low").textContent = real ? money(prior) : "";
}

// ---- one small chart per sale -------------------------------------------------
function chart(sale) {
  const NS = "http://www.w3.org/2000/svg", W = 350, H = 150, from = sale.day - 40, to = sale.day + 6;
  const x = (day) => ((Math.max(from, Math.min(to, day)) - from) / (to - from)) * W;
  const seen = sale.history.filter((r, i, all) => r.day <= to && (all[i + 1]?.day ?? Infinity) > from);
  const prices = [...seen.map((r) => r.price), sale.was];
  const top = Math.max(...prices), bottom = Math.min(...prices), room = top - bottom || 1;
  const y = (p) => 20 + ((top - p) / room) * (H - 55);
  const svg = document.createElementNS(NS, "svg");
  const add = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text) n.textContent = text;
    svg.append(n);
  };
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `Price of ${sale.product} around ${showDay(sale.day)}`);
  add("rect", { class: "window", x: x(sale.day - WINDOW), y: 6, width: x(sale.day) - x(sale.day - WINDOW), height: H - 28 });
  add("line", { class: "was", x1: 0, x2: W, y1: y(sale.was), y2: y(sale.was) });
  let d = "";
  seen.forEach((r, i) => {
    const end = seen[i + 1]?.day ?? to;
    d += `${i ? "L" : "M"}${x(r.day)},${y(r.price)}L${x(end)},${y(r.price)}`;
  });
  add("path", { class: "line", d });
  if (sale.prior !== null && !sale.usedFirstStep) {
    const i = seen.findIndex((r, n) => r.price === sale.prior && r.day < sale.day && (seen[n + 1]?.day ?? to) > sale.day - WINDOW);
    if (i >= 0) add("circle", { class: "low", cx: x(Math.max(seen[i].day, sale.day - WINDOW)), cy: y(sale.prior), r: 5 });
  }
  add("text", { x: x(sale.day - WINDOW), y: H - 6 }, "30 days before");
  add("text", { x: x(sale.day), y: H - 6, "text-anchor": "middle" }, "sale");
  return svg;
}

const TITLES = { [PROBLEM]: "Problem", [OK]: "Honest", [REVIEW]: "Check by hand" };

function card(sale) {
  const fact = (name, value) => el("div", {}, el("dt", { textContent: name }), el("dd", { textContent: value }));
  const facts = el("dl", { className: "facts" }, fact("Sale price", money(sale.price)), fact("Was price shown", money(sale.was)));
  if (sale.prior !== null) facts.append(fact("Lawful was price", money(sale.prior)));
  facts.append(fact("Discount shown", percent(sale.claimed)));
  if (sale.real !== null) facts.append(fact("Real discount", percent(sale.real)));
  return el("li", { className: sale.verdict },
    el("div", {}, el("h3", { textContent: sale.product }),
      el("p", {}, el("span", { className: "verdict", textContent: TITLES[sale.verdict] }), `, ${showDay(sale.day)}. ${sale.why}`), facts),
    chart(sale));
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

$("quick").addEventListener("input", drawLabels);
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
drawLabels();
