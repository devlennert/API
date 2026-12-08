import { Networking } from "@flamework/networking";
import { JoinResult, OnlineServerInfo, OwnedServerInfo } from "./module";

interface ClientToServerEvents {
	purchaseServer(): void;
}

interface ServerToClientEvents {
	serversChanged(): void;
	notice(text: string): void;
}

interface ClientToServerFunctions {
	getOnlineServers(): OnlineServerInfo[];
	getMyServers(): OwnedServerInfo[] | undefined;
	joinServer(serverId: string): JoinResult;
}

interface ServerToClientFunctions {}

export const GlobalEvents = Networking.createEvent<ClientToServerEvents, ServerToClientEvents>();
export const GlobalFunctions = Networking.createFunction<ClientToServerFunctions, ServerToClientFunctions>();