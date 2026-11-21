import React, { useEffect, useState } from "@rbxts/react";
import { purchaseServer, serversChanged } from "../remotes";
import { BuyScreen, MenuScreen, MyServersScreen, OnlineScreen, Screen, WaitScreen } from "./screens";
import { theme } from "./theme";

const Workspace = game.GetService("Workspace");

const PANEL_WIDTH = 300;
const PANEL_HEIGHT = 520;

function useViewportHeight() {
	const [height, setHeight] = useState(Workspace.CurrentCamera?.ViewportSize.Y ?? 720);
	useEffect(() => {
		const camera = Workspace.CurrentCamera;
		if (camera === undefined) return undefined;
		const conn = camera.GetPropertyChangedSignal("ViewportSize").Connect(() => setHeight(camera.ViewportSize.Y));
		return () => conn.Disconnect();
	}, []);
	return height;
}

export function App() {
	const [open, setOpen] = useState(false);
	const [screen, setScreen] = useState<Screen>("menu");
	const [refreshKey, setRefreshKey] = useState(0);
	const viewportHeight = useViewportHeight();

	// Server meldt dat er iets veranderd is (aankoop gelukt, of aankoop geweigerd)
	useEffect(() => {
		let alive = true;
		const conns: RBXScriptConnection[] = [];

		task.spawn(() => {
			const remote = serversChanged();
			if (remote === undefined || !alive) return;
			conns.push(
				remote.OnClientEvent.Connect(() => {
					setRefreshKey((k) => k + 1);
					setScreen((s) => (s === "wait" ? "my" : s));
				}),
			);
		});

		return () => {
			alive = false;
			for (const conn of conns) conn.Disconnect();
		};
	}, []);

	// Vangnet: nooit eindeloos op "Please wait..." blijven staan
	useEffect(() => {
		if (screen !== "wait") return undefined;
		const thread = task.delay(90, () => {
			setRefreshKey((k) => k + 1);
			setScreen("my");
		});
		return () => task.cancel(thread);
	}, [screen]);

	const toggle = () => {
		setScreen("menu");
		setOpen((o) => !o);
	};

	const buy = () => {
		setScreen("wait");
		task.spawn(() => {
			const remote = purchaseServer();
			if (remote === undefined) setScreen("my");
			else remote.FireServer();
		});
	};

	return (
		<screengui ResetOnSpawn={false} ZIndexBehavior={Enum.ZIndexBehavior.Sibling} DisplayOrder={10}>
			{/* Losse knop rechts op het scherm (niet in de telefoon) */}
			<textbutton
				AnchorPoint={new Vector2(1, 0.5)}
				Position={new UDim2(1, -12, 0.5, 0)}
				Size={UDim2.fromOffset(76, 76)}
				BackgroundColor3={theme.gradientBottom}
				Text=""
				AutoButtonColor={true}
				Event={{ Activated: toggle }}
			>
				<uicorner CornerRadius={new UDim(0, 16)} />
				<uistroke Color={theme.text} Thickness={2} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
				<textlabel
					Position={new UDim2(0, 0, 0, 6)}
					Size={new UDim2(1, 0, 0, 40)}
					BackgroundTransparency={1}
					Text="👥"
					TextSize={32}
					TextColor3={theme.text}
					Font={theme.font}
				/>
				<textlabel
					Position={new UDim2(0, 0, 1, -28)}
					Size={new UDim2(1, 0, 0, 22)}
					BackgroundTransparency={1}
					Text="Servers"
					TextSize={18}
					TextColor3={theme.text}
					Font={theme.font}
				/>
			</textbutton>

			{open && (
				<frame
					AnchorPoint={new Vector2(1, 0.5)}
					Position={new UDim2(1, -100, 0.5, 0)}
					Size={UDim2.fromOffset(PANEL_WIDTH, PANEL_HEIGHT)}
					BackgroundColor3={theme.frame}
				>
					<uiscale Scale={math.min(1, (viewportHeight * 0.88) / PANEL_HEIGHT)} />
					<uicorner CornerRadius={new UDim(0, 24)} />
					<uipadding
						PaddingLeft={new UDim(0, 6)}
						PaddingRight={new UDim(0, 6)}
						PaddingTop={new UDim(0, 6)}
						PaddingBottom={new UDim(0, 6)}
					/>

					<frame Size={UDim2.fromScale(1, 1)} BackgroundColor3={theme.gradientTop} ClipsDescendants={true}>
						<uicorner CornerRadius={new UDim(0, 18)} />
						<uigradient
							Color={new ColorSequence(theme.gradientTop, theme.gradientBottom)}
							Rotation={90}
						/>

						<frame Size={new UDim2(1, 0, 1, -46)} BackgroundTransparency={1}>
							{screen === "menu" && <MenuScreen go={setScreen} />}
							{screen === "online" && <OnlineScreen go={setScreen} />}
							{screen === "my" && <MyServersScreen go={setScreen} refreshKey={refreshKey} />}
							{screen === "buy" && <BuyScreen go={setScreen} onBuy={buy} />}
							{screen === "wait" && <WaitScreen />}
						</frame>

						{/* Onderbalk met het ronde "home" knopje: sluit het paneel */}
						<frame
							AnchorPoint={new Vector2(0, 1)}
							Position={UDim2.fromScale(0, 1)}
							Size={new UDim2(1, 0, 0, 46)}
							BackgroundColor3={theme.footer}
						>
							<textbutton
								AnchorPoint={new Vector2(0.5, 0.5)}
								Position={UDim2.fromScale(0.5, 0.5)}
								Size={UDim2.fromOffset(26, 26)}
								BackgroundTransparency={1}
								Text=""
								Event={{ Activated: () => setOpen(false) }}
							>
								<uicorner CornerRadius={new UDim(1, 0)} />
								<uistroke Color={theme.text} Thickness={2} />
							</textbutton>
						</frame>
					</frame>
				</frame>
			)}
		</screengui>
	);
}