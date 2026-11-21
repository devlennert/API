import { REMOTES_FOLDER, Remotes } from "shared/module";

const ReplicatedStorage = game.GetService("ReplicatedStorage");

/** Zoekt een remote op (yield max 15s). Geeft undefined terug als de server niet draait. */
function find<T extends Instance>(name: string): T | undefined {
	const folder = ReplicatedStorage.WaitForChild(REMOTES_FOLDER, 15) as Folder | undefined;
	if (folder === undefined) {
		warn(`[Servers] ${REMOTES_FOLDER} niet gevonden in ReplicatedStorage: draait de server script (main.server.ts)?`);
		return undefined;
	}
	return folder.WaitForChild(name, 15) as T | undefined;
}

// Let op: deze functies yielden, roep ze aan binnen task.spawn
export const getOnlineServers = () => find<RemoteFunction>(Remotes.GetOnlineServers);
export const getMyServers = () => find<RemoteFunction>(Remotes.GetMyServers);
export const joinServer = () => find<RemoteFunction>(Remotes.JoinServer);
export const purchaseServer = () => find<RemoteEvent>(Remotes.PurchaseServer);
export const serversChanged = () => find<RemoteEvent>(Remotes.ServersChanged);