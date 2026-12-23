// The rule, in one file. No screen code here, so it can be tested on its own.
//
// Price Indication Directive 98/6/EC, Article 6a:
//   (1) Whoever announces a price reduction must show the PRIOR price.
//   (2) The prior price is the LOWEST price of at least the 30 days before the reduction.
//   (4) Countries may set a shorter period for products on sale for less than 30 days.
//   (5) Countries may let a reduction that keeps growing use the price before its first step.
// EU Court of Justice, C-330/23 (Aldi Süd): the "-20%" must be calculated from that prior price too.
import { findColumns, parseCsv, parseDay } from "./csv.js";

export const PROBLEM = "problem", OK = "ok", REVIEW = "review";
export const WINDOW = 30;

const COLUMNS = {
  product: ["product", "sku", "product id", "item", "name", "title", "handle", "variant sku"],
  date: ["date", "from", "valid from", "changed at", "start date", "created at"],
  price: ["price", "current price", "new price", "sale price", "selling price"],
  was: ["was price", "was", "compare at price", "old price", "reference price", "regular price",
        "strikethrough price"],
};

/** "1.299,00 €" and "1,299.00" are the same money. Prices become whole cents: no rounding surprises. */
export function parseCents(text) {
  let s = text.replace(/[^\d.,-]/g, "");
  if (!/\d/.test(s)) return null;
  const last = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  if (last >= 0) {
    const decimals = s.length - last - 1;
    const both = s.includes(",") && s.includes(".");
    // "1.299" could be one euro thirty or one thousand. Guessing could accuse an honest shop.
    if (decimals === 3 && !both && s.split(/[.,]/).length === 2) return null;
    if (decimals <= 2) s = s.slice(0, last).replace(/[.,]/g, "") + "." + s.slice(last + 1);
    else s = s.replace(/[.,]/g, "");
  }
  const value = Math.round(Number(s) * 100);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** CSV text -> { rows, errors }. A bad row is reported with its line, never silently dropped. */
export function readPrices(text) {
  const [header, ...lines] = parseCsv(text);
  if (!header) return { rows: [], errors: ["The file is empty."] };
  const col = findColumns(header, COLUMNS);
  const missing = Object.keys(COLUMNS).filter((k) => col[k] < 0);
  if (missing.length) {
    const label = { product: "product", date: "date", price: "price", was: "was_price" };
    return { rows: [], errors: [`Missing column: ${missing.map((k) => label[k]).join(", ")}. ` +
      "The file needs product, date, price and was_price."] };
  }
  const rows = [], errors = [];
  lines.forEach((cells, i) => {
    const get = (k) => cells[col[k]] ?? "";
    const day = parseDay(get("date")), price = parseCents(get("price"));
    const was = get("was") === "" ? null : parseCents(get("was"));
    const bad = !get("product") ? "no product name" : day === null ? `can't read the date "${get("date")}"`
      : price === null ? `can't read the price "${get("price")}"`
      : get("was") !== "" && was === null ? `can't read the was price "${get("was")}"` : null;
    if (bad) errors.push(`Row ${i + 2}: ${bad}. This row was not checked.`);
    else rows.push({ product: get("product"), day, price, was });
  });
  return { rows, errors };
}

/** Every price that was in force at some moment in the 30 days before `start`. */
function pricesBefore(history, start) {
  const from = start - WINDOW;
  const inside = history.filter((r) => r.day >= from && r.day < start);
  // The price set before the window began was still in force when it began,
  // unless a new price started on exactly that first day.
  const earlier = history.filter((r) => r.day < from).at(-1);
  if (earlier && inside[0]?.day !== from) inside.unshift(earlier);
  return inside;
}

function judge(history, i, { growing }, run) {
  const row = history[i];
  const before = pricesBefore(history.slice(0, i), row.day);
  const result = { product: row.product, day: row.day, price: row.price, was: row.was,
                   claimed: 1 - row.price / row.was, prior: null, real: null };

  // Article 6a(5): only for a sale without a break, whose price only went down.
  if (growing && run && row.price < run.price && run.prior !== null) {
    result.prior = run.prior;
    result.usedFirstStep = true;
  } else if (before.length) {
    result.prior = Math.min(...before.map((r) => r.price));
  }
  if (result.prior === null) {
    return { ...result, verdict: REVIEW, why: "There is no price before this sale in the file." };
  }
  result.real = 1 - row.price / result.prior;

  const daysKnown = row.day - history[0].day;
  if (row.was > result.prior) {
    // Even with a short history this is certain: older prices could only make the lowest price lower.
    const why = row.price >= result.prior
      ? "This was not a discount. The product had been this cheap, or cheaper, in the 30 days before."
      : "The was price is higher than the lowest price of the 30 days before.";
    return { ...result, verdict: PROBLEM, why };
  }
  if (daysKnown < WINDOW && !result.usedFirstStep) {
    return { ...result, verdict: REVIEW,
             why: `The file only shows ${daysKnown} days before this sale. The rule needs 30.` };
  }
  return { ...result, verdict: OK, why: "The was price is not higher than the lowest price of the 30 days before." };
}

/** Check every sale. options.growing = the country allows Article 6a(5). */
export function audit(rows, options = {}) {
  const products = Map.groupBy(rows, (r) => r.product);
  const sales = [];
  for (const [, list] of products) {
    const history = list.toSorted((a, b) => a.day - b.day);
    let run = null;                      // the sale that is going on now, if any
    history.forEach((row, i) => {
      if (row.was === null || row.was <= row.price) { run = null; return; }
      if (run && row.price === run.price && row.was === run.was) return;     // same sale, repeated row
      let result;
      if (run && row.price > run.price) {
        result = { product: row.product, day: row.day, price: row.price, was: row.was,
                   claimed: 1 - row.price / row.was, prior: null, real: null, verdict: REVIEW,
                   why: "The price went up during a sale. The rule does not say clearly what to do here." };
      } else result = judge(history, i, options, run);
      result.history = history;
      sales.push(result);
      run = { price: row.price, was: row.was, prior: result.prior };
    });
  }
  return sales;
}

export function summary(sales) {
  const count = (v) => sales.filter((s) => s.verdict === v).length;
  return { sales: sales.length, problems: count(PROBLEM), ok: count(OK), review: count(REVIEW) };
}
