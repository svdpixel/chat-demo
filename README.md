# SVD Pixel chat demo

[Open the demo builder](https://svdpixel.github.io/chat-demo/)

1. Select **Customize**. Choose a cake shop, retail shop or appointment business.
2. Set the name, items, prices in USD, greeting and pickup or booking information. A new template replaces the current draft with sample values.
3. Choose **Apply & restart chat**. Test the conversation using the chat box or the suggested replies.
4. Use **Copy demo link** to share the client view. Save the editor address in your bookmarks if you want to revise this configuration later. Each share link captures its own settings. Share a new link after any changes.

Try the sample [cake shop](https://svdpixel.github.io/chat-demo/#cakes), [retail shop](https://svdpixel.github.io/chat-demo/#shop) or [studio](https://svdpixel.github.io/chat-demo/#booking).

## How it works

This is an English-language, rule-based simulation. It uses sample prices and availability, accepts single-item requests, and previews a handoff. It has no live model, shop integration, payment system, calendar or messaging service. Free text covers common product, price, scheduling and order questions. Use the buttons to guide the rest of the conversation.

The site is public. Demo settings are in the URL fragment. Anyone with the link can read or modify the sample settings for their copy. Use public information only. Conversation text stays in page memory and clears on reload or restart. No API key or build step is required.

Cake prices are for 6-inch cakes serving up to 8 people. The sample 8-inch size adds $16 for up to 12 people. The 10-inch size adds $32 for up to 20 people. Edit the rules in `chat.js` for other sizes or surcharges. Templates are in `catalog.js`.

## Local development

Use `node --test` to run the conversation and link tests. Start a static web server with `python -m http.server 8000 --bind 127.0.0.1` and open [the local builder](http://127.0.0.1:8000/). GitHub Pages publishes the root of the main branch.
