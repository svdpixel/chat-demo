import { presets, cakeDeliveryFee, deliveryInfo } from "./catalog.js";
export const money = (amount) => {
  const value = Number(amount.toFixed(2));
  return (
    "$" +
    value.toLocaleString("en-US", {
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
};
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const numberWords = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
];
function matchItem(text, items) {
  const words = norm(text).split(" ");
  const exact = items.filter(([name]) => (" " + norm(text) + " ").includes(" " + norm(name) + " "));
  if (exact.length === 1) return exact[0];
  const partial = items.filter(([name]) =>
    norm(name)
      .split(" ")
      .some(
        (w) =>
          w.length >= 4 &&
          words.some((t) => t === w || t === w + "s" || (t === w.slice(0, -1) && w.endsWith("s"))),
      ),
  );
  return partial.length === 1 ? partial[0] : null;
}
const datePattern =
  /\b(?:(?:this |next )?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|weekend)|today|tomorrow|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,? \d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?)(?:\s+(?:at )?\d{1,2}(?::\d\d)?\s*(?:am|pm)?)?\b/i;
const sizes = [
  [6, 8, 0],
  [8, 12, 16],
  [10, 20, 32],
];
const chooseWidth = (n) => sizes.find(([, cap]) => cap >= n);
const timeChoices = ["10 am", "1 pm", "4 pm"];
function dateMatch(s) {
  const d = s.match(datePattern)?.[0]?.trim();
  return d ? d[0].toUpperCase() + d.slice(1) : "";
}
export function createChat(c) {
  const cake = c.kind === "cakes",
    booking = c.kind === "booking";
  const menu = booking ? "See services" : cake ? "See cakes" : "See products";
  const start = booking ? "Book a visit" : "Start order";
  const home = [menu, start, booking ? "Opening hours" : cake ? "Cake sizes" : "Delivery info"];
  const noun = booking ? "service" : cake ? "cake" : "item";
  const request = booking ? "appointment" : "order";
  const cakeDelivery = cake && c.policy === presets.cakes.policy;
  let s = {};
  const say = (text, buttons = home, items) => ({ text, buttons, items });
  const list = (text, items = c.items) =>
    say(
      text,
      [cake ? "Cake sizes" : "Price range", booking ? "Opening hours" : "Pickup info", "Talk to team"],
      s.size ? items.map(([name, base]) => [name, base + s.size[2]]) : items,
    );
  const price = () => s.item[1] * (s.qty || 1) + (cake && s.size ? s.size[2] : 0);
  const startMsg = () => list(c.welcome);
  const cost = () =>
    s.item[0] + " is " + money(price()) + (cake && s.size ? " for " + s.size[0] + " inches" : "") + ".";
  const sizeText = () =>
    sizes
      .map(
        ([w, n, extra]) =>
          w +
          "″ · up to " +
          n +
          " people · " +
          (s.item ? money(s.item[1] + extra) : extra ? "+" + money(extra) : "menu price"),
      )
      .join("\n");
  const picks = () => [menu, booking ? "Opening hours" : "Pickup info", "Talk to team"];
  function handoff() {
    s.step = "done";
    return say(
      "Thanks! In a live chat, the team would confirm availability and the final price here. Nothing was sent or reserved.",
      [],
    );
  }
  function review() {
    s.step = "review";
    const lines = ["Here’s your " + request + " so far:", "", (s.qty ? s.qty + " × " : "") + s.item[0]];
    if (cake) lines.push(s.size[0] + "″ · serves up to " + s.size[1]);
    lines.push((booking ? "Requested time" : s.method) + ": " + s.date + (s.time ? " at " + s.time : ""));
    if (s.note) lines.push((cake ? "Design" : "Notes") + ": " + s.note);
    const fee = cakeDelivery && s.method === "Delivery" ? cakeDeliveryFee : 0;
    if (fee) lines.push("Cake: " + money(price()), "Delivery fee: " + money(fee));
    lines.push("Estimated total: " + money(price() + fee));
    lines.push("", "Does that look right?");
    return say(lines.join("\n"), ["Looks good", "Edit details", "Cancel"]);
  }
  function proceed(prefix = "") {
    const prompt = (t, buttons) => say(prefix + t, buttons);
    if (!s.item) {
      s.step = "item";
      return list(prefix + "Which " + noun + " would you like?");
    }
    if (cake && !s.size) {
      s.step = "size";
      return prompt(
        s.item[0] + " starts at " + money(s.item[1]) + " for 6 inches. How many people should it serve?",
        ["Up to 8", "9–12 people", "13–20 people"],
      );
    }
    if (!cake && !booking && !s.qty) {
      s.step = "qty";
      return prompt(s.item[0] + " is " + money(s.item[1]) + " each. How many would you like?", [
        "1",
        "2",
        "3",
      ]);
    }
    if (!booking && !s.method) {
      if (
        !/delivery/i.test(c.policy) ||
        /no delivery|delivery (?:isn.t|is not) (?:included|available)|pickup only/i.test(c.policy)
      )
        s.method = "Pickup";
      else if (/delivery only/i.test(c.policy)) s.method = "Delivery";
      else {
        s.step = "method";
        return prompt(
          cakeDelivery
            ? "Would you prefer free pickup or delivery? " + deliveryInfo
            : "Would you prefer pickup or delivery? The team confirms any fees.",
          ["Pickup", "Delivery"],
        );
      }
    }
    if (!s.date) {
      s.step = "date";
      return prompt(
        (!prefix && cake ? cost() + " " : "") +
          "What date would you like for " +
          (booking ? "your appointment" : s.method.toLowerCase()) +
          "? The team will check availability.",
        ["Next Friday", "Next Saturday", "Decide later"],
      );
    }
    if (booking && !s.time && !/\d\s*(am|pm)|\d:\d/i.test(s.date) && s.date !== "To arrange") {
      s.step = "time";
      return prompt("What time would suit you?", timeChoices);
    }
    if (s.note === undefined) {
      s.step = "note";
      return prompt(
        cake
          ? "Any design ideas or words for the cake? You can type them here."
          : booking
            ? "Any preferences for your visit?"
            : "Anything else the team should know?",
        cake ? ["Happy Birthday!", "No writing"] : ["No notes"],
      );
    }
    return review();
  }
  function answer(raw, selection = false) {
    const text = raw.trim();
    if (!s.step && text === c.starters[0]) return startMsg();
    if (selection) {
      const selected = c.items.find(([name]) => name === text);
      if (selected) {
        if (s.step === "done") s = {};
        s.item = selected;
        return proceed();
      }
    }
    const t = norm(text).replace(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b/g,
      (m) => String(numberWords.indexOf(m)),
    );
    const item = matchItem(text, c.items),
      date = dateMatch(text);
    if (
      /^(?:hi+|hey+|hello+|good (?:morning|afternoon|evening))(?: there)?$/i.test(t) ||
      /^👋[🏻-🏿]?$/u.test(text)
    )
      return say("Hi! How can I help you?", []);
    if (/^((start|try) (over|again)|reset|restart|new order|clear)$/.test(t)) {
      s = {};
      return startMsg();
    }
    if (/^(cancel|never mind|nevermind|stop|no thanks|cancel (my )?(order|appointment))$/.test(t)) {
      s = {};
      return say("All cleared. Nothing was submitted.");
    }
    if (
      /\b(human|operator|real person|talk to (the )?(team|owner|manager|staff)|contact (you|the shop)|speak to (someone|a person))\b/.test(
        t,
      )
    ) {
      if (s.step === "review") return handoff();
      s.step = "done";
      return say(
        "In a live chat, a team member would take over here. This is a demo, so nobody has been contacted.",
        [],
      );
    }
    if (s.step === "done") s = {};
    if (
      /^(submit|finish|confirm( order)?|yes|looks good|place order|send it)$/.test(t) &&
      s.step === "review"
    )
      return handoff();
    if (s.step === "review" && (t === "edit details" || /^change (my )?order$/.test(t))) {
      return say("Which detail would you like to change?", [
        "Change " + noun,
        cake ? "Change size" : booking ? "Change time" : "Change quantity",
        "Change date",
        "Change notes",
        ...(!booking && (!cake || cakeDelivery) ? ["Change method"] : []),
      ]);
    }
    if (s.step === "review" && /^change (cake|item|service|size|time|quantity|date|notes|method)$/.test(t)) {
      const key = {
        cake: "item",
        item: "item",
        service: "item",
        size: "size",
        quantity: "qty",
        time: "time",
        date: "date",
        notes: "note",
        method: "method",
      }[t.split(" ")[1]];
      delete s[key];
      if (key === "date") delete s.time;
      if (key === "time") s.date = s.date.replace(/\s+(?:at )?\d{1,2}(?::\d\d)?\s*(?:am|pm)$/i, "");
      return proceed();
    }
    if (/\b(ai|robot|bot|real assistant|who are you|is this real)\b/.test(t))
      return say(
        "I’m a simulated assistant for " +
          c.name +
          ". Try a sample " +
          request +
          " here. No information goes to the business.",
      );
    if (/\b(allerg\w*|nuts?|gluten|dairy|vegan|ingredients?|sugar free|lactose|halal|eggs?)\b/.test(t))
      return say(
        "I don’t have verified ingredient or allergy information. Please check directly with the team before ordering.",
        ["Talk to team", menu],
      );
    if (
      /\b(menu|catalog|products|services|flavou?rs?|what (?:do you (?:sell|have|offer)|can i (?:order|buy))|see cakes|options|show me (your |the )?(cakes|items)|inventory)\b/.test(
        t,
      ) &&
      !item &&
      !text.includes("$") &&
      !/\b(under|budget|below)\b/.test(t)
    ) {
      return list(cake ? "Here are our " + (s.size?.[0] || 6) + "-inch cakes." : "Here’s what we offer.");
    }
    const budget = text.match(
      /(?:under|below|less than|(?:up to|for|around)\s*\$|budget(?: of| is)?|spend|max(?:imum)?)\s*\$?\s*(\d+(?:\.\d{1,2})?)/i,
    );
    if (budget || /\b(cheapest|affordable|lowest|price range|cheaper)\b/.test(t)) {
      const limit = budget ? Number(budget[1]) : Infinity,
        strict = /\b(under|below|less than)\b/.test(t);
      const add = s.size?.[2] || 0;
      const sorted = [...c.items].sort((a, b) => a[1] - b[1]),
        found = sorted.filter((i) => (strict ? i[1] + add < limit : i[1] + add <= limit));
      if (!found.length)
        return say(
          "Our lowest sample price is " + money(sorted[0][1] + add) + " for " + sorted[0][0] + ".",
          picks(),
        );
      return list(
        (budget ? "These fit your budget." : "Here are the options from lowest to highest.") +
          (cake ? " Prices are for " + (s.size?.[0] || 6) + " inches." : ""),
        found,
      );
    }
    const policy =
      /\b(hours|opening|open|close|located|location|shipping|how soon|how long|when can i|lead time|notice|address|where|do you deliver|delivery info|pickup info|offer delivery|delivery fee|is delivery|is pickup|can you deliver|how (much|fast) is delivery)\b/.test(
        t,
      );
    if (
      cakeDelivery &&
      /\b(delivery|deliver|delivered|shipping)\b/.test(t) &&
      (policy || text.includes("?") || (!s.item && !item))
    ) {
      return say(deliveryInfo + " Pickup is free.", []);
    }
    if (policy || (!s.item && /^(delivery|pickup|pick up)$/.test(t)))
      return say(c.policy, s.step ? ["Continue", menu] : home);
    const method =
      cakeDelivery && /\b(delivery|deliver|delivered|pickup|pick up)\b/.test(t)
        ? /deliver/.test(t)
          ? "Delivery"
          : "Pickup"
        : "";
    if (method && !text.includes("?") && s.step !== "note") s.method = method;
    if (cakeDelivery && /^(today|tomorrow)\b/i.test(date)) {
      if (item) s.item = item;
      return say(
        s.method === "Delivery"
          ? "Delivery takes about two days. Would a later date work?"
          : "We need two days’ notice. Would a later date work?",
        ["Next Friday", "Next Saturday", "Talk to team"],
      );
    }
    if (booking && c.policy === presets.booking.policy && /sunday|monday/i.test(date)) {
      if (item) s.item = item;
      return say("Our sample hours are Tuesday to Saturday. Which day would suit you?", [
        "Next Friday",
        "Next Saturday",
        "Decide later",
      ]);
    }
    if (
      s.step === "note" &&
      !text.includes("?") &&
      !/^(continue|see menu|price|start order|book a visit|how much)$/.test(t)
    ) {
      s.note = /^(none|no|no notes|skip|no writing|no thank you)$/.test(t) ? "" : text.slice(0, 180);
      return review();
    }
    if (s.step === "time" && !date && /\d/.test(t)) {
      s.time = text.slice(0, 45);
      return proceed();
    }
    if (!booking && !cakeDelivery && s.step === "method" && /\b(pickup|pick up|delivery|deliver)\b/.test(t)) {
      s.method = /deliver/.test(t) ? "Delivery" : "Pickup";
      return proceed();
    }
    const width = cake && t.match(/\b(6|8|10) inch(?:es)?\b/);
    const guests =
      cake &&
      (t.match(/\b(\d+) (?:people|servings?|guests?|persons?|ppl|portions?|kids)\b/) ||
        t.match(/^(?:up to |for |(?:i need )?a (?:birthday )?cake for |serves? )?(\d+)$/));
    const size = width
      ? sizes.find((k) => k[0] === Number(width[1]))
      : guests
        ? chooseWidth(Number(guests[1]))
        : null;
    if (guests && (!size || Number(guests[1]) < 1))
      return say("These cakes serve 1–20 people. The team would need to check a different size.", [
        "Talk to team",
        "Cake sizes",
      ]);
    if (cake && /\b(sizes?|how many|servings?|serves?)\b/.test(t) && !size) {
      if (item) s.item = item;
      return say("Here’s a size guide for " + (s.item ? s.item[0] : "our cakes") + ".\n" + sizeText(), [
        "6 inch",
        "8 inch",
        "10 inch",
      ]);
    }
    if (t === "decide later" || date) {
      s.date = date || "To arrange";
      delete s.time;
    }
    if (size) s.size = size;
    if (item) s.item = item;
    const quantity =
      !booking &&
      !cake &&
      (t.match(/^(\d{1,2})$/) ||
        t.match(/\b(\d+) (?:of |x )?(?:pieces|units|items)\b/) ||
        (item && t.match(/\b(\d+) (?=[a-z])/)));
    if (quantity && (item || s.step === "qty") && !date) {
      if (+quantity[1] < 1 || +quantity[1] > 99)
        return say("Choose a quantity between 1 and 99.", ["1", "2", "3"]);
      s.qty = +quantity[1];
    }
    if (/\b(price|prices|cost|costs|how much|pricing|total|expensive|charge)\b/.test(t) && !s.item) {
      if (s.size)
        return list("For " + s.size[0] + " inches, these are the prices including the size upgrade.");
      return list(
        cake
          ? "Our 6-inch cakes start at " +
              money(Math.min(...c.items.map((i) => i[1]))) +
              ". Pick one to see more sizes."
          : "Here are the prices. Which " + noun + " are you interested in?",
      );
    }
    if (/\b(price|prices|cost|costs|how much|pricing|total|charge)\b/.test(t) && s.item) {
      if (cakeDelivery && s.method === "Delivery")
        return say(cost() + " With delivery, the total is " + money(price() + cakeDeliveryFee) + ".", ["Continue", menu]);
      return say(cost() + (cake && !s.size ? " That’s for 6 inches.\n" + sizeText() : ""), [
        "Continue",
        menu,
      ]);
    }
    if (
      item ||
      size ||
      date ||
      (method && s.step === "method") ||
      t === "decide later" ||
      t === "continue" ||
      (s.step === "qty" && s.qty)
    ) {
      return proceed(
        size && !s.item ? "I’d suggest a " + size[0] + "-inch cake for up to " + size[1] + " people. " : "",
      );
    }
    if (/\b(recommend\w*|popular|best|gift|suggest\w*|favo[u]?rite)\b/.test(t)) {
      const first = c.items[0];
      s.suggested = first;
      return say(
        "I’d start with " +
          first[0] +
          " at " +
          money(first[1] + (s.size?.[2] || 0)) +
          (cake ? " for " + (s.size?.[0] || 6) + " inches" : "") +
          ". Would you like to try that?",
        ["Yes please", menu],
      );
    }
    if (s.suggested && /^(yes|sure|ok|yes please)$/.test(t)) {
      s.item = s.suggested;
      delete s.suggested;
      return proceed();
    }
    if (/\b(thanks|thank you|thank u)\b/.test(t))
      return say("You’re welcome!", s.step ? ["Continue", "Cancel"] : home);
    if (
      /\b(order|book|appointment|booking|reserve|buy|birthday|wedding|custom|interested|cake|cakes|manicure)\b/.test(
        t,
      )
    ) {
      if (cake && /\b(custom|design|writing)\b/.test(t))
        return list(
          "You can add a design or inscription after choosing a cake, size and date. The team would confirm any extra cost.",
        );
      return proceed();
    }
    if (t === "help") return say("What can I help you with?", []);
    if (s.step === "date")
      return say("Try a date like January 16 or next Friday, or leave it for the team to arrange.", [
        "Next Friday",
        "Decide later",
      ]);
    if (s.step === "time") return say("Try a preferred time such as 1 pm.", timeChoices);
    if (s.step === "review")
      return say("Is everything right, or would you like to change something?", [
        "Looks good",
        "Edit details",
        "Cancel",
      ]);
    return say(
      "I can help you choose, check prices or ask the team to take over. How can I help?",
      s.step ? ["Continue", menu, "Talk to team"] : home,
    );
  }
  return { startMsg, answer, home };
}
