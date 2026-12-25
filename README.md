# SVD Pixel Instagram DM demo

[Open the demo builder](https://svdpixel.github.io/chat-demo/)

1. Select **Customize**. Choose a cake shop, retail shop or appointment business.
2. Set the business name, optional Instagram username, items, USD prices, menu greeting and pickup or booking information. An empty username produces a sample handle from the name. A new template replaces the current draft with sample values.
3. Choose **Apply & restart chat**. Each chat starts empty. Type the first DM yourself or tap one of four suggested questions. **Start over** clears the conversation.
4. Use **Copy demo link** to share the client view. Save the editor address in your bookmarks if you want to revise this configuration later. Each share link captures its own settings. Share a new link after any changes.

Try the sample [cake shop](https://svdpixel.github.io/chat-demo/#cakes), [retail shop](https://svdpixel.github.io/chat-demo/#shop) or [studio](https://svdpixel.github.io/chat-demo/#booking).

## How it works

This demo simulates Instagram mobile messaging on any screen. The header and profile use a sample avatar. **View profile** opens a local preview. There is no Instagram login, payment, calendar reservation or real handoff.

The customer starts the conversation, as in [Meta's Send API](https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api?entity=request-23987686-23eacf45-3728-4e41-bcc7-6d164959327c). The initial [suggested questions](https://www.facebook.com/help/instagram/561062241952036) disappear after the first message. The AI answers questions using the sample business details. Menus and summaries appear as ordinary text messages.

Swipe the row above the composer to see more [quick replies](https://developers.cm.com/messaging/docs/instagram-messaging). A tap posts the selected title as a customer message and removes the other choices. Each set has at most 13 plain-text options with up to 20 characters per title. The full product name stays in the menu even when the quick reply is shorter. On a computer, use the mouse wheel over the options or Tab to move between them. This is a preview of mobile controls even on desktop.

The site is public. Anyone with a link can read or modify the sample settings for their copy. Use public business information and fictional customer details. The browser sends the business details, the new message and up to ten recent exchanges to the demo server for processing by Anthropic's Claude Haiku. The server does not save the transcript. Restarting clears the tab's chat history. The link never includes messages. API credentials stay on the server.

Opening a link or starting over makes no AI requests. Each message or retry can consume API credits. If the AI service is unavailable or the demo reaches its limit, choose **Retry** or **Start guided demo**. The guided mode starts a fresh conversation using local rules and is labeled **AI off**. **Start over** returns to AI mode.

Cake prices are for 6-inch cakes serving up to 8 people. The sample 8-inch size adds $16 for up to 12 people. The 10-inch size adds $32 for up to 20 people. Templates are in `catalog.js`. Keep the server price table and the guided rules in `chat.js` consistent.

## Local development

Use `node --test` for offline tests. The local AI preview runs from the backend repository with `node --env-file=.env scripts/preview.js <path-to-chat-demo>`. Open [the local builder](http://127.0.0.1:43857/). Only links to the public GitHub Pages site work on other devices. GitHub Pages publishes the root of the main branch.
