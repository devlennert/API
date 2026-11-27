import { REMOTES_FOLDER, Remotes } from "shared/module";

const ReplicatedStorage = game.GetService("ReplicatedStorage");

/** search remote (yield max 15s). Returns undefined if the server is not running. */
function find<T extends Instance>(name: string): T | undefined {
	const folder = ReplicatedStorage.WaitForChild(REMOTES_FOLDER, 15) as Folder | undefined;
	if (folder === undefined) {
		warn(`[Servers] ${REMOTES_FOLDER} not found in ReplicatedStorage`);
		return undefined;
	}
	return folder.WaitForChild(name, 15) as T | undefined;
}

export const getOnlineServers = () => find<RemoteFunction>(Remotes.GetOnlineServers);
export const getMyServers = () => find<RemoteFunction>(Remotes.GetMyServers);
export const joinServer = () => find<RemoteFunction>(Remotes.JoinServer);
export const purchaseServer = () => find<RemoteEvent>(Remotes.PurchaseServer);
export const serversChanged = () => find<RemoteEvent>(Remotes.ServersChanged);