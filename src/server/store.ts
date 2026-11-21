// Alle opslag gebeurt in MemoryStore HashMaps.
//
//  "PrivateServers"  serverId (= PrivateServerId)  -> ServerRecord   (45 dagen TTL, wordt ververst)
//  "PlayerServers"   "player:<userId>"             -> string[]       (serverIds van de eigenaar)
//  "OnlineServers"   serverId                      -> OnlineEntry    (45 sec TTL, heartbeat elke 15 sec)
//  "Coordination"    "web-sync-leader"             -> LeaderLease    (30 sec TTL, bepaalt welke server naar de website pusht)

const MemoryStoreService = game.GetService("MemoryStoreService");

const MAX_TTL = 3888000; // 45 dagen = maximum van MemoryStore
const ONLINE_TTL = 45;
const ONLINE_MAX_AGE = 60;

export interface ServerRecord {
	id: string;
	accessCode: string; // geheim: nooit naar de client sturen
	name: string;
	ownerUserId: number;
	ownerName: string;
	createdAt: number;
}

export interface OnlineEntry {
	id: string;
	name: string;
	ownerUserId: number;
	ownerName: string;
	players: number;
	maxPlayers: number;
	startedAt: number; // os.time() waarop de server opstartte (voor "Server Startup" op de website)
	updatedAt: number;
}

// Native Roblox HashMaps (MemoryStoreService:GetHashMap)
const serversMap = MemoryStoreService.GetHashMap("PrivateServers");
const playersMap = MemoryStoreService.GetHashMap("PlayerServers");
const onlineMap = MemoryStoreService.GetHashMap("OnlineServers");
const coordMap = MemoryStoreService.GetHashMap("Coordination");

interface PageItem {
	key: string;
	value: unknown;
}

export type Result<T> = { ok: true; value: T } | { ok: false };

function attempt<T>(fn: () => T): Result<T> {
	const [ok, result] = pcall(fn);
	if (!ok) {
		warn(`[PrivateServers] MemoryStore fout: ${result}`);
		return { ok: false };
	}
	return { ok: true, value: result as T };
}

const playerKey = (userId: number) => `player:${userId}`;

// ---------- Server records ----------

export function getServer(id: string): ServerRecord | undefined {
	const r = attempt(() => serversMap.GetAsync(id) as ServerRecord | undefined);
	return r.ok ? r.value : undefined;
}

export function saveServer(record: ServerRecord): boolean {
	return attempt(() => serversMap.SetAsync(record.id, record, MAX_TTL)).ok;
}

// ---------- Eigenaren ----------

/** undefined = MemoryStore fout, [] = speler heeft nog geen servers */
export function getOwnedIds(userId: number): string[] | undefined {
	const r = attempt(() => playersMap.GetAsync(playerKey(userId)) as string[] | undefined);
	return r.ok ? (r.value ?? []) : undefined;
}

export function addOwned(userId: number, serverId: string): boolean {
	return attempt(() =>
		playersMap.UpdateAsync(
			playerKey(userId),
			(old: string[] | undefined) => {
				const list = old ?? [];
				if (!list.includes(serverId)) list.push(serverId);
				return list;
			},
			MAX_TTL,
		),
	).ok;
}

/** Ververst de TTL van alle servers van een speler (aanroepen als de speler joint). */
export function touchPlayer(userId: number) {
	const ids = getOwnedIds(userId);
	if (ids === undefined || ids.size() === 0) return;
	attempt(() => playersMap.SetAsync(playerKey(userId), ids, MAX_TTL));
	for (const id of ids) {
		const record = getServer(id);
		if (record !== undefined) saveServer(record);
	}
}

// ---------- Online servers ----------

export function publishOnline(entry: OnlineEntry) {
	attempt(() => onlineMap.SetAsync(entry.id, entry, ONLINE_TTL));
}

export function removeOnline(id: string) {
	attempt(() => onlineMap.RemoveAsync(id));
}

export function listOnline(): OnlineEntry[] | undefined {
	const r = attempt(() => {
		const out: OnlineEntry[] = [];
		const pages = onlineMap.ListItemsAsync(200);
		for (let page = 0; page < 5; page++) {
			for (const item of pages.GetCurrentPage() as PageItem[]) {
				const entry = item.value as OnlineEntry;
				if (entry.players > 0 && os.time() - entry.updatedAt < ONLINE_MAX_AGE) out.push(entry);
			}
			if (pages.IsFinished) break;
			pages.AdvanceToNextPageAsync();
		}
		return out;
	});
	return r.ok ? r.value : undefined;
}

// ---------- Website sync: leader lease ----------
// Alleen de server die de "lease" heeft stuurt de online lijst naar de website.
// Zo doen we maximaal 1 HTTP request per interval, ongeacht hoeveel servers er draaien.

interface LeaderLease {
	jobId: string;
	until: number;
}

const LEADER_KEY = "web-sync-leader";
const LEADER_LEASE_SECONDS = 30;

/** true = deze server is (of wordt nu) de leader en mag naar de website pushen */
export function tryAcquireLeader(jobId: string): boolean {
	const r = attempt(
		() =>
			coordMap.UpdateAsync(
				LEADER_KEY,
				(old: LeaderLease | undefined) => {
					const now = os.time();
					if (old === undefined || old.jobId === jobId || old.until <= now) {
						return { jobId, until: now + LEADER_LEASE_SECONDS } as LeaderLease;
					}
					return undefined; // iemand anders is leader: niets wijzigen
				},
				LEADER_LEASE_SECONDS,
			) as LeaderLease | undefined,
	);
	return r.ok && r.value !== undefined && r.value.jobId === jobId;
}

/** Lease vrijgeven bij afsluiten zodat een andere server meteen kan overnemen */
export function releaseLeader(jobId: string) {
	attempt(() =>
		coordMap.UpdateAsync(
			LEADER_KEY,
			(old: LeaderLease | undefined) => {
				if (old !== undefined && old.jobId === jobId) return { jobId, until: 0 } as LeaderLease;
				return undefined;
			},
			LEADER_LEASE_SECONDS,
		),
	);
}