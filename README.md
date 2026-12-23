# HonestSale

**Find sale prices that break the EU 30-day rule, before a regulator does.**

[Open HonestSale](https://shamseldeen1.github.io/HonestSale/) pick a product, and peel off its sale sticker. Or press *Try an example shop*.

![A dark shop window with four products and a yellow sale sticker that peels off to show the real discount](docs/screenshot.png)

## The problem

In the EU, a "was" price must be the lowest price of at least the 30 days before the sale. A shop that
raises a price from 89 to 129, and then sells at "129 → 89, −31%", is advertising a discount of 0%.

Most tools for this rule are shop plugins. They record prices from the day you install them, so they can't
say anything about the sales you already ran. HonestSale reads a price history you already have, from any
shop system, and checks every past sale in it.

## What you get

- **Problem**, **honest** or **check by hand** for each sale, with the 30 days before it drawn as a row of price stickers
- The discount shown next to the real discount
- A CSV report
- Privacy: the file never leaves your computer. The page has no server, and its security policy blocks
  the page's code from sending data out.

## The file it needs

One row each time a price changed. `was_price` is empty when there was no sale.

```
product,date,price,was_price
Wireless headphones,2026-08-01,89.00,
Wireless headphones,2026-11-10,129.00,
Wireless headphones,2026-11-27,89.00,129.00
```

Dates can be `2026-11-27`, `27/11/2026` or `27.11.2026`. Commas, semicolons and prices like `1.299,00` work.

## Limits

- It is a first check, not legal advice. Countries may have their own rules for growing sales (there is a
  switch for that), new products, and food that spoils quickly.
- It only knows the prices in the file. Coupons, member prices and different prices per country are not checked.
- A price like `1.299` is refused, because it could be 1.30 or 1,299. Write `1299.00`.

## Run and test it

No installation. You need [Node.js](https://nodejs.org) 22 or newer for the tests, and any small web server for the page:

```
node --test
python -m http.server
```

Then open http://localhost:8000. [How it works](docs/HOW-IT-WORKS.md) explains the code step by step.

## Sources

[Directive 98/6/EC, Article 6a](https://eur-lex.europa.eu/eli/dir/1998/6/2022-05-28) and the
[EU Court of Justice, case C-330/23](https://curia.europa.eu/jcms/upload/docs/application/pdf/2024-09/cp240152en.pdf).
The fonts are Bowlby One and Familjen Grotesk, under the SIL Open Font License.

Built by Shams Eldin Wasiya with help from Claude Code. MIT License.
