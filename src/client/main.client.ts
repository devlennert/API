import { Flamework } from "@flamework/core";
import React from "@rbxts/react";
import { createPortal, createRoot } from "@rbxts/react-roblox";
import { App } from "./ui/app";

const Players = game.GetService("Players");
const playerGui = Players.LocalPlayer.WaitForChild("PlayerGui");

const root = createRoot(new Instance("Folder"));
root.render(createPortal(React.createElement(App), playerGui));

print("[Servers] client UI loaded");

Flamework.addPaths("src/client/controllers");
Flamework.ignite();