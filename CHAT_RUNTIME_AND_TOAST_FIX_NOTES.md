# Chat runtime and live notification toast fixes

## Frontend changes
- Added `src/services/socket.js` as the shared authenticated Socket.IO client factory.
- Both the global notification listener and Chat now connect to `VITE_SOCKET_URL`, or derive the backend origin from an absolute `VITE_API_BASE_URL`.
- Removed the Chat page's Hugeicons rendering dependency and replaced the three small icons with accessible text glyphs to reduce the Chat render dependency surface.
- Added an actionable in-app notification toast. It appears for newly received Socket.IO `notification:new` events, can be dismissed, and opens the notification's internal `actionUrl` (or the notification centre if no internal destination exists).
- The toast is styled in `src/App.css`, which is now imported by `App.jsx`.
- The existing notification dropdown/notification centre remains in place and continues loading persisted notifications from the API.

## Required Cloudflare Pages environment variables
Set these in the Pages project's build environment, using the real Render service URL:
- `VITE_API_BASE_URL=https://YOUR-REAL-RENDER-SERVICE.onrender.com/api`
- `VITE_SOCKET_URL=https://YOUR-REAL-RENDER-SERVICE.onrender.com`

`VITE_SOCKET_URL` must be the backend origin without `/api`. Trigger a fresh Pages deployment after changing build variables.

## Verification still required
- Run `npm ci` and `npm run build` in `railswap-frontend`.
- Confirm Render backend is running and accepts the Pages origin via CORS.
- Test two accounts: send a chat message, confirm the receiver sees the toast without refreshing, click it, and confirm it opens the correct conversation.
- Trigger a non-chat notification and verify the same toast behavior.
- Confirm notifications remain in the notification dropdown and centre after page reload.
