# RailSwap – Simplified SeatSwap Workflow

## Passenger flow

1. A passenger adds a journey and completes the existing PNR/admin verification process.
2. Open **SeatSwap → Offer My Seat**, select the eligible journey and choose **Publish My Seat**. The request is immediately visible in Find a Swap; there is no draft/push step.
3. Another passenger opens **Find a Swap**, searches by train number/name and journey date, selects a compatible verified journey, and sends one proposal.
4. The request owner opens **My Swaps → Received Proposals** and chooses **Accept** or **Reject**.
5. Accepting creates one shared Swap ID, marks both passengers' public listings as matched, closes other pending proposals attached to those listings, and notifies both passengers.
6. Each passenger independently selects **Confirm coordination completed**. The status changes to Completed only after both confirmations.

## Simplifications made

- New requests publish immediately; no draft then push/publish step.
- A passenger's own listing is not silently cancelled merely because they send a proposal to another passenger.
- SeatSwap proposals use the SeatSwap workflow instead of being blocked by unrelated legacy ExchangeRequest records.
- Once a proposal is accepted, listings for both journeys are removed from public search and their other pending proposals are closed.
- Both participants' listings move to Completed after both participants confirm.
- Received and sent proposal lists remain available in the SeatSwap page and My Swaps page.

## Eligibility and safeguards retained

- Only the authenticated owner can publish their journey.
- Journey must be active, PNR verified and admin-approved, not already matched, and not locked.
- Proposals must use another passenger's active request, the same train/date/class, and a compatible overlapping route.
- A passenger cannot propose on their own request.
- Acceptance is owner-only and transactional; only one proposal can win a request.
- Public search does not expose PNR or private passenger contact details.
- RailSwap coordinates passenger interest only; it does not modify an official railway reservation.

## Test with two accounts

1. Ensure both test accounts have separate, future, PNR-approved journeys for the same train/date/class with overlapping route segments.
2. Account A publishes its seat. Confirm the request appears in Account B's Find a Swap search.
3. Account B sends a proposal using its own eligible journey.
4. Refresh Account A's **My Swaps → Received Proposals**. The pending proposal should appear with Accept/Reject actions.
5. Account A accepts. Verify both accounts see the same Swap ID and the two public listings disappear from Find a Swap.
6. Confirm from Account A. Status should remain accepted and show Account B as pending.
7. Confirm from Account B. Both accounts should now show Completed.
8. Repeat with Reject and verify the request remains active and the rejected proposal remains in history.

## Deployment notes

Deploy the backend and frontend together. The backend acceptance/completion handlers use MongoDB transactions, so production MongoDB must support transactions (MongoDB Atlas or a replica set). Keep the existing environment variables configured in the hosting dashboard; this ZIP deliberately excludes `.env` files, credentials, Git metadata, dependencies and build output.

## Validation performed in this workspace

- `node --check railswap-backend/src/controllers/seatSwapController.js` passed.
- `npm --prefix railswap-backend test` passed: 12 tests.
- Frontend production build could not be run because dependency installation did not complete in this workspace. Run `npm ci` and `npm run build` in `railswap-frontend` before deployment.
- No live MongoDB/API end-to-end test was possible here. Complete the two-account test above after deploying to the configured database.
