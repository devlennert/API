// Alle opslag gebeurt in MemoryStore HashMaps.
//
//  "PrivateServers"  serverId (= PrivateServerId)  -> ServerRecord   (45 dagen TTL, wordt ververst)
//  "PlayerServers"   "player:<userId>"             -> string[]       (serverIds van de eigenaar)
//  "OnlineServers"   "bucket:0".."bucket:15"      -> { [serverId]: OnlineEntry }   (16 vaste keys, heartbeat elke 15 sec)
//  "Coordination"    "web-sync-leader"             -> LeaderLease    (30 sec TTL, bepaalt welke server naar de website pusht)

const MemoryStoreService = game.GetService("MemoryStoreService");

const MAX_TTL = 3888000; // 45 dagen = maximum van MemoryStore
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
// Waarom "buckets" en geen 1 key per server + ListItemsAsync?
// Een HashMap verdeelt zijn keys zelf over partities en ListItemsAsync geeft die pagina voor pagina terug
// (ook lege pagina's). Dat gaf een lijst die soms wel en soms niet compleet was. Met 4 vaste keys lezen we
// altijd precies dezelfde plekken met GetAsync: voorspelbaar, en maar 16 requests per keer.

const BUCKET_COUNT = 16;
const BUCKET_TTL = 120;
type Bucket = Record<string, OnlineEntry>;

function bucketKey(serverId: string): string {
	let hash = 0;
	for (let i = 1; i <= serverId.size(); i++) {
		hash = (hash * 31 + serverId.byte(i)[0]) % 1000003;
	}
	return `bucket:${hash % BUCKET_COUNT}`;
}

export function publishOnline(entry: OnlineEntry): boolean {
	return attempt(() =>
		onlineMap.UpdateAsync(
			bucketKey(entry.id),
			(old: Bucket | undefined) => {
				const bucket: Bucket = old ?? {};
				const now = os.time();
				// Servers die niet meer melden (gecrasht) opruimen
				for (const [id, other] of pairs(bucket)) {
					if (now - other.updatedAt > ONLINE_MAX_AGE * 2) delete bucket[id];
				}
				bucket[entry.id] = entry;
				return bucket;
			},
			BUCKET_TTL,
		),
	).ok;
}

/**
 * Zet veel entries tegelijk online: 1 UpdateAsync per bucket in plaats van 1 per server.
 * Wordt gebruikt door de load-test (/fakeservers). Geeft het aantal buckets terug dat is mislukt.
 */
export function publishOnlineBatch(entries: OnlineEntry[]): number {
	const groups = new Map<string, OnlineEntry[]>();
	for (const entry of entries) {
		const key = bucketKey(entry.id);
		let group = groups.get(key);
		if (group === undefined) {
			group = [];
			groups.set(key, group);
		}
		group.push(entry);
	}

	let failed = 0;
	for (const [key, group] of groups) {
		const ok = attempt(() =>
			onlineMap.UpdateAsync(
				key,
				(old: Bucket | undefined) => {
					const bucket: Bucket = old ?? {};
					const now = os.time();
					for (const [id, other] of pairs(bucket)) {
						if (now - other.updatedAt > ONLINE_MAX_AGE * 2) delete bucket[id];
					}
					for (const entry of group) bucket[entry.id] = entry;
					return bucket;
				},
				BUCKET_TTL,
			),
		).ok;
		if (!ok) failed++;
	}
	return failed;
}

export function removeOnline(id: string) {
	attempt(() =>
		onlineMap.UpdateAsync(
			bucketKey(id),
			(old: Bucket | undefined) => {
				if (old === undefined) return undefined;
				delete old[id];
				return old;
			},
			BUCKET_TTL,
		),
	);
}

/** undefined = MemoryStore fout (dan niets pushen, zodat we de lijst niet per ongeluk legen) */
export function listOnline(): OnlineEntry[] | undefined {
	const out: OnlineEntry[] = [];
	let failed = false;
	const now = os.time();
	for (let b = 0; b < BUCKET_COUNT; b++) {
		const r = attempt(() => onlineMap.GetAsync(`bucket:${b}`) as Bucket | undefined);
		if (!r.ok) {
			failed = true;
			continue;
		}
		if (r.value === undefined) continue;
		for (const [_id, entry] of pairs(r.value)) {
			if (entry.players > 0 && now - entry.updatedAt < ONLINE_MAX_AGE) out.push(entry);
		}
	}
	return failed ? undefined : out;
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
	// Goedkope controle eerst: is een ander al leader? Dan schrijven we niets.
	// (Anders zouden honderden servers tegelijk dezelfde key proberen te bewerken.)
	const current = attempt(() => coordMap.GetAsync(LEADER_KEY) as LeaderLease | undefined);
	if (current.ok && current.value !== undefined && current.value.jobId !== jobId && current.value.until > os.time()) {
		return false;
	}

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