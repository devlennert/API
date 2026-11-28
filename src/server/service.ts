import {
	JoinResult,
	MAX_OWNED_SERVERS,
	OnlineServerInfo,
	OwnedServerInfo,
	PRIVATE_SERVER_GAMEPASS_ID,
	REMOTES_FOLDER,
	Remotes,
} from "shared/module";
import { STUDIO_SIMULATE_ONLINE } from "./config";
import * as store from "./store";

const Players = game.GetService("Players");
const ReplicatedStorage = game.GetService("ReplicatedStorage");
const MarketplaceService = game.GetService("MarketplaceService");
const TeleportService = game.GetService("TeleportService");
const RunService = game.GetService("RunService");
const HttpService = game.GetService("HttpService");

// Remotes

const folder = new Instance("Folder");
folder.Name = REMOTES_FOLDER;
folder.Parent = ReplicatedStorage;

const getOnlineRemote = new Instance("RemoteFunction");
const getMyRemote = new Instance("RemoteFunction");
const joinRemote = new Instance("RemoteFunction");
const purchaseRemote = new Instance("RemoteEvent");
const changedRemote = new Instance("RemoteEvent");
const noticeRemote = new Instance("RemoteEvent");

getOnlineRemote.Name = Remotes.GetOnlineServers;
getMyRemote.Name = Remotes.GetMyServers;
joinRemote.Name = Remotes.JoinServer;
purchaseRemote.Name = Remotes.PurchaseServer;
changedRemote.Name = Remotes.ServersChanged;
noticeRemote.Name = Remotes.Notice;

for (const remote of [getOnlineRemote, getMyRemote, joinRemote, purchaseRemote, changedRemote, noticeRemote]) {
	remote.Parent = folder;
}

//  Throttle 

const throttles = new Map<Player, Map<string, number>>();
const myCache = new Map<Player, { at: number; data: OwnedServerInfo[] }>();

function throttled(player: Player, key: string, seconds: number): boolean {
	let perPlayer = throttles.get(player);
	if (perPlayer === undefined) {
		perPlayer = new Map();
		throttles.set(player, perPlayer);
	}
	const now = os.clock();
	const last = perPlayer.get(key);
	if (last !== undefined && now - last < seconds) return true;
	perPlayer.set(key, now);
	return false;
}

Players.PlayerRemoving.Connect((player) => {
	throttles.delete(player);
	myCache.delete(player);
});

//  Online list 

let onlineCache: OnlineServerInfo[] = [];
let onlineCachedAt = -math.huge;

function getOnline(): OnlineServerInfo[] {
	if (os.clock() - onlineCachedAt < 5) return onlineCache;
	onlineCachedAt = os.clock(); 
	const entries = store.listOnline();
	if (entries !== undefined) {
		onlineCache = entries
			.map((e) => ({
				id: e.id,
				name: e.name,
				ownerName: e.ownerName,
				players: e.players,
				maxPlayers: e.maxPlayers,
			}))
			.sort((a, b) => a.players > b.players);
	}
	return onlineCache;
}

getOnlineRemote.OnServerInvoke = () => getOnline();

//  My servers 

getMyRemote.OnServerInvoke = (player) => {
	const cached = myCache.get(player);
	if (cached !== undefined && os.clock() - cached.at < 2) return cached.data;

	const ids = store.getOwnedIds(player.UserId);
	if (ids === undefined) return cached?.data;

	const online = getOnline();
	const data: OwnedServerInfo[] = [];
	for (const id of ids) {
		const record = store.getServer(id);
		if (record === undefined) continue;
		data.push({
			id,
			name: record.name,
			createdAt: record.createdAt,
			players: online.find((s) => s.id === id)?.players ?? 0,
		});
	}
	data.sort((a, b) => a.createdAt < b.createdAt);
	myCache.set(player, { at: os.clock(), data });
	return data;
};

//  Joining

joinRemote.OnServerInvoke = (player, serverId): JoinResult => {
	if (!typeIs(serverId, "string")) return { ok: false, message: "Invalid server" };
	if (throttled(player, "join", 3)) return { ok: false, message: "Please wait a moment" };
	if (serverId === game.PrivateServerId) return { ok: false, message: "You are already in this server" };

	const record = store.getServer(serverId);
	if (record === undefined) return { ok: false, message: "Server not found" };

	const isOwner = record.ownerUserId === player.UserId;
	const isListed = getOnline().some((s) => s.id === serverId);
	if (!isOwner && !isListed) return { ok: false, message: "This server is not online" };

	const [ok, err] = pcall(() => TeleportService.TeleportToPrivateServer(game.PlaceId, record.accessCode, [player]));
	if (!ok) {
		warn(`[PrivateServers] Teleport mislukt: ${err}`);
		return { ok: false, message: "Teleport failed, try again" };
	}
	return { ok: true };
};

// Buying 

const creating = new Set<number>();


function ensureServer(player: Player, ownershipKnown: boolean): boolean {
	const userId = player.UserId;
	if (creating.has(userId)) return false;
	creating.add(userId);
	const result = createServerIfNeeded(player, ownershipKnown);
	creating.delete(userId);
	return result;
}

// Reserves a new server and stores it
function createServerRecord(userId: number, ownerName: string): boolean {
	const [reserved, reservedResult] = pcall(() => {
		const [accessCode, privateServerId] = TeleportService.ReserveServer(game.PlaceId);
		return { accessCode, privateServerId };
	});
	if (!reserved) {
		warn(`[PrivateServers] ReserveServer mislukt: ${reservedResult}`);
		return false;
	}
	const reservedData = reservedResult as { accessCode: string; privateServerId: string };
	const accessCode = reservedData.accessCode;
	let privateServerId = reservedData.privateServerId;

	// Studio returns an empty privateServerId, which is an invalid HashMap key
	if (privateServerId === undefined || privateServerId === "") {
		if (RunService.IsStudio()) {
			privateServerId = `studio-${HttpService.GenerateGUID(false)}`;
			warn("[PrivateServers] Studio: fake server zodat je de UI kunt testen. Teleporten werkt alleen in de echte game.");
		} else {
			warn("[PrivateServers] ReserveServer gaf geen privateServerId terug, server niet opgeslagen");
			return false;
		}
	}

	const saved = store.saveServer({
		id: privateServerId,
		accessCode,
		name: `${ownerName}'s Server`,
		ownerUserId: userId,
		ownerName,
		createdAt: os.time(),
	});
	if (!saved) return false;
	return store.addOwned(userId, privateServerId);
}

function createServerIfNeeded(player: Player, ownershipKnown: boolean): boolean {
	const userId = player.UserId;

	const owned = store.getOwnedIds(userId);
	if (owned === undefined) return false;
	if (owned.size() >= MAX_OWNED_SERVERS) return true;

	if (!ownershipKnown) {
		const [ok, owns] = pcall(() => MarketplaceService.UserOwnsGamePassAsync(userId as never, PRIVATE_SERVER_GAMEPASS_ID));
		if (!ok || owns !== true) return false;
	}

	return createServerRecord(userId, player.Name);
}

export type GrantResult = "created" | "already-owns" | "error";

// Grants a free server to a player
export function grantServer(userId: number, ownerName: string): GrantResult {
	if (creating.has(userId)) return "error";
	creating.add(userId);

	let result: GrantResult = "error";
	const owned = store.getOwnedIds(userId);
	if (owned !== undefined) {
		if (owned.size() >= MAX_OWNED_SERVERS) result = "already-owns";
		else result = createServerRecord(userId, ownerName) ? "created" : "error";
	}
	creating.delete(userId);

	const target = Players.GetPlayerByUserId(userId);
	if (target !== undefined && result === "created") {
		myCache.delete(target);
		changedRemote.FireClient(target); // refresh My Servers
	}
	return result;
}

// Notification
export function notify(player: Player, text: string) {
	noticeRemote.FireClient(player, text);
}

purchaseRemote.OnServerEvent.Connect((player) => {
	if (throttled(player, "purchase", 3)) {
		changedRemote.FireClient(player);
		return;
	}
	if (PRIVATE_SERVER_GAMEPASS_ID === 0) {
		warn("[PrivateServers] PRIVATE_SERVER_GAMEPASS_ID staat nog op 0: zet je Game Pass ID in shared/module.ts");
		changedRemote.FireClient(player);
		return;
	}

	const owned = store.getOwnedIds(player.UserId);
	if (owned === undefined || owned.size() >= MAX_OWNED_SERVERS) {
		changedRemote.FireClient(player); // client returns to "My Servers"
		return;
	}

	// Does the player own the gamepass 
	const [ok, owns] = pcall(() => MarketplaceService.UserOwnsGamePassAsync(player.UserId as never, PRIVATE_SERVER_GAMEPASS_ID));
	if (ok && owns === true) {
		ensureServer(player, true);
		changedRemote.FireClient(player);
		return;
	}

	const [prompted, err] = pcall(() => MarketplaceService.PromptGamePassPurchase(player, PRIVATE_SERVER_GAMEPASS_ID));
	if (!prompted) {
		warn(`[PrivateServers] Koop-prompt mislukt: ${err}`);
		changedRemote.FireClient(player);
	}
});


MarketplaceService.PromptGamePassPurchaseFinished.Connect((player, gamePassId, wasPurchased) => {
	if (gamePassId !== PRIVATE_SERVER_GAMEPASS_ID) return;
	if (wasPurchased) ensureServer(player, true);
	changedRemote.FireClient(player);
});

const announced = new Set<string>();
function publish(entry: store.OnlineEntry) {
	const ok = store.publishOnline(entry);
	if (ok && !announced.has(entry.id)) {
		announced.add(entry.id);
		print(`[PrivateServers] online gemeld: ${entry.name} (${entry.players} speler(s))`);
	}
}

//  Heartbeat: place this server in the "Online servers" list

function startHeartbeat() {
	const id = game.PrivateServerId;
	if (id === "" || game.PrivateServerOwnerId !== 0) return; 

	game.BindToClose(() => store.removeOnline(id));

	const startedAt = os.time();

	task.spawn(() => {
		let record = store.getServer(id);
		let lastRefresh = os.clock();
		while (true) {
			if (record === undefined) record = store.getServer(id);

			const count = Players.GetPlayers().size();
			if (count > 0) {
				publish({
					id,
					name: record?.name ?? "Private Server",
					ownerUserId: record?.ownerUserId ?? 0,
					ownerName: record?.ownerName ?? "unknown",
					players: count,
					maxPlayers: Players.MaxPlayers,
					startedAt,
					updatedAt: os.time(),
				});
			} else {
				store.removeOnline(id);
			}

			// Record every 10 min refresh: the 45-day TTL never expires as long as the server is in use
			if (record !== undefined && os.clock() - lastRefresh > 600) {
				store.saveServer(record);
				lastRefresh = os.clock();
			}
			task.wait(15);
		}
	});
}

function startStudioSimulation() {
	if (!RunService.IsStudio() || !STUDIO_SIMULATE_ONLINE) return;
	warn("[PrivateServers] Studio-simulatie aan: servers van spelers in deze sessie tellen als online.");

	const startedAt = os.time();
	task.spawn(() => {
		while (true) {
			const players = Players.GetPlayers();
			for (const player of players) {
				for (const id of store.getOwnedIds(player.UserId) ?? []) {
					const record = store.getServer(id);
					if (record === undefined) continue;
					publish({
						id,
						name: record.name,
						ownerUserId: record.ownerUserId,
						ownerName: record.ownerName,
						players: players.size(),
						maxPlayers: Players.MaxPlayers,
						startedAt,
						updatedAt: os.time(),
					});
				}
			}
			task.wait(15);
		}
	});
}

export function startPrivateServerService() {
	startHeartbeat();
	startStudioSimulation();

	const touch = (player: Player) =>
		task.spawn(() => {
			store.touchPlayer(player.UserId);
			if (PRIVATE_SERVER_GAMEPASS_ID !== 0) ensureServer(player, false);
		});
	Players.PlayerAdded.Connect(touch);
	for (const player of Players.GetPlayers()) touch(player);
}