// Public, build-time config only. Never put secrets here — every VITE_* value ships to the browser.
const e = import.meta.env;

const network = String(e.VITE_CARDANO_NETWORK || "preprod").toLowerCase();

export const env = {
  network,
  networkLabel: network.charAt(0).toUpperCase() + network.slice(1),
  providerKey: String(e.VITE_PROVIDER_KEY || ""),
  // Mocks are ON unless explicitly turned off, so the app always runs out of the box.
  useMocks: String(e.VITE_USE_MOCKS ?? "true").toLowerCase() !== "false",
  googleClientId: String(e.VITE_GOOGLE_CLIENT_ID || ""),
  clerkPublishableKey: String(e.VITE_CLERK_PUBLISHABLE_KEY || ""),
};

export const authConfigured = {
  email: env.clerkPublishableKey.length > 0,
  google: env.googleClientId.length > 0,
};
