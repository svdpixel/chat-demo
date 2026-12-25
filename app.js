import { presets, readConfig, linkFor, validItems } from "./catalog.js";
import { createChat } from "./chat.js";
import { directMessage } from "./dm.js";
import { requestReply } from "./session.js";
const $ = (s) => document.querySelector(s);
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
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
let config, guidedChat, pending, feedback;
const turns = [];
const unavailable = $("#unavailable");
function toast(message) {
  clearTimeout(feedback);
  $("#toast").textContent = message;
  feedback = setTimeout(() => ($("#toast").textContent = ""), 3000);
}

const log = $("#messages");
const starters = $("#starters");
const emojis = $("#emojiList");
function setEmojis(open) {
  emojis.hidden = !open;
  $("#emoji").setAttribute("aria-expanded", String(open));
}
const syncInput = () => ($(".send").disabled = !!pending || !input.value.trim());
input.addEventListener("input", syncInput);
for (const emoji of ["😊", "😍", "❤️", "🙌", "👍", "🎉", "🎂", "✨"]) {
  emojis.append(
    button(emoji, () => {
      const { selectionStart, selectionEnd } = input;
      if (input.value.length - selectionEnd + selectionStart + emoji.length <= input.maxLength) {
        input.setRangeText(emoji, selectionStart, selectionEnd, "end");
        syncInput();
      }
      setEmojis(false);
      input.focus();
    }),
  );
}
$("#emoji").onclick = () => setEmojis(emojis.hidden);
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#emoji,#emojiList")) setEmojis(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !emojis.hidden) {
    setEmojis(false);
    input.focus();
  }
});

function incoming(lines) {
  const row = el("div", "msg incoming");
  const av = el("span", "avatar mini", $(".business .avatar").textContent);
  av.setAttribute("aria-hidden", "true");
  const bubbles = el("div", "body");
  row.setAttribute("aria-label", config.name);
  if (!lines) {
    const dots = el("div", "bubble typing");
    dots.setAttribute("aria-label", "Typing");
    dots.append(el("i"), el("i"), el("i"));
    bubbles.append(dots);
  } else {
    for (const line of lines) bubbles.append(el("div", "bubble", line));
  }
  row.append(av, bubbles);
  log.append(row);
  return row;
}

function renderReply(result) {
  const { bubbles, replies } = directMessage(result);
  const row = incoming(bubbles);
  quick.replaceChildren();
  for (const { title, item } of replies) {
    const b = button(title, () => send(title, item));
    if (item && title !== item) b.title = item;
    quick.append(b);
  }
  quick.scrollLeft = 0;
  markOverflow();
  return { row, transcript: bubbles.join("\n") };
}
function markOverflow() {
  quick.classList.toggle("canScrollStart", quick.scrollLeft > 1);
  quick.classList.toggle("canScrollEnd", quick.scrollWidth - quick.clientWidth - quick.scrollLeft > 1);
}
quick.addEventListener("scroll", markOverflow, { passive: true });
new ResizeObserver(markOverflow).observe(quick);
// A mouse wheel can also move along the single swipeable row on a desktop.
quick.addEventListener(
  "wheel",
  (event) => {
    if (event.deltaX || event.ctrlKey || event.shiftKey || quick.scrollWidth <= quick.clientWidth) return;
    quick.scrollLeft += event.deltaY;
    event.preventDefault();
  },
  { passive: false },
);

function outgoing(text) {
  if (!log.childElementCount) {
    const now = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    log.append(el("div", "time", "Today " + now));
  }
  const row = el("div", "msg me");
  row.setAttribute("aria-label", "You");
  row.append(el("div", "bubble", text));
  log.append(row);
}

function send(text, item) {
  text = text.trim();
  if (!text || !config || pending) return;
  input.value = "";
  syncInput();
  setEmojis(false);
  starters.hidden = true;
  starters.replaceChildren();
  quick.replaceChildren();
  outgoing(text);
  respond(item ?? text, item !== undefined);
}

async function respond(message, selection) {
  unavailable.hidden = true;
  $("#retry").onclick = null;
  const controller = new AbortController();
  pending = controller;
  syncInput();
  const dots = incoming();
  stream.scrollTop = stream.scrollHeight;
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const result = guidedChat
      ? guidedChat.answer(message, selection)
      : await requestReply(config, turns, message, controller.signal);
    if (pending !== controller) return;
    dots.remove();
    const { row, transcript } = renderReply(result);
    if (!guidedChat) {
      turns.push({ customer: message, shop: transcript.slice(0, 1600) });
      if (turns.length > 10) turns.shift();
    }
    stream.scrollTop = Math.min(stream.scrollHeight - stream.clientHeight, row.offsetTop - 12);
  } catch (error) {
    if (pending !== controller) return;
    $("#unavailable p").textContent = error.limited
      ? "AI demo limit reached. Try again later."
      : error.incomplete
        ? "Claude’s reply was cut short. Please retry."
        : "Claude couldn’t reply. Please try again.";
    $("#retry").onclick = () => respond(message, selection);
    unavailable.hidden = false;
    stream.scrollTop = stream.scrollHeight;
  } finally {
    clearTimeout(timeout);
    dots.remove();
    if (pending === controller) {
      pending = null;
      syncInput();
    }
  }
}

function start(mode = "ai") {
  pending?.abort();
  pending = null;
  turns.length = 0;
  unavailable.hidden = true;
  $("#retry").onclick = null;
  input.value = "";
  syncInput();
  setEmojis(false);
  guidedChat = mode === "guided" ? createChat(config) : null;
  const label = guidedChat ? "Guided demo · AI off" : "Claude AI · Sample prices";
  $(".note").textContent = label + (config.kind === "booking" ? " · No real bookings" : " · No real orders");
  log.replaceChildren();
  quick.replaceChildren();
  starters.replaceChildren();
  starters.hidden = false;
  starters.append(el("p", "", "Tap to send a suggested question"));
  for (const question of config.starters.slice(0, 4)) {
    starters.append(button(question, () => send(question)));
  }
  stream.scrollTop = stream.scrollHeight;
}
function apply(c) {
  config = c;
  const { name, kind } = c;
  const handle =
    c.username ||
    name
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/\s+(?=\d+$)/, "_")
      .replace(/[^a-z0-9._]/g, "")
      .slice(0, 30);
  const initials =
    name.match(/\d{2}$/)?.[0] ||
    name
      .split(/\s+/)
      .filter((w) => w !== "&")
      .slice(0, 2)
      .map((w) => Array.from(w)[0])
      .join("")
      .toUpperCase();
  document.body.dataset.kind = kind;
  for (const av of document.querySelectorAll(".avatar")) av.textContent = initials || "•";
  for (const id of ["#name", "#profileName", "#detailsName"]) $(id).textContent = name;
  $("#handle").textContent = handle || "Business chat";
  $("#profileMeta").textContent = handle ? handle + " · Instagram" : "Business chat";
  $("#detailsType").textContent = c.title + (handle ? " · @" + handle : "");
  $("#detailsPolicy").textContent = c.policy;
  document.title = name + " · Instagram DM demo by SVD Pixel";
  start();
}
function init() {
  const editing = location.hash.startsWith("#edit/");
  const client = !!location.hash && !editing;
  const c = readConfig(editing ? "#" + location.hash.slice(6) : location.hash || "#cakes");
  if (!c) {
    const error = el("section", "invalid");
    error.append(
      el("h2", "", "This demo link looks incomplete."),
      el("p", "", "Ask the sender for a fresh copy of the full link."),
    );
    $("main").replaceChildren(error);
    $("#tools").hidden = true;
    return;
  }
  document.body.classList.toggle("client", client);
  $("#customize").hidden = $("#share").hidden = client;
  apply(c);
}
for (const b of document.querySelectorAll(".profileLink"))
  b.onclick = () => {
    $("#details .dialogTitle h2").textContent = b.classList.contains("iconBtn")
      ? "Chat details"
      : "Business profile";
    $("#details").showModal();
  };
$("#composer").onsubmit = (e) => {
  e.preventDefault();
  send(input.value);
};
$("#reset").onclick = () => start();
$("#guided").onclick = () => start("guided");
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
  remove.append($("#editor .dismiss svg").cloneNode(true));
  row.append(product, price, remove);
  rows.append(row);
  rowState();
  return product;
}
function populate(c) {
  $("#preset").value = c.kind;
  $("#shop").value = c.name;
  $("#username").value = c.username || "";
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
    if (f.required && !f.value.trim()) {
      f.setCustomValidity("Enter a value here.");
      f.reportValidity();
      return;
    }
  }
  c.name = $("#shop").value.trim();
  const username = $("#username").value.trim().replace(/^@/, "");
  if (username) c.username = username;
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
    toast(
      location.hostname === "127.0.0.1"
        ? "Local link copied. Works on this computer only."
        : "Client link copied. Editor controls are hidden.",
    );
  } catch {
    $("#shareValue").value = url;
    $("#shareBox").showModal();
    $("#shareValue").select();
  }
};
$("#shareValue").onclick = (e) => e.target.select();

if (window.visualViewport) {
  function resize() {
    const viewport = window.visualViewport;
    if (viewport.scale !== 1) return;
    const pinned = stream.scrollTop + stream.clientHeight >= stream.scrollHeight - 4;
    document.documentElement.style.setProperty("--height", viewport.height + "px");
    if (document.activeElement === input || pinned) stream.scrollTop = stream.scrollHeight;
  }
  window.visualViewport.addEventListener("resize", resize);
  resize();
}
init();
