import assert from "node:assert/strict";
import { test } from "node:test";
import { audit, OK, parseCents, PROBLEM, readPrices, REVIEW, summary } from "../js/audit.js";
import { parseCsv, parseDay, toCsv } from "../js/csv.js";

const check = (lines, options) => {
  const { rows, errors } = readPrices("product,date,price,was_price\n" + lines.join("\n"));
  assert.deepEqual(errors, []);
  return audit(rows, options);
};

test("an honest sale is ok", () => {
  const [s] = check(["Lamp,2026-01-01,100,", "Lamp,2026-03-01,70,100"]);
  assert.equal(s.verdict, OK);
  assert.equal(s.prior, 10000);
});

test("raising the price just before a sale is caught", () => {
  const [s] = check(["Lamp,2026-01-01,70,", "Lamp,2026-02-20,100,", "Lamp,2026-03-01,70,100"]);
  assert.equal(s.verdict, PROBLEM);
  assert.equal(s.prior, 7000);
  assert.equal(s.real, 0);                         // shown as -30%, really 0%
});

test("a second sale too soon must use the first sale's price", () => {
  const sales = check(["Lamp,2026-01-01,100,", "Lamp,2026-03-01,80,100", "Lamp,2026-03-05,100,",
                       "Lamp,2026-03-20,75,100"]);
  assert.deepEqual(sales.map((s) => s.verdict), [OK, PROBLEM]);
  assert.equal(sales[1].prior, 8000);
});

// The edge of the window: the cheap price must end 30 days before, not 29.
test("a cheap price that ended exactly 30 days before does not count", () => {
  const [s] = check(["Lamp,2026-01-01,60,", "Lamp,2026-01-30,100,", "Lamp,2026-03-01,70,100"]);
  assert.equal(parseDay("2026-03-01") - parseDay("2026-01-30"), 30);
  assert.equal(s.verdict, OK);
});
test("a cheap price that ended 29 days before does count", () => {
  const [s] = check(["Lamp,2026-01-01,60,", "Lamp,2026-01-31,100,", "Lamp,2026-03-01,70,100"]);
  assert.equal(s.prior, 6000);
  assert.equal(s.verdict, PROBLEM);
});

test("a growing sale depends on the country", () => {
  const lines = ["Lamp,2026-01-01,100,", "Lamp,2026-03-01,80,100", "Lamp,2026-03-08,60,100"];
  assert.deepEqual(check(lines).map((s) => s.verdict), [OK, PROBLEM]);
  assert.deepEqual(check(lines, { growing: true }).map((s) => s.verdict), [OK, OK]);
});
test("a break between two sales ends the growing sale", () => {
  const lines = ["Lamp,2026-01-01,100,", "Lamp,2026-03-01,80,100", "Lamp,2026-03-05,100,",
                 "Lamp,2026-03-08,60,100"];
  assert.equal(check(lines, { growing: true })[1].verdict, PROBLEM);
});

test("short history: not enough to approve, but enough to prove a problem", () => {
  assert.equal(check(["Lamp,2026-02-20,100,", "Lamp,2026-03-01,70,100"])[0].verdict, REVIEW);
  assert.equal(check(["Lamp,2026-02-20,90,", "Lamp,2026-03-01,70,100"])[0].verdict, PROBLEM);
});
test("no history at all, and a price that rises during a sale, go to a human", () => {
  assert.equal(check(["Lamp,2026-03-01,70,100"])[0].verdict, REVIEW);
  assert.equal(check(["Lamp,2026-01-01,100,", "Lamp,2026-03-01,70,100", "Lamp,2026-03-04,80,100"])[1].verdict, REVIEW);
});

test("rows may come in any order, and products do not mix", () => {
  const sales = check(["Lamp,2026-03-01,70,100", "Mug,2026-02-20,5,", "Lamp,2026-01-01,100,"]);
  assert.deepEqual(summary(sales), { sales: 1, problems: 0, ok: 1, review: 0 });
});
test("a repeated daily row is one sale, not many", () => {
  assert.equal(check(["Lamp,2026-01-01,100,", "Lamp,2026-03-01,70,100", "Lamp,2026-03-02,70,100"]).length, 1);
});

test("money in European and English style", () => {
  assert.equal(parseCents("1.299,00 €"), 129900);
  assert.equal(parseCents("€1,299.00"), 129900);
  assert.equal(parseCents("19,9"), 1990);
  assert.equal(parseCents("1.299"), null);         // could be 1.30 or 1299: we refuse to guess
  assert.equal(parseCents("free"), null);
});
test("dates that do not exist are refused", () => {
  assert.equal(parseDay("2026-02-31"), null);
  assert.equal(parseDay("27.11.2026"), parseDay("2026-11-27"));
});
test("bad rows are reported with their line number", () => {
  const { rows, errors } = readPrices("sku;date;price;compare at price\nA;2026-01-01;10;\nB;soon;10;");
  assert.equal(rows.length, 1);
  assert.match(errors[0], /Row 3/);
});
test("a missing column is explained", () => {
  assert.match(readPrices("product,price\nA,1").errors[0], /date, was_price/);
});
test("csv survives quotes and blocks formulas", () => {
  assert.deepEqual(parseCsv('a,b\n"x, ""y""",2'), [["a", "b"], ['x, "y"', "2"]]);
  assert.equal(toCsv([["=1+1", -5]]), "'=1+1,-5\r\n");
});
test("the example shop shows every kind of result, and both copies are the same", async () => {
  const { SAMPLE } = await import("../js/sample.js");
  const { readFileSync } = await import("node:fs");
  const file = readFileSync(new URL("../sample.csv", import.meta.url), "utf8").replaceAll("\r", "");
  assert.equal(SAMPLE.trim(), file.trim());
  assert.deepEqual(summary(audit(readPrices(SAMPLE).rows)), { sales: 7, problems: 3, ok: 3, review: 1 });
});
test("the sticker folds without losing any paper", async () => {
  const { fold } = await import("../js/sticker.js");
  const area = (p) => Math.abs(p.reduce((sum, [x, y], i) => {
    const [a, b] = p[(i + 1) % p.length];
    return sum + x * b - a * y;
  }, 0)) / 2;
  for (const amount of [0.01, 0.25, 0.5, 0.51, 0.8, 1]) {
    const { stuck, flap } = fold(amount);
    assert.ok(Math.abs(area(stuck) + area(flap) - 400 * 400) < 0.01, `amount ${amount}`);
  }
});
