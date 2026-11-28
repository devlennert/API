//   /giveserver <username>   give a player a free private server 

import { ADMIN_GROUP_MIN_RANK, ADMIN_USER_IDS } from "./config";
import { grantServer, notify } from "./service";

const Players = game.GetService("Players");
const RunService = game.GetService("RunService");

function isAdmin(player: Player): boolean {
	if (RunService.IsStudio()) return true;
	if (ADMIN_USER_IDS.includes(player.UserId)) return true;
	if (game.CreatorType === Enum.CreatorType.User) return player.UserId === game.CreatorId;
	if (ADMIN_GROUP_MIN_RANK > 0) {
		const [ok, rank] = pcall(() => player.GetRankInGroup(game.CreatorId));
		return ok && (rank as number) >= ADMIN_GROUP_MIN_RANK;
	}
	return false;
}

// target among current players first
function resolveTarget(name: string): [number, string] | undefined {
	const lower = name.lower();
	for (const player of Players.GetPlayers()) {
		if (player.Name.lower() === lower || player.DisplayName.lower() === lower) return [player.UserId, player.Name];
	}
	const [ok, id] = pcall(() => Players.GetUserIdFromNameAsync(name));
	if (!ok) return undefined;
	const userId = id as number;
	const [nameOk, realName] = pcall(() => Players.GetNameFromUserIdAsync(userId as never));
	return [userId, nameOk ? (realName as string) : name];
}

function handle(admin: Player, message: string) {
	const parts = message.split(" ");
	if (parts[0].lower() !== "/giveserver") return;
	if (!isAdmin(admin)) return; 

	const name = parts[1];
	if (name === undefined || name === "") {
		notify(admin, "Usage: /giveserver <username>");
		return;
	}

	task.spawn(() => {
		const target = resolveTarget(name);
		if (target === undefined) {
			notify(admin, `Player "${name}" was not found`);
			return;
		}
		const [userId, targetName] = target;

		const result = grantServer(userId, targetName);
		if (result === "created") {
			notify(admin, `${targetName} received a private server`);
			const online = Players.GetPlayerByUserId(userId);
			if (online !== undefined) notify(online, "You received a private server! Open Servers > My Servers.");
			print(`[Admin] ${admin.Name} (${admin.UserId}) gave ${targetName} (${userId}) a private server`);
		} else if (result === "already-owns") {
			notify(admin, `${targetName} already owns a private server`);
		} else {
			notify(admin, "Could not create the server, check the Output (Server) for details");
		}
	});
}

export function startAdminCommands() {
	const listen = (player: Player) => player.Chatted.Connect((message) => handle(player, message));
	for (const player of Players.GetPlayers()) listen(player);
	Players.PlayerAdded.Connect(listen);
}