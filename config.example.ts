// Template: Copy to src/server/config.ts and fill in your own values.

// Full URL of the website sync endpoint, e.g. "https://example.com/api/servers/sync". Empty disables the sync.
export const WEBSITE_API_URL: string = "";

// Shared secret checked by the website (header "x-api-key"). Must match API_KEY on the website. 
export const WEBSITE_API_KEY: string = "";

// Seconds between pushes to the website. 
export const SYNC_INTERVAL_SECONDS: number = 15;

// Allow the sync to run in Studio. Disable for production.
export const SYNC_IN_STUDIO: boolean = true;

// Studio only: servers of players in this session count as online.
export const STUDIO_SIMULATE_ONLINE: boolean = true;

// Studio only: number of fake servers to publish on startup (0 = off).
export const STUDIO_FAKE_SERVERS: number = 0;

// Who may use /giveserver (besides Studio and the game creator).
export const ADMIN_USER_IDS: number[] = [];
export const ADMIN_GROUP_MIN_RANK: number = 0;