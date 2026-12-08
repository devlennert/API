import { OnStart, Service } from "@flamework/core";
import { startAdminCommands } from "../commands";

@Service()
export class AdminCommandsService implements OnStart {
	onStart() {
		startAdminCommands();
	}
}