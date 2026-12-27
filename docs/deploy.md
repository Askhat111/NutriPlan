# Deployment

The root `Dockerfile` builds one image: the API server also serves the built client, so the app and `/api` share one origin.

## Render

1. Sign in at https://render.com with your GitHub account.
2. Choose **New → Blueprint** and select this repository. Render reads `render.yaml` and creates the web service and the PostgreSQL database.
3. When asked for `ANTHROPIC_API_KEY`, paste a key or leave it empty (AI requests then fall back to seeded recipes).
4. Wait for the first build. The server applies the database schema and seeds products and recipes on start.
5. Open the service URL and check `/api/health`.

Free plans have limits (the service sleeps when idle and free databases expire). Check the current terms on Render before relying on them.

## Any Docker host

```bash
docker build -t nutriplan .
docker run -p 4000:4000 \
  -e DATABASE_URL=postgresql://user:password@host:5432/nutriplan \
  -e JWT_ACCESS_SECRET=<32+ random characters> \
  -e JWT_REFRESH_SECRET=<another 32+ random characters> \
  -e COOKIE_SECURE=true \
  nutriplan
```

Set `COOKIE_SECURE=true` only when the app is served over HTTPS.
