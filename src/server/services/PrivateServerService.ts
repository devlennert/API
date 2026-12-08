import { OnStart, Service } from "@flamework/core";
import { startPrivateServerService } from "../service";

@Service()
export class PrivateServerService implements OnStart {
	onStart() {
		startPrivateServerService();
	}
}