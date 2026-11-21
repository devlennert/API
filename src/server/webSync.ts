import * as store from "./store";
import { SYNC_INTERVAL_SECONDS, SYNC_IN_STUDIO, WEBSITE_API_KEY, WEBSITE_API_URL } from "./config";

const HttpService = game.GetService("HttpService");
const RunService = game.GetService("RunService");

const MAX_SERVERS_PER_PUSH = 200;

// JobId is leeg in Studio
const jobId = game.JobId !== "" ? game.JobId : "studio";

let lastWarn = -math.huge;
function warnThrottled(message: string) {
	if (os.clock() - lastWarn < 60) return;
	lastWarn = os.clock();
	warn(`[WebSync] ${message}`);
}

/** Leest de online lijst uit de HashMap en stuurt hem naar de website. */
function push() {
	const entries = store.listOnline();
	if (entries === undefined) return; // MemoryStore fout: niets pushen (niet de lijst per ongeluk legen)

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
		warnThrottled(`Request mislukt: ${response}. Staat "Allow HTTP Requests" aan in Game Settings -> Security?`);
		return;
	}
	if (!response.Success) {
		warnThrottled(`Website antwoordde ${response.StatusCode} ${response.StatusMessage}`);
	}
}

export function startWebSync() {
	if (WEBSITE_API_URL === "") return; // nog niet ingesteld: sync staat uit
	if (RunService.IsStudio() && !SYNC_IN_STUDIO) return;

	game.BindToClose(() => store.releaseLeader(jobId));

	task.spawn(() => {
		while (true) {
			// Alleen de leader (1 server tegelijk) pusht
			if (store.tryAcquireLeader(jobId)) push();
			task.wait(SYNC_INTERVAL_SECONDS);
		}
	});
}