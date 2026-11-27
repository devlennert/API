// Gedeeld tussen client en server. Zet hier NOOIT geheimen in (zoals de access code van een server).

export const REMOTES_FOLDER = "PrivateServerRemotes";

export const Remotes = {
	GetOnlineServers: "GetOnlineServers",
	GetMyServers: "GetMyServers",
	JoinServer: "JoinServer",
	PurchaseServer: "PurchaseServer",
	ServersChanged: "ServersChanged",
} as const;

export const PRIVATE_SERVER_GAMEPASS_ID = 2095941148; // TODO: vul je eigen Game Pass ID in
export const PRIVATE_SERVER_PRICE = 1;

export const MAX_OWNED_SERVERS = 1;

export interface OnlineServerInfo {
	id: string;
	name: string;
	ownerName: string;
	players: number;
	maxPlayers: number;
}

export interface OwnedServerInfo {
	id: string;
	name: string;
	createdAt: number;
	/** Aantal spelers dat er nu in zit (0 = offline) */
	players: number;
}

export interface JoinResult {
	ok: boolean;
	message?: string;
}