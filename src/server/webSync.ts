import * as store from "./store";
import { SYNC_INTERVAL_SECONDS, SYNC_IN_STUDIO, WEBSITE_API_KEY, WEBSITE_API_URL } from "./config";

const HttpService = game.GetService("HttpService");
const RunService = game.GetService("RunService");

const MAX_SERVERS_PER_PUSH = 1000;

// JobId is leeg in Studio
const jobId = game.JobId !== "" ? game.JobId : "studio";

let lastCount = -1;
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
		warnThrottled(
			`Request mislukt: ${response}. Controleer: (1) "Allow HTTP Requests" aan, (2) draait de website, (3) localhost werkt vaak NIET vanuit Roblox: gebruik een publieke https URL (bv. een Cloudflare tunnel).`,
		);
		return;
	}
	if (!response.Success) {
		const code = response.StatusCode;
		const hint =
			code === 404
				? "De URL klopt niet: WEBSITE_API_URL moet eindigen op /api/servers/sync"
				: code === 401
					? "De sleutel klopt niet: WEBSITE_API_KEY moet gelijk zijn aan API_KEY op de website"
					: code === 500
						? "De website zelf geeft een fout: kijk in de logs van je hosting (Vercel -> Logs)"
						: "Zie de statuscode hierboven";
		warnThrottled(`Website antwoordde ${code} ${response.StatusMessage}. ${hint}`);
		return;
	}
	if (servers.size() !== lastCount) {
		lastCount = servers.size();
		print(`[WebSync] ${lastCount} online server(s) naar de website gestuurd`);
	}
}

export function startWebSync() {
	if (WEBSITE_API_URL === "") {
		print("[WebSync] uit: WEBSITE_API_URL in src/server/config.ts is leeg");
		return;
	}
	if (RunService.IsStudio() && !SYNC_IN_STUDIO) {
		print("[WebSync] uit: SYNC_IN_STUDIO staat op false");
		return;
	}
	print(`[WebSync] actief, stuurt elke ${SYNC_INTERVAL_SECONDS}s naar ${WEBSITE_API_URL}`);
	if (WEBSITE_API_URL.find("/api/servers/sync", 1, true)[0] === undefined) {
		warn("[WebSync] WEBSITE_API_URL moet eindigen op /api/servers/sync, bv. https://jouwsite.vercel.app/api/servers/sync");
	}
	const lower = WEBSITE_API_URL.lower();
	if (lower.find("localhost", 1, true)[0] !== undefined || lower.find("127.0.0.1", 1, true)[0] !== undefined) {
		warn("[WebSync] Let op: localhost wordt door Roblox vaak geweigerd en werkt nooit in de echte game. Gebruik een publieke https URL.");
	}

	game.BindToClose(() => store.releaseLeader(jobId));

	let wasLeader: boolean | undefined;
	task.spawn(() => {
		task.wait(math.random() * 5); // kleine willekeurige start zodat niet alle servers tegelijk checken
		while (true) {
			// Alleen de leader (1 server tegelijk) pusht
			const isLeader = store.tryAcquireLeader(jobId);
			if (isLeader !== wasLeader) {
				wasLeader = isLeader;
				print(
					isLeader
						? "[WebSync] deze server is de leader en stuurt naar de website"
						: "[WebSync] GEEN leader (een andere server of een fout): deze server stuurt niets",
				);
			}
			if (isLeader) push();
			task.wait(SYNC_INTERVAL_SECONDS);
		}
	});
}