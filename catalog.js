export const cakeDeliveryFee = 5;
export const deliveryInfo = "Delivery costs $" + cakeDeliveryFee + " per order and takes about two days from ordering.";
export const presets = {
  cakes: {
    title: "Cake shop",
    name: "Sugar & Crumb",
    items: [
      ["Strawberry Cloud", 48],
      ["Chocolate Silk", 52],
      ["Matcha Garden", 54],
      ["Mango Cream", 50],
    ],
    policy:
      deliveryInfo + " Free pickup is available daily from 10 am to 6 pm with two days’ notice.",
    welcome: "Hi! Here are our 6-inch cakes. Each one serves up to 8 people.",
    starters: [
      "Hi! Can I see your cake menu?",
      "I need a cake for 8 people",
      "What sizes do you offer?",
      "How long does delivery take?",
    ],
  },
  shop: {
    title: "Retail shop",
    name: "Studio Olive",
    items: [
      ["Canvas tote", 32],
      ["Everyday pouch", 18],
      ["Silk scarf", 42],
      ["Card holder", 24],
    ],
    policy:
      "Pickup is available Monday to Saturday from 10 am to 6 pm. Local delivery takes 2–3 days. The shop confirms any delivery fees.",
    welcome: "Hi! Here’s what we have in the shop today.",
    starters: [
      "Hi! What do you have in stock?",
      "Can you help me pick a gift?",
      "What’s your price range?",
      "Do you offer delivery?",
    ],
  },
  booking: {
    title: "Appointment or service",
    name: "Juniper Studio",
    items: [
      ["Express manicure", 28],
      ["Gel manicure", 45],
      ["Classic pedicure", 40],
      ["Nail art session", 55],
    ],
    policy:
      "Sample hours are Tuesday to Saturday, 10 am to 6 pm. The studio confirms appointment times before a booking is final.",
    welcome: "Hi! Here are our services and prices.",
    starters: [
      "Hi! What services do you offer?",
      "I’d like to book an appointment",
      "What’s your price range?",
      "When are you open?",
    ],
  },
};

const clean = (s, max) =>
  typeof s === "string" && s.trim() && s.length <= max && !/[\u0000-\u0008\u000b-\u001f]/.test(s)
    ? s.trim()
    : null;
export function validItems(items) {
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.length <= 8 &&
    items.every(
      (it) =>
        Array.isArray(it) &&
        it.length === 2 &&
        clean(it[0], 40) &&
        typeof it[1] === "number" &&
        it[1] >= 0 &&
        it[1] <= 99999 &&
        Number.isFinite(it[1]),
    ) &&
    new Set(items.map((it) => it[0].toLowerCase().trim())).size === items.length
  );
}
export function readConfig(hash) {
  const [kind, query = ""] = hash.slice(1).split("?");
  if (!Object.hasOwn(presets, kind)) return null;
  const base = presets[kind],
    q = new URLSearchParams(query);
  const config = { kind, ...base };
  if (q.has("username")) {
    const username = q.get("username");
    if (!/^[a-zA-Z0-9._]{1,30}$/.test(username)) return null;
    config.username = username;
  }
  for (const [k, max] of [
    ["name", 45],
    ["welcome", 200],
    ["policy", 220],
  ]) {
    if (q.has(k)) {
      const value = clean(q.get(k), max);
      if (!value) return null;
      config[k] = value;
    }
  }
  if (q.has("items")) {
    try {
      config.items = JSON.parse(q.get("items"));
    } catch {
      return null;
    }
    if (!validItems(config.items)) return null;
  }
  return config;
}
export function linkFor(baseUrl, config) {
  const base = presets[config.kind];
  const params = new URLSearchParams();
  for (const key of ["name", "username", "items", "policy", "welcome"]) {
    if (JSON.stringify(config[key]) !== JSON.stringify(base[key])) {
      params.set(key, key === "items" ? JSON.stringify(config.items) : config[key]);
    }
  }
  return baseUrl.split("#")[0] + "#" + config.kind + (params.size ? "?" + params : "");
}
