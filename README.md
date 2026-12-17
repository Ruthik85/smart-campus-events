# Smart Campus Event Management System (Phase 2)

Full-stack upgrade of the Smart Campus Event Management System migrating from **LocalStorage** to **MongoDB** with an **Express + Mongoose** backend and **Vanilla JavaScript (Fetch API)** frontend.

## Tech Stack
- **Frontend:** HTML5, CSS3, Bootstrap 5 (Dark/Light Mode), Vanilla JS (ES6+), Fetch API
- **Backend:** Node.js, Express, MongoDB, Mongoose
- **Architecture:** Separated `models/`, `controllers/`, `routes/`, `middleware/`, `utils/`

## Setup & Run
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and update `MONGO_URI` if needed.
3. Seed sample events (`E101`–`E103`) and students (`101`–`105`):
   ```bash
   npm run seed
   ```
4. Start the server:
   ```bash
   npm start
   ```
5. Open `http://localhost:5000`.

## Hard Rules Implemented
1. **No double booking:** Atomic conditional `Event.findOneAndUpdate()` with `$expr` and `$inc`.
2. **Safe retries:** Optional `Idempotency-Key` header stored in `idempotencykeys` with a unique index.
3. **Audit trail:** All creates, updates (FIFO promotions), and soft deletes logged in `auditlogs` (`GET /auditlogs?recordId=`).
4. **Soft delete:** Cancellations set `isDeleted: true`; hidden in UI/reports, visible in MongoDB Compass.
5. **Central error handling:** Consistent `400`, `404`, `409`, and `500` JSON responses with server logging.
6. **Migration:** `POST /import` migrates Phase 1 `localStorage` data idempotently using natural keys.
7. **Performance:** Partial unique index `(studentId, eventId)` and compound query index `(eventId, status, isDeleted, timestamp)`.
