// Alleen op de server (ServerScriptService): wordt nooit naar clients gerepliceerd.
// Expliciete types (": string") zodat TypeScript niet klaagt als je een waarde invult.

/** Volledige URL van je website API, bv. "https://jouwdomein.com/api/servers/sync". Leeg = sync staat uit. */
export const WEBSITE_API_URL: string = "https://private-servers-website.vercel.app/api/servers/sync";

/** Geheime sleutel die de website controleert (header "x-api-key"). Gebruik een lange willekeurige string. */
export const WEBSITE_API_KEY: string = "LENNERTDEVAPPLICATIONEH993024";

/** Hoe vaak de leader-server de lijst naar de website stuurt. */
export const SYNC_INTERVAL_SECONDS: number = 15;

/** Ook vanuit Studio naar de website sturen (handig om te testen, zet op false voor productie). */
export const SYNC_IN_STUDIO: boolean = true;

/**
 * Alleen Studio: servers van spelers in deze Studio-sessie tellen als "online".
 * Zo kun je de hele keten (HashMap -> website) testen zonder echt in een private server te zitten.
 * Heeft geen effect in de echte game.
 */
export const STUDIO_SIMULATE_ONLINE: boolean = true;

/** Alleen Studio: zoveel nep-servers automatisch online zetten bij het starten (0 = uit). Of typ /fakeservers 500 in de chat. */
export const STUDIO_FAKE_SERVERS: number = 0;

/**
 * Who may use /giveserver:
 *  - Studio: always.
 *  - The game creator (user-owned games).
 *  - Any UserId in ADMIN_USER_IDS.
 *  - Group-owned games: members with at least ADMIN_GROUP_MIN_RANK (0 = off).
 */
export const ADMIN_USER_IDS: number[] = [];
export const ADMIN_GROUP_MIN_RANK: number = 0;