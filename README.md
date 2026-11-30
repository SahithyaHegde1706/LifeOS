# LifeOS

LifeOS is a personal digital twin application. The project is split into two
independent npm projects:

- `client/` — React, TypeScript, and Vite frontend
- `server/` — Express and TypeScript backend

## Development

Install dependencies from each project directory:

```sh
cd client
npm install
cd ../server
npm install
cp .env.example .env
```

Set `MONGODB_URI` in `server/.env` to connect to MongoDB. The example uses a
local MongoDB instance.

In separate terminals, start the frontend and backend:

```sh
cd client
npm run dev
```

```sh
cd server
npm run dev
```

The frontend runs at <http://127.0.0.1:5173> and proxies `/api` requests to
the backend at <http://127.0.0.1:3000>. The health endpoint is
<http://127.0.0.1:3000/api/health>.

Run TypeScript checks with `npm run typecheck` from either `client/` or
`server/`.
