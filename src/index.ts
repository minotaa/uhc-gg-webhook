export interface Env {
	DISCORD_WEBHOOK_URL: string;
	MATCH_WINDOW_MINUTES: string;
	DISCORD_PING_ROLE_ID?: string;
}

interface Match {
	id: number;
	author: string;
	hostingName?: string;
	count: number;
	opens: string;
	address?: string;
	ip: string;
	scenarios: string[];
	tags: string[];
	teams: string;
	size?: number;
	customStyle?: string;
	region: string;
	removed: boolean;
	mainVersion: string;
	version: string;
	slots: number;
	length: number;
	mapSize: number;
	tournament: boolean;
}

const MATCHES_URL = 'https://hosts.uhc.gg/api/matches/upcoming';
const notifiedMatches = new Map<number, number>();
const FORGET_AFTER_MS = 40 * 60_000;

export default {
	async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
		ctx.waitUntil(checkUpcomingMatches(env));
	},

	async fetch(_request: Request, env: Env): Promise<Response> {
		const posted = await checkUpcomingMatches(env);
		return new Response(`Checked matches, posted ${posted} notification(s).`, { status: 200 });
	},
} satisfies ExportedHandler<Env>;

async function checkUpcomingMatches(env: Env): Promise<number> {
	if (!env.DISCORD_WEBHOOK_URL) {
		console.error('DISCORD_WEBHOOK_URL is not configured.');
		return 0;
	}

	const windowMinutes = Number(env.MATCH_WINDOW_MINUTES) || 15;

	const response = await fetch(MATCHES_URL, {
		headers: { accept: 'application/json' },
	});

	if (!response.ok) {
		console.error(`Failed to fetch upcoming matches: ${response.status} ${response.statusText}`);
		return 0;
	}

	const matches = (await response.json()) as Match[];
	const now = Date.now();
	pruneNotifiedMatches(now);
	let posted = 0;

	for (const match of matches) {
		if (match.removed) continue;

		const opensAt = Date.parse(match.opens);
		if (Number.isNaN(opensAt)) continue;

		const minutesUntilOpen = (opensAt - now) / 60_000;
		if (minutesUntilOpen < 0 || minutesUntilOpen > windowMinutes) continue;

		if (notifiedMatches.has(match.id)) continue;

		await postToDiscord(env.DISCORD_WEBHOOK_URL, match, env.DISCORD_PING_ROLE_ID);
		notifiedMatches.set(match.id, opensAt);
		posted++;
	}

	return posted;
}

function pruneNotifiedMatches(now: number): void {
	for (const [matchId, opensAt] of notifiedMatches) {
		if (now - opensAt > FORGET_AFTER_MS) {
			notifiedMatches.delete(matchId);
		}
	}
}

function formatTeamStyle(match: Match): string {
	switch (match.teams) {
		case 'ffa':
			return 'FFA';
		case 'rvb':
			return 'Red vs. Blue';
		case 'custom':
			return `${match.customStyle}`;
		case 'mystery':
			return match.size === 0 ? 'Mystery ToX' : `Mystery To${match.size}`;
		case 'market':
			return 'Auction';
		case 'chosen':
			return `Chosen To${match.size}`;
		case 'random':
			return `Random To${match.size}`;
		case 'captains':
			return match.size === 0 ? 'Captains ToX' : `Captains To${match.size}`;
		default:
			return match.teams;
	}
}

async function postToDiscord(webhookUrl: string, match: Match, pingRoleId?: string): Promise<void> {
	const opensUnix = Math.floor(Date.parse(match.opens) / 1000);
	const connect = match.address || match.ip;
	const matchpost = `https://hosts.uhc.gg/m/${match.id}`;

	const fields: { name: string; value: string; inline?: boolean }[] = [
		{ name: 'Team Size:', value: formatTeamStyle(match), inline: true },
		{ name: 'Open Time:', value: `<t:${opensUnix}:t> UTC | <t:${opensUnix}:R>`, inline: true },
		{ name: 'Version:', value: match.version, inline: true },
		{ name: 'IP:', value: `${connect}: ${match.region}`, inline: true },
		{ name: 'Matchpost:', value: matchpost },
	];

	if (match.scenarios?.length) {
		const scenarioLabel = match.scenarios.length === 1 ? 'Scenario' : 'Scenarios';
		fields.push({ name: `${scenarioLabel} (${match.scenarios.length}):`, value: match.scenarios.join(', ') });
	}

	const hostName = match.hostingName || match.author;

	const body = {
		content: pingRoleId ? `<@&${pingRoleId}>` : undefined,
		allowed_mentions: { roles: pingRoleId ? [pingRoleId] : [] },
		embeds: [
			{
				title: `${hostName}'s #${match.count}${match.tournament ? ' 🏆 (Tournament)' : ''}`,
				url: matchpost,
				color: 0xffc31f,
				fields,
				footer: { text: `Match #${match.id}` },
			},
		],
	};

	const res = await fetch(webhookUrl, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body),
	});

	if (!res.ok) {
		console.error(`Failed to post to Discord webhook: ${res.status} ${await res.text()}`);
	}
}
