# Momentum

Private ChatGPT Site: https://momentum-productivity.ochremoon131.chatgpt.site/

## Source management
The requested GitHub mirror is `hongjoseph/momentum`. For every future change, update the existing Sites project (preserving its database and identity) and mirror the tracked source to that GitHub repository. Do not commit user records, runtime data, environment secrets, dependencies, or build caches.

## PWA
Open the site in Chrome, sign in with ChatGPT, and choose Install app / Add to Home screen. The manifest requests standalone mode. A service worker stores the app shell after an online visit. The app keeps a device-local snapshot and pending edits for the verified account; the server remains authoritative. Pending edits sync on app open, reconnect, focus and periodically while open. Independent category changes can merge; conflicting changes on one date require a choice. Offline data is not available before the first successful online sign-in and is stored in this browser's device storage.

Production database and authentication are supplied by Sites. The migration under drizzle/ defines the database schema; do not replay applied migrations. Use the Sites publishing workflow to deploy. GitHub is a source mirror, not a separate database or hosting deployment.
