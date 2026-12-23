# How HonestSale works

| File | Its one job |
|---|---|
| `js/csv.js` | Read and write CSV files and dates |
| `js/audit.js` | **The rule.** Decide if each sale is honest |
| `js/sticker.js` | Fold the sale sticker at the top of the page |
| `js/scene.js` | The pictures and the motion: shop window, moving belt, scanner, thirty days |
| `js/show.js` | Small helpers: money, percent, and which drawing fits a product name |
| `js/app.js` | Show the answers on the page, and connect the parts |
| `tests/audit.test.mjs` | Prove that the rule is right |

The rule knows nothing about the page. That is why it can be tested in a tenth of a second, and why it could
move to a server or a shop plugin later without changes.

## Follow one sale

The headphones from the example file:

| Date | Price | Was |
|---|---|---|
| 1 Aug | 89 | |
| 10 Nov | 129 | |
| 27 Nov | 89 | 129 |

1. `readPrices()` turns text into rows. Money becomes whole cents (89.00 → 8900), because computers make tiny
   mistakes with decimals. Dates become day numbers, so "30 days before" is a subtraction.
2. `audit()` groups the rows by product, sorts them by date, and finds each row where a sale starts.
3. `pricesBefore()` collects every price that was in force in the 30 days before 27 November. The window begins
   on 28 October. **The 89 was set in August, but it was still the price on 28 October, so it counts.**
   Forgetting this is the easiest mistake to make here.
4. The lowest is 89. The label said 129. 129 is higher than 89, so the verdict is **problem**.
5. The real discount is 1 − 89/89 = 0%.

## Three decisions worth understanding

**Why "check by hand" exists.** If the file shows only 15 days before a sale, we can't say the sale was honest.
But if a lower price already appears in those 15 days, we *can* say it was a problem: more history could only
make the lowest price lower. So a short history can prove a problem, but never prove that a sale was fine.

**Growing sales.** A coat goes 200 → 160 → 120 without a break. Strictly, the second step must say "was 160".
Article 6a(5) lets countries allow "was 200". The switch on the page turns this on. If the price goes back up in
between, the sale is broken and the exception ends.

**Exactly 30 days.** One test ends a cheap price 30 days before the sale (does not count) and another ends it
29 days before (counts). Rules with limits break at the limit, so that is where to test.

## The sticker that peels

The sticker is a square with sides of 400. `fold()` cuts it along a diagonal line, `x + y = c`. The part below the
line has been peeled. To draw the folded part, each corner is mirrored over the line: the point `(x, y)` lands on
`(c − y, c − x)`. A test checks that the stuck part and the folded part together are always as big as the whole
sticker, so no paper is lost. The slider does the same job as the mouse, so the page also works with a keyboard.

## The pictures and the motion

- The products are drawings inside `index.html`, so nothing is loaded from another website. `pictureFor()` picks a
  drawing by looking for words in the product name, and shows a box when it does not know the product.
- The products in the window use the example shop, checked by the same `audit()`. If the rule changed, the window would too.
- Moving things can make some people feel ill. "Stop motion" stops everything, and the page also respects the
  "reduce motion" setting of the visitor's computer.

## Safety

- Text from the file is added with `textContent`, never as HTML, so a product named `<script>` is just a name.
- The `Content-Security-Policy` line in `index.html` contains `connect-src 'none'`: page code can't send data out.
- In the report, a cell that starts with `=` gets a `'` in front, so Excel does not run it as a formula.

## Try it

1. In `js/audit.js`, change `WINDOW = 30` to `29`, run `node --test`, and read which test fails and why. Then put it back.
2. Add a product to `sample.csv` and `js/sample.js` that is honest, and one that is not. Guess the verdicts first.
3. Add a "biggest difference first" order to the results in `js/app.js`.

## Questions to answer without looking

- Why must the August price count for a sale in November?
- Why can a 15-day history prove a problem but not an honest sale?
- Why are prices stored as cents?
- What stops the page from sending the file away?
