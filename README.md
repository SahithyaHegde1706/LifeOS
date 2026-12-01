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

Set `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` in `server/.env`. The example
uses a local MongoDB instance and the default Vite origin. Generate a unique
JWT secret (at least 32 characters) with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Never commit `server/.env` or use the example secret in production.

The public landing page remains available at `/`; registration and login are
available at `/register` and `/login`. Application routes and authenticated
API access require a valid session cookie. The client uses the Vite `/api`
proxy in development. In production, keep the frontend and API same-site for
the `SameSite=Lax` session cookie; configure `VITE_API_URL` and `CLIENT_URL` to
the API URL and exact frontend origin when using a separate API host.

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
