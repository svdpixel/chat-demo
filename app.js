import { presets, readConfig, linkFor, validItems } from "./catalog.js";
import { createChat, money } from "./chat.js";

const $ = (s) => document.querySelector(s);
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
function icon(id) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg"),
    use = document.createElementNS(ns, "use");
  use.setAttribute("href", "#" + id);
  svg.setAttribute("aria-hidden", "true");
  svg.append(use);
  return svg;
}
function button(text, handler, cls) {
  const b = el("button", cls, text);
  b.type = "button";
  b.onclick = handler;
  return b;
}
const stream = $("#stream"),
  quick = $("#quick"),
  input = $("#composer input"),
  editor = $("#editor");
let config, chat, pending, feedback;
function toast(message) {
  clearTimeout(feedback);
  $("#toast").textContent = message;
  feedback = setTimeout(() => ($("#toast").textContent = ""), 3000);
}
function card(summary) {
  const block = el("div", "summary");
  block.append(el("h3", "", summary.title));
  const details = el("dl");
  for (const [label, value] of summary.rows) details.append(el("dt", "", label), el("dd", "", value));
  const sub = el("div", "subtotal", "Sample total");
  sub.append(el("b", "", summary.total));
  block.append(details, sub);
  return block;
}
function catalog(items) {
  const node = el("div", "catalog");
  for (const [name, price] of items) {
    const b = button("", () => send(name, true), "product");
    b.append(el("i", "dot"), el("b", "", name), el("span", "money", money(price)), icon("forward"));
    node.append(b);
  }
  return node;
}
function appendIncoming(response) {
  const row = el("div", "msg"),
    av = el("span", "mini"),
    body = el("div", "body");
  av.append(icon("spark"));
  const bubble = el("div", "bubble", response?.text);
  if (!response) {
    bubble.classList.add("typing");
    bubble.setAttribute("aria-label", "Assistant is typing");
    bubble.append(el("i"), el("i"), el("i"));
  }
  body.append(bubble);
  if (response?.items) body.append(catalog(response.items));
  if (response?.card) body.append(card(response.card));
  row.append(av, body);
  stream.append(row);
  return row;
}
function replies(buttons) {
  quick.replaceChildren();
  for (const label of buttons) quick.append(button(label, () => send(label)));
}
function send(text, selection = false) {
  text = text.trim();
  if (!text) return;
  if (pending) pending.finish();
  if (!config) return;
  input.value = "";
  const row = el("div", "msg me");
  row.append(el("div", "bubble", text));
  stream.append(row);
  const result = chat.answer(text, selection);
  quick.replaceChildren();
  const dots = appendIncoming();
  stream.scrollTop = stream.scrollHeight;
  const finish = () => {
    clearTimeout(pending.timer);
    pending = null;
    dots.remove();
    const newRow = appendIncoming(result);
    replies(result.buttons);
    stream.scrollTop = Math.min(
      stream.scrollHeight - stream.clientHeight,
      newRow.offsetTop - stream.offsetTop - 15,
    );
  };
  pending = { finish, timer: setTimeout(finish, 420) };
}
function start() {
  if (pending) clearTimeout(pending.timer);
  pending = null;
  input.value = "";
  chat = createChat(config);
  const now = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  stream.replaceChildren(el("div", "time", "Today, " + now));
  const greeting = chat.startMsg();
  appendIncoming(greeting);
  replies(greeting.buttons);
  stream.scrollTop = 0;
}
function apply(c) {
  config = c;
  const name = c.name;
  $("#name").textContent = name;
  $("#headline").textContent = name;
  $("#headline").className = name.length > 23 ? "xlong" : name.length > 13 ? "long" : "";
  $(".avatar").textContent =
    name.match(/\d{2}$/)?.[0] ||
    name
      .split(/\s+/)
      .filter((w) => w !== "&")
      .slice(0, 2)
      .map((w) => Array.from(w)[0])
      .join("")
      .toUpperCase();
  $("#lead").textContent = c.lead;
  $(".note").textContent =
    c.kind === "booking"
      ? "Sample services and prices · No real bookings"
      : "Sample products and prices · No real orders";
  document.title = name + " · Chat demo by SVD Pixel";
  const starters = $("#starters");
  starters.replaceChildren();
  const prompts = c.starters.slice();
  const amounts = c.items.map((it) => it[1]).sort((a, b) => a - b);
  prompts[1] = "What can I get for " + money(amounts[Math.floor((amounts.length - 1) / 2)]) + "?";
  for (const [i, p] of prompts.entries()) {
    const b = button(p, () => send(p));
    const tile = el("span");
    tile.append(icon(["bag", "tag", "clock"][i]));
    b.prepend(tile);
    b.append(icon("arrow"));
    starters.append(b);
  }
  start();
}
function init() {
  const editing = location.hash.startsWith("#edit/");
  const client = !!location.hash && !editing;
  const c = readConfig(editing ? "#" + location.hash.slice(6) : location.hash || "#cakes");
  $("#tools").hidden = client;
  $("#badge").hidden = !client;
  if (!c) {
    const error = el("section", "invalid");
    error.append(
      el("h2", "", "This demo link looks incomplete."),
      el("p", "", "Ask the sender for a fresh copy of the full link."),
    );
    $("main").replaceChildren(error);
    return;
  }
  apply(c);
}
$("#composer").onsubmit = (e) => {
  e.preventDefault();
  send(input.value);
};
$("#reset").onclick = () => {
  start();
  toast("Chat restarted");
};
window.addEventListener("hashchange", () => location.reload());
const rows = $("#inventory"),
  add = $("#add");
for (const [kind, p] of Object.entries(presets)) $("#preset").add(new Option(p.title, kind));
function rowState() {
  add.hidden = rows.children.length >= 8;
  for (const b of rows.querySelectorAll("button")) b.disabled = rows.children.length === 1;
}
function addItem(name = "", amount = "") {
  const row = el("div", "row"),
    product = el("input"),
    price = el("input");
  product.required = price.required = true;
  product.setAttribute("aria-label", "Item name");
  product.maxLength = 40;
  product.placeholder = "Name";
  product.value = name;
  price.type = "number";
  price.step = "0.01";
  price.min = "0";
  price.max = "99999";
  price.placeholder = "0.00";
  price.setAttribute("aria-label", "Price in USD");
  price.value = amount;
  const remove = button(
    "",
    () => {
      row.remove();
      rowState();
    },
    "iconBtn",
  );
  remove.setAttribute("aria-label", "Remove item");
  remove.append(icon("close"));
  row.append(product, price, remove);
  rows.append(row);
  rowState();
  return product;
}
function populate(c) {
  $("#preset").value = c.kind;
  $("#shop").value = c.name;
  $("#policy").value = c.policy;
  $("#welcome").value = c.welcome;
  $("#itemsLabel").textContent =
    c.kind === "booking" ? "Sample services" : c.kind === "cakes" ? "6-inch cakes" : "Sample products";
  rows.replaceChildren();
  for (const [name, amount] of c.items) addItem(name, amount);
  for (const el of editor.querySelectorAll("input,textarea")) el.setCustomValidity("");
}
$("#preset").onchange = (e) => populate(readConfig("#" + e.target.value));
add.onclick = () => addItem().focus();
$("#customize").onclick = () => {
  populate(config);
  editor.showModal();
  editor.scrollTop = 0;
};
for (const b of document.querySelectorAll(".dismiss")) b.onclick = () => b.closest("dialog").close();
$("#setup").oninput = () => {
  for (const el of editor.querySelectorAll("input,textarea")) el.setCustomValidity("");
};
$("#setup").onsubmit = (e) => {
  e.preventDefault();
  const c = readConfig("#" + $("#preset").value);
  for (const f of editor.querySelectorAll("input,textarea")) {
    if (!f.value.trim()) {
      f.setCustomValidity("Enter a value here.");
      f.reportValidity();
      return;
    }
  }
  c.name = $("#shop").value.trim();
  c.policy = $("#policy").value.trim();
  c.welcome = $("#welcome").value.trim();
  c.items = Array.from(rows.children, (row) => [row.children[0].value.trim(), Number(row.children[1].value)]);
  if (!validItems(c.items)) {
    const f = rows.querySelector("input");
    f.setCustomValidity("Use a different name for each item.");
    f.reportValidity();
    return;
  }
  editor.close();
  history.replaceState(null, "", linkFor(location.href, c).replace("#", "#edit/"));
  apply(c);
  toast("Updated. Copy the link to share your demo.");
};
$("#share").onclick = async () => {
  const url = linkFor(location.href, config);
  try {
    await navigator.clipboard.writeText(url);
    toast("Client link copied. Editor controls are hidden.");
  } catch {
    $("#shareValue").value = url;
    $("#shareBox").showModal();
    $("#shareValue").select();
  }
};
$("#shareValue").onclick = (e) => e.target.select();
if (window.visualViewport) {
  function resize() {
    if (!matchMedia("(max-width:850px)").matches) return;
    document.documentElement.style.setProperty("--height", window.visualViewport.height + "px");
    if (document.activeElement === input) stream.scrollTop = stream.scrollHeight;
  }
  window.visualViewport.addEventListener("resize", resize);
  resize();
}
init();
