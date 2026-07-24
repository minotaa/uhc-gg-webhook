# uhc-gg-webhook

Cloudflare Worker that polls the [hosts.uhc.gg API](https://hosts.uhc.gg/api/docs)
`/matches/upcoming` endpoint every minute and posts a Discord notification for any match. Can optionally ping a role.

## Deploy

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/minotaa/uhc-gg-webhook)

Click the button, sign in to your Cloudflare account, and you'll be prompted for your Discord
webhook URL before it builds and deploys automatically... so no local setup required.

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