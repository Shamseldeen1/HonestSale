// Small helpers that every part of the page uses to show things.
export const money = (cents) => (cents / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 });

/** 0.301 -> "−30%". Only a free product may say −100%, so 99.9% stays −99%. */
export const percent = (x) => {
  const n = x < 1 ? Math.min(99, Math.round(x * 100)) : 100;
  return n > 0 ? `−${n}%` : "0%";
};

/** Make an element. Text goes in as text, never as HTML, so a file can't inject code. */
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const PICTURES = [[/headphone|earbud|headset/i, "headphones"], [/lamp|light/i, "lamp"], [/coffee|grinder|mill/i, "grinder"],
  [/coat|jacket|dress|shirt/i, "coat"], [/phone|case/i, "phone"], [/\bmat\b|yoga/i, "mat"]];

/** Which drawing fits this product name? A box when we don't know. */
export const pictureFor = (name) => PICTURES.find(([words]) => words.test(name))?.[1] ?? "box";

export function picture(id) {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), use = document.createElementNS(NS, "use");
  svg.setAttribute("viewBox", "0 0 200 200");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", `#p-${id}`);
  svg.append(use);
  return svg;
}
