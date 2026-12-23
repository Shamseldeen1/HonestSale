// Reads and writes CSV files. No library, so there is nothing to install and nothing to trust.

/** Turn CSV text into rows of cells. Understands "quoted, cells" and the ; that European Excel uses. */
export function parseCsv(text) {
  text = text.replace(/^\uFEFF/, "");
  const firstLine = text.split(/\r?\n/, 1)[0];
  const count = (mark) => firstLine.split(mark).length;
  const comma = [",", ";", "\t"].reduce((best, mark) => (count(mark) > count(best) ? mark : best));

  const rows = [];
  let row = [], cell = "", quoted = false;
  const endCell = () => { row.push(cell.trim()); cell = ""; };
  const endRow = () => { endCell(); if (row.some((c) => c !== "")) rows.push(row); row = []; };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }   // "" inside quotes is one "
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === comma) endCell();
    else if (ch === "\n") endRow();
    else if (ch !== "\r") cell += ch;
  }
  endRow();
  return rows;
}

/** Find our columns even when the shop calls them something else. */
export function findColumns(header, names) {
  const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const cells = header.map(clean);
  const found = {};
  for (const [key, aliases] of Object.entries(names)) {
    found[key] = cells.findIndex((c) => aliases.some((a) => clean(a) === c));
  }
  return found;
}

export function toCsv(rows) {
  return rows.map((row) => row.map((value) => {
    let s = String(value ?? "");
    // A cell that starts with = + - @ can run as a formula in Excel. A ' in front stops that.
    if (typeof value !== "number" && /^[=+\-@\t]/.test(s)) s = "'" + s;
    return /[",\n;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  }).join(",")).join("\r\n") + "\r\n";
}

const DAY = 86400000;

/** Dates are kept as whole day numbers, so "30 days before" is simple subtraction.
 *  Accepts 2026-11-27, 27/11/2026 and 27.11.2026 (day first). */
export function parseDay(text) {
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(text), y, mo, d;
  if (m) [, y, mo, d] = m.map(Number);
  else if ((m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(text))) [, d, mo, y] = m.map(Number);
  else return null;
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;   // 31 February
  return date.getTime() / DAY;
}

export function showDay(day) {
  return new Date(day * DAY).toLocaleDateString("en-GB",
    { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export const isoDay = (day) => new Date(day * DAY).toISOString().slice(0, 10);
