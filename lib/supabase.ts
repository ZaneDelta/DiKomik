import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let cachedBrowserClient: SupabaseClient | null = null;
let cachedServerClient: SupabaseClient | null = null;

const serverNoStoreFetch: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    cache: "no-store",
  });

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    return null;
  }

  if (typeof window === "undefined") {
    if (!cachedServerClient) {
      cachedServerClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: {
          fetch: serverNoStoreFetch,
        },
      });
    }
    return cachedServerClient;
  }

  if (!cachedBrowserClient) {
    cachedBrowserClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedBrowserClient;
}

export const supabase: SupabaseClient | null = getSupabaseClient();

const SESSION_REFRESH_INTERVAL_MS = 25 * 60 * 1000;
let lastRefreshMonoMs: number | null = null;
let inFlightRefresh: Promise<string | null> | null = null;

function nowMonotonicMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

export function isJwtExpiredError(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  if (!err) return false;
  const msg = `${err.code ?? ""} ${err.message ?? ""}`.toLowerCase();
  return (
    msg.includes("exp") ||
    msg.includes("jwt expired") ||
    msg.includes("token is expired") ||
    msg.includes("bad_jwt") ||
    msg.includes("pgrst301") ||
    msg.includes("invalid jwt")
  );
}

/**
 * Ensures the browser holds a server-fresh Supabase access token.
 * Uses performance.now() (monotonic) instead of wall-clock Date.now() so
 * expired tokens are always refreshed even if the device clock is skewed.
 */
export async function ensureFreshSupabaseSession(
  client: SupabaseClient,
  force = false
): Promise<string | null> {
  const { data: current } = await client.auth.getSession();
  if (!current.session) {
    lastRefreshMonoMs = null;
    return null;
  }

  const elapsed =
    lastRefreshMonoMs === null
      ? Infinity
      : nowMonotonicMs() - lastRefreshMonoMs;

  if (
    !force &&
    elapsed < SESSION_REFRESH_INTERVAL_MS &&
    current.session.access_token
  ) {
    return current.session.access_token;
  }

  if (!inFlightRefresh) {
    inFlightRefresh = client.auth
      .refreshSession()
      .then(({ data, error }) => {
        if (error || !data.session?.access_token) {
          return null;
        }
        lastRefreshMonoMs = nowMonotonicMs();
        return data.session.access_token;
      })
      .catch(() => null)
      .finally(() => {
        inFlightRefresh = null;
      });
  }

  return inFlightRefresh;
}

export function markSessionFresh(): void {
  lastRefreshMonoMs = nowMonotonicMs();
}
