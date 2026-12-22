# Shree Umreth Khadayta Mitra Mandal

Official bilingual (English & Gujarati) community website and admin management portal built on the MERN stack.

## Phase 1 Foundation Scope

- Monorepo setup with `client/` (React + Vite + Tailwind CSS v4 + React Router + Axios) and `server/` (Node.js + Express + Mongoose + Helmet + CORS).
- Approved visual design tokens (`#F7F4EE`, `#292820`, `#8B7355`, `#E7E0D4`) and English/Gujarati font pairing (`Cormorant Garamond`, `Noto Serif Gujarati`, `Inter`, `Noto Sans Gujarati`).
- Backend health-check endpoint (`GET /api/health`) and centralized error handling.
- Environment-based frontend-to-backend integration.

## Repository Structure

```text
shree-umreth-khadayta-mitra-mandal/
├── client/
│   ├── src/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── scripts/
│   └── dev.mjs
├── .gitignore
├── Agents.md
├── Mandal_PRD.pdf
├── package.json
└── README.md
```

## Prerequisites

- Node.js `>= 20.0.0`
- npm `>= 10.0.0`
- MongoDB Atlas account (for database connectivity)

## Local Setup

1. Install dependencies from the repository root:

```bash
npm install
```

2. Configure backend environment variables by copying `server/.env.example` to `server/.env`:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=
CLIENT_URL=http://localhost:5173
```

3. Configure frontend environment variables by copying `client/.env.example` to `client/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### Configuring MongoDB Atlas

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create or open your project cluster.
2. Create a database user with read/write permissions under **Database Access**.
3. Whitelist your development IP address (or configure network access appropriately) under **Network Access**.
4. Open **Database -> Connect -> Drivers**, copy the `mongodb+srv://...` connection string, replace `<password>` and the database name, and set it as `MONGODB_URI` in `server/.env`.

## Available Commands

Run from the repository root:

| Command | Description |
| --- | --- |
| `npm run dev` | Starts both the Express backend (`http://localhost:5000`) and Vite frontend (`http://localhost:5173`) |
| `npm run server` | Starts the Express backend in watch mode |
| `npm run client` | Starts the Vite frontend development server |
| `npm run build` | Builds the frontend production bundle into `client/dist/` |
| `npm run lint` | Runs ESLint across the frontend codebase |
| `npm start` | Starts the Express backend in standard Node mode |

## API Health Endpoint

- **GET** `/api/health`

Response:

```json
{
  "success": true,
  "message": "Server is running",
  "environment": "development",
  "database": "not_configured",
  "timestamp": "2026-12-22T00:00:00.000Z"
}
```
