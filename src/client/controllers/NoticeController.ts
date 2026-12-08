import { Controller, OnStart } from "@flamework/core";
import { Events } from "../remotes";

//  server notifications 
const StarterGui = game.GetService("StarterGui");

@Controller()
export class NoticeController implements OnStart {
	onStart() {
		Events.notice.connect((text) => {
			for (let attempt = 0; attempt < 10; attempt++) {
				const [ok] = pcall(() =>
					StarterGui.SetCore("SendNotification", { Title: "Private Servers", Text: tostring(text), Duration: 6 }),
				);
				if (ok) return;
				task.wait(0.5); 
			}
		});
	}
}