import React from "@rbxts/react";
import { theme } from "./theme";

export function Title(props: { text: string }) {
	return (
		<textlabel
			Size={new UDim2(1, 0, 0, 36)}
			BackgroundTransparency={1}
			Text={props.text}
			TextColor3={theme.text}
			TextSize={26}
			Font={theme.font}
		/>
	);
}

interface PhoneButtonProps {
	text: string;
	onClick: () => void;
	size?: UDim2;
	position?: UDim2;
	layoutOrder?: number;
	textSize?: number;
}

/** Donkerpaarse knop met witte rand, zoals in de originele UI. */
export function PhoneButton(props: PhoneButtonProps) {
	return (
		<textbutton
			Size={props.size ?? new UDim2(1, 0, 0, 44)}
			Position={props.position}
			LayoutOrder={props.layoutOrder}
			BackgroundColor3={theme.button}
			Text={props.text}
			TextColor3={theme.text}
			TextSize={props.textSize ?? 22}
			Font={theme.font}
			AutoButtonColor={true}
			Event={{ Activated: () => props.onClick() }}
		>
			<uicorner CornerRadius={new UDim(0, 8)} />
			<uistroke Color={theme.text} Thickness={2} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
		</textbutton>
	);
}

interface NoteProps {
	text: string;
	position?: UDim2;
	size?: UDim2;
	layoutOrder?: number;
	color?: Color3;
	textSize?: number;
}

export function Note(props: NoteProps) {
	return (
		<textlabel
			Position={props.position}
			Size={props.size ?? new UDim2(1, 0, 0, 40)}
			LayoutOrder={props.layoutOrder}
			BackgroundTransparency={1}
			Text={props.text}
			TextColor3={props.color ?? theme.muted}
			TextSize={props.textSize ?? 18}
			TextWrapped={true}
			Font={theme.font}
		/>
	);
}

export function ScrollList(props: { position: UDim2; size: UDim2; children?: React.ReactNode }) {
	return (
		<scrollingframe
			Position={props.position}
			Size={props.size}
			BackgroundTransparency={1}
			BorderSizePixel={0}
			ScrollBarThickness={4}
			ScrollBarImageColor3={theme.muted}
			CanvasSize={new UDim2()}
			AutomaticCanvasSize={Enum.AutomaticSize.Y}
			ScrollingDirection={Enum.ScrollingDirection.Y}
		>
			<uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
			{props.children}
		</scrollingframe>
	);
}

interface ServerRowProps {
	name: string;
	subtitle: string;
	right: string;
	order: number;
	onClick: () => void;
}

export function ServerRow(props: ServerRowProps) {
	return (
		<textbutton
			Size={new UDim2(1, -8, 0, 52)}
			LayoutOrder={props.order}
			BackgroundColor3={theme.row}
			Text=""
			AutoButtonColor={true}
			Event={{ Activated: () => props.onClick() }}
		>
			<uicorner CornerRadius={new UDim(0, 8)} />
			<uistroke Color={theme.muted} Thickness={1.5} Transparency={0.4} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
			<textlabel
				Position={new UDim2(0, 10, 0, 5)}
				Size={new UDim2(1, -80, 0, 24)}
				BackgroundTransparency={1}
				Text={props.name}
				TextColor3={theme.text}
				TextSize={19}
				Font={theme.font}
				TextXAlignment={Enum.TextXAlignment.Left}
				TextTruncate={Enum.TextTruncate.AtEnd}
			/>
			<textlabel
				Position={new UDim2(0, 10, 0, 29)}
				Size={new UDim2(1, -80, 0, 18)}
				BackgroundTransparency={1}
				Text={props.subtitle}
				TextColor3={theme.muted}
				TextSize={15}
				Font={theme.font}
				TextXAlignment={Enum.TextXAlignment.Left}
				TextTruncate={Enum.TextTruncate.AtEnd}
			/>
			<textlabel
				Position={new UDim2(1, -68, 0, 0)}
				Size={new UDim2(0, 60, 1, 0)}
				BackgroundTransparency={1}
				Text={props.right}
				TextColor3={theme.text}
				TextSize={18}
				Font={theme.font}
				TextXAlignment={Enum.TextXAlignment.Right}
			/>
		</textbutton>
	);
}