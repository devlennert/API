import React from "@rbxts/react";
import { createPortal, createRoot } from "@rbxts/react-roblox";
import { notice } from "./remotes";
import { App } from "./ui/app";

const Players = game.GetService("Players");
const playerGui = Players.LocalPlayer.WaitForChild("PlayerGui");

const root = createRoot(new Instance("Folder"));
root.render(createPortal(React.createElement(App), playerGui));

print("[Servers] client UI loaded");

//  server notifications 
const StarterGui = game.GetService("StarterGui");
task.spawn(() => {
	const remote = notice();
	if (remote === undefined) return;
	remote.OnClientEvent.Connect((text) => {
		for (let attempt = 0; attempt < 10; attempt++) {
			const [ok] = pcall(() =>
				StarterGui.SetCore("SendNotification", { Title: "Private Servers", Text: tostring(text), Duration: 6 }),
			);
			if (ok) return;
			task.wait(0.5); 
		}
	});
});