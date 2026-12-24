import { money } from "./chat.js";

// Only text belongs in the transcript. A quick reply carries its own optional
// selection value, so a shortened title can still identify a long product name.
const quickLimit = 13;
const titleLimit = 20;
function shorten(label, max) {
  const letters = Array.from(label);
  if (letters.length <= max) return label;
  return (
    letters
      .slice(0, max - 1)
      .join("")
      .trimEnd() + "…"
  );
}

function choices(items, actions) {
  const used = new Set(actions.map((t) => t.toLowerCase()));
  const replies = items.map(([name], i) => {
    const first = name.split(" ")[0];
    const shortFlavor =
      ["Strawberry Cloud", "Chocolate Silk", "Matcha Garden", "Mango Cream"].includes(name) &&
      items.filter(([s]) => s.split(" ")[0] === first).length === 1;
    let title = shorten(shortFlavor ? first : name, titleLimit);
    if (used.has(title.toLowerCase())) {
      title = shorten(i + 1 + ". " + name, titleLimit);
    }
    used.add(title.toLowerCase());
    return { title, item: name };
  });
  for (const title of actions) replies.push({ title: shorten(title, titleLimit) });
  return replies.slice(0, quickLimit);
}

// Keep long, multilingual menus and summaries within the sender's text budget.
function messages(text) {
  const encoder = new TextEncoder();
  const result = [];
  let rest = text;
  while (encoder.encode(rest).length > 1000) {
    let end = 0,
      bytes = 0;
    for (const letter of rest) {
      bytes += encoder.encode(letter).length;
      if (bytes > 1000) break;
      end += letter.length;
    }
    const breakAt = rest.lastIndexOf("\n", end);
    if (breakAt > 0) end = breakAt;
    result.push(rest.slice(0, end).trimEnd());
    rest = rest.slice(end).trimStart();
  }
  if (rest) result.push(rest);
  return result;
}
export function directMessage({ text, items = [], buttons = [] }) {
  const bubbles = messages(text);
  if (items.length) {
    const menu = items.map(([name, price]) => name + " — " + money(price)).join("\n");
    bubbles.push(...messages(menu));
  }
  return { bubbles, replies: choices(items, buttons) };
}
