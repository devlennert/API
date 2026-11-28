import { startAdminCommands } from "./commands";
import { startPrivateServerService } from "./service";
import { startWebSync } from "./webSync";

startPrivateServerService();
startWebSync();
startAdminCommands();