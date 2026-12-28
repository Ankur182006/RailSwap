# RailSwap – chat and notification fixes + existing repository deployment

## What changed
- A chat message is saved first. Notification delivery is now best-effort, so a notification error cannot incorrectly show “Unable to send” after the message has already been saved.
- SeatSwap chat notifications open `/chat/seatswap/:proposalId`.
- New proposal notifications open SeatSwap → My Swaps (`/seat-swap?tab=mine`).
- Accepted/rejected proposal notifications open the relevant My Swaps area.
- SeatSwap and My Swaps read their `tab` query parameter, so notification clicks open the relevant tab.
- Chat Socket.IO now connects to the configured backend origin. Set `VITE_SOCKET_URL` when the frontend and backend are hosted separately.

## Replace files in your EXISTING GitHub repository (Windows PowerShell)

1. Download and extract this ZIP to a temporary folder.
2. Open PowerShell in your existing cloned repository folder (the one containing `.git`).
3. Copy the two project folders from the extracted ZIP over the existing folders. Do NOT copy `.git`, `.env`, `.env.local`, or `node_modules`.

Example (adjust paths):
```powershell
$source = "C:\Users\YOURNAME\Downloads\RailSwap_Final_Work"
$repo   = "C:\Users\YOURNAME\Downloads\RailSwap_Publish"

robocopy "$source\railswap-backend" "$repo\railswap-backend" /E /XD node_modules .git /XF .env .env.local
robocopy "$source\railswap-frontend" "$repo\railswap-frontend" /E /XD node_modules .git dist /XF .env .env.local
```

4. Review and commit:
```powershell
cd $repo
git status
git diff --stat
git add railswap-backend railswap-frontend
git commit -m "Fix SeatSwap chat messaging and notification navigation"
git push origin main
```

Keep your existing `.env` and `.env.local` files and hosting secrets. Never commit credentials.

## Render backend deployment
- Service Root Directory: `railswap-backend`
- Build Command: `npm install`
- Start Command: `npm start`
- Set environment variables in Render (do not commit them):
  - `MONGO_URI` = your existing MongoDB Atlas connection string
  - `JWT_SECRET` = your existing strong secret
  - `CORS_ORIGINS` = `https://railswap.pages.dev` plus any custom frontend domain, comma-separated
  - Keep existing email/OTP and railway provider variables.
- Use Node.js `22.18` or newer if selecting a Node version explicitly.
- MongoDB must be configured as a replica set / Atlas deployment for the SeatSwap acceptance transaction flow.

## Cloudflare Pages frontend deployment
- Project Root Directory: `railswap-frontend`
- Build Command: `npm run build`
- Build Output Directory: `dist`
- Add build-time environment variables:
  - `VITE_API_BASE_URL` = `https://YOUR-RAILSWAP-BACKEND.onrender.com/api`
  - `VITE_SOCKET_URL` = `https://YOUR-RAILSWAP-BACKEND.onrender.com`
- Replace the example host with your actual Render backend URL.
- Trigger a new deployment after saving the environment variables.

## Verify after deployment
1. Log in as User A and User B in separate browsers/profiles.
2. User A publishes a request.
3. User B sends a proposal.
4. User A opens Notifications; clicking the proposal notification should open SeatSwap → My Swaps.
5. User A accepts. Both accounts should see the same active Swap ID.
6. Open the SeatSwap chat from the accepted swap on both accounts and send messages in both directions.
7. Check that the receiver's message notification opens the exact SeatSwap chat.
8. Complete only after both users independently confirm.

## Validation performed here
- Backend JavaScript syntax checks passed.
- Backend automated tests: 12 passed.
- Frontend production build could not be verified in this environment because `npm ci` did not finish before the execution time limit. Run `npm ci` and `npm run build` locally before/after pushing.
