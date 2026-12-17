# Message Module API Payloads

Base URL: `http://localhost:5000/api/messages`

All endpoints require the `Authorization: Bearer <jwt_token>` header.

---

## 1. Send Message
**Endpoint:** `POST /api/messages/send`

- **Allowed roles:** `STUDENT <-> ALUMNI` and `ALUMNI <-> ALUMNI` (`ADMIN` and `STUDENT <-> STUDENT` return `403`)
- **Unknown messenger rule:** While conversation `status` is `PENDING`, the initiator can send at most **3** messages (`403` with `limitReached: true` on the 4th). Once accepted (or replied to by recipient), there is no limit.

### Option A: Text-only (`application/json`)
```json
{
  "receiverId": "6b220fc34ea54baa6e446d52",
  "text": "Hello! I would like to connect regarding mentorship."
}
```

### Option B: With Images / Documents (`multipart/form-data`)
Up to **5 files** (images or PDF/DOC/DOCX/XLS/XLSX/PPT/PPTX/TXT, max **10MB** each). Uploaded to S3 under `messages/<conversationId>/`.

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `receiverId` | Text | Yes | Recipient's MongoDB User `_id` |
| `text` | Text | Optional* | Message text (*required if no attachments) |
| `attachments` | File (multiple) | Optional* | Up to 5 image/document files (also accepts `files` or `file`) |

**Example Response (`201 Created`):**
```json
{
  "success": true,
  "conversation": {
    "id": "676000000000000000000001",
    "status": "PENDING",
    "requestMessageCount": 1,
    "remainingMessages": 2
  },
  "message": {
    "_id": "676000000000000000000002",
    "conversationId": "676000000000000000000001",
    "sender": {
      "_id": "6b220fc34ea54baa6e446d50",
      "name": "Priyadharsan T",
      "displayName": "Priyadharsan T",
      "email": "student@gmail.com",
      "role": "STUDENT"
    },
    "receiver": {
      "_id": "6b220fc34ea54baa6e446d52",
      "name": "Arjun Kumar",
      "displayName": "Arjun Kumar",
      "email": "alumini@gmail.com",
      "role": "ALUMNI"
    },
    "text": "Hello! I would like to connect regarding mentorship.",
    "attachments": [
      {
        "url": "https://<bucket>.s3.<region>.amazonaws.com/messages/676000000000000000000001/1765863000000-resume.pdf",
        "key": "messages/676000000000000000000001/1765863000000-resume.pdf",
        "fileName": "resume.pdf",
        "mimeType": "application/pdf",
        "size": 104857,
        "fileType": "document"
      }
    ],
    "readBy": ["6b220fc34ea54baa6e446d50"],
    "createdAt": "2026-12-16T05:30:00.000Z"
  }
}
```

---

## 2. Accept New Messenger (Allow Unlimited Messages)
**Endpoint:** `PATCH /api/messages/:conversationId/accept`

Only the `recipient` of the pending conversation can call this endpoint.

- **Body:** None

**Example Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Message request accepted. User can now message without restriction.",
  "conversation": {
    "_id": "676000000000000000000001",
    "status": "ACCEPTED",
    "requestMessageCount": 3,
    "acceptedAt": "2026-12-16T05:32:00.000Z"
  }
}
```

---

## 3. Get Pending Message Requests
**Endpoint:** `GET /api/messages/requests`

- **Body:** None

**Example Response (`200 OK`):**
```json
{
  "success": true,
  "requests": [
    {
      "_id": "676000000000000000000001",
      "initiator": {
        "_id": "6b220fc34ea54baa6e446d50",
        "name": "Priyadharsan T",
        "displayName": "Priyadharsan T",
        "email": "student@gmail.com",
        "role": "STUDENT"
      },
      "status": "PENDING",
      "requestMessageCount": 1,
      "lastMessageText": "Hello! I would like to connect regarding mentorship.",
      "lastMessageAt": "2026-12-16T05:30:00.000Z"
    }
  ]
}
```

---

## 4. Get Conversations
**Endpoint:** `GET /api/messages/conversations?filter=accepted`

- **Query params:** `filter` = `accepted` (default) | `pending` | `all`
- **Body:** None

---

## 5. Get Messages in a Conversation
**Endpoint:** `GET /api/messages/:conversationId?page=1&limit=30`

- **Query params:** `page` (default `1`), `limit` (default `30`, max `100`)
- **Body:** None
- Automatically marks unread messages addressed to the logged-in user as read.

---

## 6. Socket.IO Real-Time Events
Connect to `http://localhost:5000` with JWT:
```js
import { io } from "socket.io-client";

const socket = io("http://localhost:5000", {
  auth: { token: sessionStorage.getItem("token") },
});
```

| Event | Direction | Payload |
| :--- | :--- | :--- |
| `message:new` | Server → Client | `{ conversationId, conversationStatus, message }` |
| `message:accepted` | Server → Client | `{ conversationId, status: "ACCEPTED", acceptedAt }` |
| `message:read` | Server → Client | `{ conversationId, readBy }` |
