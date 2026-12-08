import { OnStart, Service } from "@flamework/core";
import { startWebSync } from "../webSync";

@Service()
export class WebSyncService implements OnStart {
	onStart() {
		startWebSync();
	}
}