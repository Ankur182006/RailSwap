# RailSwap Chat Media Sharing

## Included
- Text messages continue to use the existing chat API.
- Attach up to 5 files in one message.
- Supported: JPEG/PNG/WebP/GIF images, PDF, MP4/WebM video, TXT/CSV and Word/Excel/PowerPoint documents.
- Maximum 12 MB per file; maximum 5 files per message.
- Image preview, video playback, PDF open/download and document download.
- Upload progress, file validation and readable errors.
- Real-time Socket.IO delivery for text/media messages and message deletion.
- Sender-only message deletion; attached GridFS files are deleted with the message.
- Attachment downloads require login and conversation membership.

## Storage
Media is stored in MongoDB GridFS (`chatMedia` bucket), not in a public uploads folder. This uses the MongoDB connection already configured by RailSwap and avoids temporary local-disk storage on hosting platforms. Use MongoDB Atlas or another persistent MongoDB deployment with enough storage.

## Local setup
1. Open `railswap-backend`.
2. Run `npm install` (no new npm package is required for this media implementation).
3. Confirm `.env` contains the existing `MONGO_URI` / MongoDB connection string and `JWT_SECRET`.
4. Start backend: `npm run dev`.
5. Open `railswap-frontend` in another terminal and run `npm install` if needed, then `npm run dev`.
6. Test with two accepted-conversation participants in separate browser sessions.

## API routes
- `POST /api/chat/:requestId/messages/attachments`
- `POST /api/chat/seatswap/:proposalId/messages/attachments`
- `GET /api/chat/:requestId/messages/:messageId/attachments/:fileId`
- `GET /api/chat/seatswap/:proposalId/messages/:messageId/attachments/:fileId`
- `DELETE /api/chat/:requestId/messages/:messageId`
- `DELETE /api/chat/seatswap/:proposalId/messages/:messageId`

All routes are authenticated. Download endpoints additionally verify conversation membership and that the file belongs to the message.

## Important
- This archive contains source changes only; `node_modules`, `.env`, and `.git` are excluded.
- The frontend/backend build and full two-account integration test should be run in your local environment before deployment.
- File type checks use the browser-supplied MIME type. For a production deployment handling untrusted uploads at scale, add server-side file-signature scanning and malware scanning.
