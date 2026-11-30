import * as store from "./store";
import { SYNC_INTERVAL_SECONDS, SYNC_IN_STUDIO, WEBSITE_API_KEY, WEBSITE_API_URL } from "./config";

const HttpService = game.GetService("HttpService");
const RunService = game.GetService("RunService");

const MAX_SERVERS_PER_PUSH = 1000;

// JobId is empty in Studio
const jobId = game.JobId !== "" ? game.JobId : "studio";

let lastWarn = -math.huge;
function warnThrottled(message: string) {
	if (os.clock() - lastWarn < 60) return;
	lastWarn = os.clock();
	warn(`[WebSync] ${message}`);
}

// Reads the online list out of HashMap and sends it to the website.
function push() {
	const entries = store.listOnline();
	if (entries === undefined) return;

	const servers = entries
		.sort((a, b) => a.players > b.players)
		.map((e) => ({
			id: e.id,
			name: e.name,
			ownerUserId: e.ownerUserId,
			ownerName: e.ownerName,
			players: e.players,
			maxPlayers: e.maxPlayers,
			startedAt: e.startedAt,
		}));
	while (servers.size() > MAX_SERVERS_PER_PUSH) servers.pop();

	const body = HttpService.JSONEncode({
		universeId: game.GameId,
		placeId: game.PlaceId,
		sentAt: os.time(),
		servers,
	});

	const [ok, response] = pcall(() =>
		HttpService.RequestAsync({
			Url: WEBSITE_API_URL,
			Method: "POST",
			Headers: {
				"Content-Type": "application/json",
				"x-api-key": WEBSITE_API_KEY,
			},
			Body: body,
		}),
	);

	if (!ok) {
		warnThrottled(
			`Request failed: ${response}. Check: (1) "Allow HTTP Requests" is on, (2) the website is running, (3) localhost often does NOT work from Roblox: use a public https URL (e.g. a Cloudflare tunnel).`,
		);
		return;
	}
	if (!response.Success) {
		const code = response.StatusCode;
		const hint =
			code === 404
				? "Wrong URL: WEBSITE_API_URL must end with /api/servers/sync"
				: code === 401
					? "Wrong key: WEBSITE_API_KEY must match API_KEY on the website"
					: code === 500
						? "The website itself returns an error: check your hosting logs (Vercel -> Logs)"
						: "See the status code above";
		warnThrottled(`Website responded ${code} ${response.StatusMessage}. ${hint}`);
		return;
	}
}

export function startWebSync() {
	if (WEBSITE_API_URL === "") {
		return;
	}
	if (RunService.IsStudio() && !SYNC_IN_STUDIO) {
		return;
	}

	game.BindToClose(() => store.releaseLeader(jobId));

	task.spawn(() => {
		task.wait(math.random() * 5); 
		while (true) {
			// Only the leader (1 server at a time) pushes
			if (store.tryAcquireLeader(jobId)) push();
			task.wait(SYNC_INTERVAL_SECONDS);
		}
	});
}