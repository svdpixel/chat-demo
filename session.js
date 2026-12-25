const endpoint =
  globalThis.location?.hostname === "127.0.0.1"
    ? "/demo/chat"
    : "https://svdinstagrachatbot-production.up.railway.app/demo/chat";

export function buildRequest(config, turns, message) {
  const { kind, name, policy, welcome, items } = config;
  const history = turns.slice(-10);
  const data = { business: { kind, name, policy, welcome, items }, history, message };
  const encoder = new TextEncoder();
  while (history.length && encoder.encode(JSON.stringify(data)).length > 11500) history.shift();
  return data;
}

export async function requestReply(config, turns, message, signal) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    body: JSON.stringify(buildRequest(config, turns, message)),
    signal,
  });
  if (!response.ok) {
    const error = new Error("Demo unavailable");
    error.limited = response.status === 429;
    if (response.status === 503) {
      const details = await response.json().catch(() => null);
      error.incomplete = details?.reason === "incomplete";
    }
    throw error;
  }
  const { text, showMenu, buttons } = await response.json();
  if (
    typeof text !== "string" ||
    !text.trim() ||
    !Array.isArray(buttons) ||
    buttons.some((b) => typeof b !== "string")
  )
    throw new Error("Invalid response");
  return showMenu ? { text, items: config.items } : { text, buttons };
}
