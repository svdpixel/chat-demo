import test from "node:test";
import assert from "node:assert/strict";
import { readConfig, linkFor, presets } from "../catalog.js";
import { createChat, money } from "../chat.js";
test("prices keep cents and handle thousands", () => {
  assert.equal(money(2 * 11.25), "$22.50");
  assert.equal(money(1250), "$1,250");
});
const newChat = (kind) => createChat(readConfig("#" + kind));
const run = (c, ...texts) => texts.map((x) => c.answer(x)).at(-1);
test("client links keep the public settings but no messages or editing flag", () => {
  const host = "https://svdpixel.github.io/chat-demo/";
  const c = readConfig("#cakes?name=Sugar+Studio+42");
  assert.equal(c.name, "Sugar Studio 42");
  assert.equal(linkFor(host + "#edit/shop", c), host + "#cakes?name=Sugar+Studio+42");
  c.items = [
    ["Crème brûlée & tea", 32.5],
    ["100% cocoa #1", 40],
  ];
  c.name = "Ana's / Cafe ? &";
  c.welcome = "Which cake?";
  const url = new URL(linkFor(host, c));
  assert.deepEqual(readConfig(url.hash), c);
  assert.equal(readConfig("#cakes?items=invalid"), null);
  assert.equal(readConfig("#cakes?items=[]"), null);
  assert.equal(readConfig("#__proto__"), null);
});
test("all three templates have usable starters", () => {
  for (const [kind, c] of Object.entries(presets)) {
    for (const starter of c.starters) {
      const r = newChat(kind).answer(starter);
      assert.doesNotMatch(r.text, /I can show sample prices/);
    }
    for (const row of c.items) {
      const r = newChat(kind).answer(row[0], true);
      assert.match(r.text, /How many|What date/);
    }
  }
});
test("cake sizes, base prices, scaled menus, filters and order totals agree", () => {
  const chat = newChat("cakes");
  assert.deepEqual(
    chat.answer("What can I get for $50?").items.map((i) => i[1]),
    [48, 50],
  );
  assert.equal(chat.answer("I need a cake for 11 people").items[0][1], 64);
  assert.match(chat.answer("What do you have under $60?").text, /\$64/);
  assert.match(chat.answer("How much is the strawberry cake?").text, /\$64/);
  const review = run(chat, "Continue", "January 16", "Happy Birthday Mia!");
  assert.equal(review.card.total, "$64");
  assert.equal(review.card.rows.at(-1)[1], "Happy Birthday Mia!");
  assert.equal(run(chat, "Edit details", "Change size", "Up to 8").card.total, "$48");
  assert.match(chat.answer("Preview handoff").text, /Nothing was sent/);
  assert.equal(chat.answer("Try again").items.length, 4);
});
test("typed cake inquiry handles several details and separate size choices", () => {
  const chat = newChat("cakes");
  assert.match(chat.answer("I need a chocolate cake for ten people next Friday").text, /design/);
  assert.equal(chat.answer("Red piping").card.total, "$68");
  assert.equal(
    run(chat, "Try again", "Mango Cream", "13–20 people", "Next Saturday", "No writing").card.total,
    "$82",
  );
  assert.match(chat.answer("I want a cake for 33 people").text, /1–20/);
});
test("pickup notice, allergy fallback and staff handoff", () => {
  const chat = newChat("cakes");
  assert.match(chat.answer("Can I order tomorrow?").text, /two days/);
  assert.match(chat.answer("Is this nut free?").text, /verified/);
  assert.match(chat.answer("Talk to team").text, /nobody has been contacted/);
});
test("shop quantity, fulfillment, notes and cancellation", () => {
  const chat = newChat("shop");
  const r = run(chat, "Canvas tote", "2", "Delivery", "Next Saturday", "Gift wrap");
  assert.equal(r.card.total, "$64");
  assert.equal(r.card.rows[2][1], "Delivery");
  assert.equal(run(chat, "Edit details", "Change quantity", "3").card.total, "$96");
  assert.equal(run(chat, "Cancel", "Start order").items.length, 4);
});
test("appointment requests show a preferred time and require confirmation", () => {
  const chat = newChat("booking");
  assert.match(run(chat, "Gel manicure", "Sunday").text, /Tuesday/);
  const r = run(chat, "Next Friday", "1 pm", "No notes", "Preview handoff");
  assert.match(r.text, /Nothing was sent/);
  assert.equal(r.card.rows[1][1], "Next Friday at 1 pm");
  assert.equal(r.card.total, "$45");
});
