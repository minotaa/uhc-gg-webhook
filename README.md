# uhc-gg-webhook

Cloudflare Worker that polls the [uhc.gg hosting API](https://hosts.uhc.gg/api/docs/#/Matches/get_matches_upcoming)
`/matches/upcoming` endpoint every minute and posts a Discord notification for any match that:

- is not `removed`, and
- opens within the next 15 minutes (configurable via `MATCH_WINDOW_MINUTES` in [wrangler.toml](wrangler.toml)).

Each match is only posted once, tracked in-memory for as long as the worker's isolate stays warm
(matches never reappear from the API more than 30 minutes after they open, so there's no need for
persistent storage).

## Deploy

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/minotaa/uhc-gg-webhook)

Click the button, sign in to your Cloudflare account, and you'll be prompted for your Discord
webhook URL before it builds and deploys automatically - no local setup required.

## Manual setup

1. Install dependencies:
   ```sh
   npm install
   ```
2. Set your Discord webhook URL as a secret:
   ```sh
   npx wrangler secret put DISCORD_WEBHOOK_URL
   ```
3. Deploy:
   ```sh
   npm run deploy
   ```

## Local development

Copy `.dev.vars.example` to `.dev.vars` and fill in your webhook URL, then run:

```sh
npm run dev
```

Visiting the worker's local URL triggers an immediate check (in addition to the cron trigger),
which is useful for testing without waiting for the schedule.
