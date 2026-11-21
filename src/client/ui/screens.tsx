import React, { useEffect, useState } from "@rbxts/react";
import {
	JoinResult,
	MAX_OWNED_SERVERS,
	OnlineServerInfo,
	OwnedServerInfo,
	PRIVATE_SERVER_PRICE,
} from "shared/module";
import { getMyServers, getOnlineServers, joinServer } from "../remotes";
import { Note, PhoneButton, ScrollList, ServerRow, Title } from "./components";
import { theme } from "./theme";

export type Screen = "menu" | "online" | "my" | "buy" | "wait";

interface NavProps {
	go: (screen: Screen) => void;
}

// ---------- hooks ----------

function useRemoteList<T>(getRemote: () => RemoteFunction | undefined, pollSeconds?: number, refreshKey = 0) {
	const [items, setItems] = useState<T[] | undefined>(undefined);

	useEffect(() => {
		let alive = true;
		const load = () => {
			task.spawn(() => {
				const [ok, result] = pcall(() => getRemote()?.InvokeServer() as T[] | undefined);
				if (alive && ok && result !== undefined) setItems(result as T[]);
			});
		};
		load();
		if (pollSeconds !== undefined) {
			task.spawn(() => {
				while (alive) {
					task.wait(pollSeconds);
					if (alive) load();
				}
			});
		}
		return () => {
			alive = false;
		};
	}, [refreshKey]);

	return items;
}

function useJoin() {
	const [status, setStatus] = useState("");
	const join = (id: string) => {
		setStatus("Joining...");
		task.spawn(() => {
			const [ok, result] = pcall(() => joinServer()?.InvokeServer(id) as JoinResult | undefined);
			const res = ok ? (result as JoinResult | undefined) : undefined;
			if (res === undefined) {
				setStatus("Server not available");
				return;
			}
			setStatus(res.ok ? "Teleporting..." : (res.message ?? "Could not join"));
		});
	};
	return [status, join] as const;
}

const pad = (
	<uipadding PaddingLeft={new UDim(0, 14)} PaddingRight={new UDim(0, 14)} PaddingTop={new UDim(0, 12)} />
);

// ---------- Menu ----------

export function MenuScreen({ go }: NavProps) {
	return (
		<frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
			<uipadding PaddingLeft={new UDim(0, 16)} PaddingRight={new UDim(0, 16)} PaddingTop={new UDim(0, 14)} />
			<uilistlayout Padding={new UDim(0, 10)} SortOrder={Enum.SortOrder.LayoutOrder} />
			<Title text="Private Servers" />
			<PhoneButton text="Online Servers" layoutOrder={1} onClick={() => go("online")} />
			<PhoneButton text="My Servers" layoutOrder={2} onClick={() => go("my")} />
		</frame>
	);
}

// ---------- Online Servers ----------

export function OnlineScreen({ go }: NavProps) {
	const servers = useRemoteList<OnlineServerInfo>(getOnlineServers, 6);
	const [filter, setFilter] = useState("");
	const [status, join] = useJoin();

	const q = filter.lower();
	const shown = (servers ?? []).filter(
		(s) => s.name.lower().find(q, 1, true)[0] !== undefined || s.ownerName.lower().find(q, 1, true)[0] !== undefined,
	);

	return (
		<frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
			{pad}
			<PhoneButton text="Back" size={new UDim2(0, 92, 0, 32)} textSize={20} onClick={() => go("menu")} />

			<frame Position={new UDim2(0, 0, 0, 42)} Size={new UDim2(1, 0, 0, 34)} BackgroundColor3={theme.button}>
				<uicorner CornerRadius={new UDim(0, 8)} />
				<uistroke Color={theme.text} Thickness={2} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
				<textbox
					Position={new UDim2(0, 10, 0, 0)}
					Size={new UDim2(1, -60, 1, 0)}
					BackgroundTransparency={1}
					Text={filter}
					PlaceholderText="Filter"
					PlaceholderColor3={theme.muted}
					TextColor3={theme.text}
					TextSize={20}
					Font={theme.font}
					ClearTextOnFocus={false}
					TextXAlignment={Enum.TextXAlignment.Left}
					Change={{ Text: (rbx) => setFilter(rbx.Text) }}
				/>
				<textlabel
					AnchorPoint={new Vector2(1, 0.5)}
					Position={new UDim2(1, -6, 0.5, 0)}
					Size={new UDim2(0, 36, 0, 22)}
					BackgroundColor3={theme.badge}
					Text={tostring(shown.size())}
					TextColor3={theme.text}
					TextSize={16}
					Font={theme.font}
				>
					<uicorner CornerRadius={new UDim(1, 0)} />
				</textlabel>
			</frame>

			<ScrollList position={new UDim2(0, 0, 0, 84)} size={new UDim2(1, 0, 1, -122)}>
				{servers === undefined && <Note text="Loading..." layoutOrder={0} />}
				{servers !== undefined && shown.size() === 0 && (
					<Note text="No online private servers right now." layoutOrder={0} />
				)}
				{shown.map((s, i) => (
					<ServerRow
						key={s.id}
						order={i}
						name={s.name}
						subtitle={`@${s.ownerName}`}
						right={`👥 ${s.players}`}
						onClick={() => join(s.id)}
					/>
				))}
			</ScrollList>

			<Note text={status} position={new UDim2(0, 0, 1, -34)} size={new UDim2(1, 0, 0, 24)} />
		</frame>
	);
}

// ---------- My Servers ----------

export function MyServersScreen({ go, refreshKey }: NavProps & { refreshKey: number }) {
	const owned = useRemoteList<OwnedServerInfo>(getMyServers, undefined, refreshKey);
	const [status, join] = useJoin();
	const atLimit = (owned?.size() ?? 0) >= MAX_OWNED_SERVERS;

	return (
		<frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
			{pad}
			<PhoneButton text="Back" size={new UDim2(0, 92, 0, 32)} textSize={20} onClick={() => go("menu")} />
			<PhoneButton
				text={atLimit ? `Limit reached (${MAX_OWNED_SERVERS})` : "Create a server"}
				position={new UDim2(0, 0, 0, 42)}
				size={new UDim2(1, 0, 0, 38)}
				onClick={() => {
					if (!atLimit && owned !== undefined) go("buy");
				}}
			/>

			<ScrollList position={new UDim2(0, 0, 0, 90)} size={new UDim2(1, 0, 1, -128)}>
				{owned === undefined && <Note text="Loading..." layoutOrder={0} />}
				{owned !== undefined && owned.size() === 0 && (
					<Note text="You don't own any servers yet." layoutOrder={0} />
				)}
				{(owned ?? []).map((s, i) => (
					<ServerRow
						key={s.id}
						order={i}
						name={s.name}
						subtitle={s.players > 0 ? `${s.players} online` : "Offline"}
						right="Join"
						onClick={() => join(s.id)}
					/>
				))}
			</ScrollList>

			<Note text={status} position={new UDim2(0, 0, 1, -34)} size={new UDim2(1, 0, 0, 24)} />
		</frame>
	);
}

// ---------- Kopen ----------

export function BuyScreen({ go, onBuy }: NavProps & { onBuy: () => void }) {
	return (
		<frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
			{pad}
			<PhoneButton text="Back" size={new UDim2(0, 92, 0, 32)} textSize={20} onClick={() => go("my")} />
			<Note
				text="Play with your friends, roleplay or just chill on private servers. Private servers offer you many customization options, unique commands, and much more."
				position={new UDim2(0, 0, 0, 56)}
				size={new UDim2(1, 0, 0, 140)}
				color={theme.text}
				textSize={21}
			/>
			<PhoneButton
				text={`Buy for ${PRIVATE_SERVER_PRICE} Robux`}
				position={new UDim2(0, 0, 0, 210)}
				size={new UDim2(1, 0, 0, 40)}
				onClick={onBuy}
			/>
			<Note
				text="(one-time purchase)"
				position={new UDim2(0, 0, 0, 256)}
				size={new UDim2(1, 0, 0, 24)}
				color={theme.text}
			/>
		</frame>
	);
}

// ---------- Wachten op Roblox / server ----------

export function WaitScreen() {
	return (
		<frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
			<Note text="Please wait..." size={UDim2.fromScale(1, 1)} textSize={26} />
		</frame>
	);
}