import test from "node:test";
import assert from "node:assert/strict";
import { readConfig, linkFor, presets } from "../catalog.js";
import { createChat, money } from "../chat.js";
import { directMessage } from "../dm.js";
import { buildRequest, requestReply } from "../session.js";
test("only recent chat and public shop details are included in a request", () => {
  const config = readConfig("#cakes?name=The+Day+57");
  const turns = Array.from({ length: 12 }, (_, i) => ({ customer: String(i), shop: "Reply" }));
  const body = buildRequest(config, turns, "What about mango?");
  assert.equal(body.history.length, 10);
  assert.equal(body.history[0].customer, "2");
  assert.equal(body.business.name, "The Day 57");
  assert.deepEqual(body.business.items, config.items);
  assert.equal(body.business.starters, undefined);
  const large = turns.map((t) => ({ ...t, shop: "🍰".repeat(700) }));
  const shortened = buildRequest(config, large, "More");
  assert.ok(Buffer.byteLength(JSON.stringify(shortened)) <= 11500);
  assert.equal(shortened.history.at(-1).customer, "11");
  assert.equal(large.length, 12);
});
test("Claude menu uses the actual configured products without duplicating the choices", async (t) => {
  const config = readConfig("#shop");
  const controller = new AbortController();
  const spy = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      text: "A selection for you.",
      showMenu: true,
      buttons: ["Duplicate"],
    }),
  );
  const reply = await requestReply(config, [], "Menu", controller.signal);
  const [url, options] = spy.mock.calls[0].arguments;
  assert.equal(new URL(url).protocol, "https:");
  assert.equal(options.credentials, "omit");
  assert.equal(options.signal, controller.signal);
  assert.equal(JSON.parse(options.body).message, "Menu");
  assert.equal(directMessage(reply).replies.length, config.items.length);
  assert.equal(reply.items, config.items);
});
test("limits are reported without creating a fake AI answer", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 429 }));
  await assert.rejects(requestReply(readConfig("#booking"), [], "Hi"), { limited: true });
});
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
  const review = run(chat, "Continue", "Pickup", "January 16", "Happy Birthday Mia!");
  assert.match(review.text, /Estimated total: \$64/);
  assert.match(review.text, /Design: Happy Birthday Mia!/);
  assert.match(run(chat, "Edit details", "Change size", "Up to 8").text, /Estimated total: \$48/);
  const handoff = chat.answer("Looks good");
  assert.match(handoff.text, /Nothing was sent/);
  assert.deepEqual(directMessage(handoff).replies, []);
  assert.equal(chat.answer("Try again").items.length, 4);
});
test("typed cake inquiry handles several details and separate size choices", () => {
  const chat = newChat("cakes");
  assert.match(chat.answer("I need a chocolate cake for ten people next Friday").text, /pickup or delivery/);
  assert.match(chat.answer("Pickup").text, /design/);
  assert.match(chat.answer("Red piping").text, /Estimated total: \$68/);
  assert.match(
    run(chat, "Try again", "Mango Cream", "13–20 people", "Pickup", "Next Saturday", "No writing").text,
    /Estimated total: \$82/,
  );
  assert.match(chat.answer("I want a cake for 33 people").text, /1–20/);
});
test("cake delivery takes about two days and adds $5 once, pickup is free", () => {
  const chat = newChat("cakes");
  assert.match(chat.answer("Do you deliver?").text, /\$5 per order.*about two days/);
  assert.deepEqual(run(chat, "Mango Cream", "Up to 8").buttons, ["Pickup", "Delivery"]);
  assert.match(chat.answer("Delivery").text, /date.*delivery/);
  assert.match(chat.answer("Tomorrow").text, /about two days/);
  const summary = run(chat, "Next Friday", "No writing");
  assert.match(summary.text, /Delivery: Next Friday/);
  assert.match(summary.text, /Delivery fee: \$5\nEstimated total: \$55/);
  const pickup = run(chat, "Edit details", "Change method", "Pickup");
  assert.match(pickup.text, /Pickup: Next Friday/);
  assert.match(pickup.text, /Estimated total: \$50/);
  assert.doesNotMatch(pickup.text, /Delivery fee/);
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
  assert.match(r.text, /Estimated total: \$64/);
  assert.match(r.text, /Delivery: Next Saturday/);
  assert.match(run(chat, "Edit details", "Change quantity", "3").text, /Estimated total: \$96/);
  assert.equal(run(chat, "Cancel", "Start order").items.length, 4);
});
test("appointment requests show a preferred time and require confirmation", () => {
  const chat = newChat("booking");
  assert.match(run(chat, "Gel manicure", "Sunday").text, /Tuesday/);
  const r = run(chat, "Next Friday", "1 pm", "No notes");
  assert.match(r.text, /Next Friday at 1 pm/);
  assert.match(r.text, /Estimated total: \$45/);
  assert.match(chat.answer("Looks good").text, /Nothing was sent/);
});
test("profile name, optional username and shared links round trip", () => {
  const c = readConfig("#shop?username=friendly_shop&name=Friendly");
  assert.equal(c.username, "friendly_shop");
  assert.deepEqual(readConfig(linkFor("", c)), c);
  assert.equal(readConfig("#shop?username=too+many+words"), null);
  assert.equal(readConfig("#shop?username=" + "a".repeat(31)), null);
});
test("DM menus are ordinary messages with separate short quick replies", () => {
  const chat = newChat("cakes");
  const dm = directMessage(chat.startMsg());
  assert.equal(dm.bubbles.length, 2);
  assert.equal(
    dm.bubbles[1],
    "Strawberry Cloud — $48\nChocolate Silk — $52\nMatcha Garden — $54\nMango Cream — $50",
  );
  assert.deepEqual(
    dm.replies.slice(0, 4).map((q) => q.title),
    ["Strawberry", "Chocolate", "Matcha", "Mango"],
  );
  const choice = dm.replies[1];
  const response = directMessage(chat.answer(choice.item, true));
  assert.match(response.bubbles[0], /Chocolate Silk/);
  assert.deepEqual(
    response.replies.map((q) => q.title),
    ["Up to 8", "9–12 people", "13–20 people"],
  );
  assert.deepEqual(
    directMessage(chat.answer("What can I get for $50?"))
      .replies.filter((q) => q.item)
      .map((q) => q.item),
    ["Strawberry Cloud", "Mango Cream"],
  );
});
test("long or shared prefixes keep unique titles and select the intended item", () => {
  const c = readConfig("#shop");
  c.items = [
    ["Natural cotton shoulder bag in red", 13],
    ["Natural cotton shoulder bag in black", 24],
    ["Talk to team", 4],
  ];
  const chat = createChat(c);
  const { bubbles, replies } = directMessage(chat.startMsg());
  assert.ok(bubbles[1].includes(c.items[1][0]));
  assert.equal(new Set(replies.map((q) => q.title)).size, replies.length);
  assert.ok(replies.every((q) => Array.from(q.title).length <= 20));
  assert.match(chat.answer(replies[1].item, true).text, /in black is \$24/);
});
test("custom multilingual menus and a full chat stay inside the message and reply limits", () => {
  const c = readConfig("#shop");
  c.items = Array.from({ length: 8 }, (_, i) => ["ნ".repeat(38) + i, 99999.99]);
  const { bubbles, replies } = directMessage(createChat(c).startMsg());
  assert.ok(bubbles.every((b) => Buffer.byteLength(b) <= 1000));
  assert.equal(replies.length, 11);
  assert.ok(replies.every((r) => Array.from(r.title).length <= 20));
  for (const [name] of c.items) assert.ok(bubbles.some((b) => b.includes(name)));
  for (const [kind, template] of Object.entries(presets)) {
    assert.ok(template.starters.length <= 4);
    const chat = newChat(kind);
    assert.deepEqual(chat.answer(template.starters[0]), chat.startMsg());
    assert.ok(directMessage(chat.startMsg()).replies.length <= 13);
  }
});
