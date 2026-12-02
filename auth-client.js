/* SoleriaCore Web-Shop browser auth client.
 * Uses Supabase Auth's public HTTPS endpoints directly; no ESM/CDN dependency.
 * Only the public publishable key is sent from the browser. Never add service-role secrets here.
 */
(function installSoleriaAuth() {
  "use strict";

  const listeners = new Set();
  let activeConfig = null;
  let activeSession = null;
  let refreshInFlight = null;

  function makeError(payload, status) {
    const message = payload?.msg || payload?.message || payload?.error_description || payload?.error || `Supabase Auth HTTP ${status}`;
    const error = new Error(String(message));
    error.status = status;
    error.code = payload?.code || payload?.error_code || null;
    return error;
  }

  function sessionStorageKey() {
    // Keep Supabase JS's standard localStorage key so an existing V0.1–V0.6 session can be reused.
    const projectRef = new URL(activeConfig.supabaseUrl).hostname.split(".")[0];
    return `sb-${projectRef}-auth-token`;
  }

  function readStoredSession() {
    try {
      const raw = window.localStorage.getItem(sessionStorageKey());
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.access_token !== "string" || typeof parsed.refresh_token !== "string") return null;
      if (!Number.isFinite(Number(parsed.expires_at))) return null;
      return parsed;
    } catch (error) {
      console.warn("SoleriaCore: kayıtlı oturum okunamadı.", error);
      return null;
    }
  }

  function persistSession(session) {
    activeSession = session || null;
    try {
      if (activeSession) window.localStorage.setItem(sessionStorageKey(), JSON.stringify(activeSession));
      else window.localStorage.removeItem(sessionStorageKey());
    } catch (error) {
      activeSession = null;
      throw new Error("Tarayıcı oturumu kaydedemedi. Gizli sekme/çerez/site verisi ayarlarını kontrol et.");
    }
  }

  function emit(event, session) {
    for (const listener of [...listeners]) {
      try { listener(event, session || null); }
      catch (error) { console.error("SoleriaCore auth listener error:", error); }
    }
  }

  async function request(path, body, { query = "", accessToken = null } = {}) {
    const url = `${activeConfig.supabaseUrl.replace(/\/+$/, "")}/auth/v1/${path}${query}`;
    let response;
    try {
      response = await fetch(url, {
        method: "POST",
        mode: "cors",
        cache: "no-store",
        headers: {
          apikey: activeConfig.publishableKey,
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
        },
        body: JSON.stringify(body || {})
      });
    } catch (error) {
      const networkError = new Error("Supabase'e erişilemedi. Site HTTPS adresinde olmalı; hostingin dış bağlantısını ve tarayıcı ağını kontrol et.");
      networkError.cause = error;
      throw networkError;
    }

    let payload = {};
    const text = await response.text();
    if (text) {
      try { payload = JSON.parse(text); }
      catch { payload = { message: text.slice(0, 300) }; }
    }
    if (!response.ok) throw makeError(payload, response.status);
    return payload;
  }

  function normalizeSession(payload) {
    if (!payload?.access_token || !payload?.refresh_token) return null;
    const expiresIn = Math.max(60, Number(payload.expires_in) || 3600);
    return {
      access_token: payload.access_token,
      token_type: payload.token_type || "bearer",
      expires_in: expiresIn,
      expires_at: Math.floor(Date.now() / 1000) + expiresIn,
      refresh_token: payload.refresh_token,
      user: payload.user || activeSession?.user || null
    };
  }

  async function refreshSession() {
    if (!activeSession?.refresh_token) return null;
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      try {
        const payload = await request("token", { refresh_token: activeSession.refresh_token }, { query: "?grant_type=refresh_token" });
        const nextSession = normalizeSession(payload);
        if (!nextSession) throw new Error("Supabase oturum yenileme yanıtı eksik.");
        persistSession(nextSession);
        emit("TOKEN_REFRESHED", nextSession);
        return nextSession;
      } catch (error) {
        // Keep a still-valid cached token during transient network faults. Clear only on auth rejection.
        if (error.status === 400 || error.status === 401) {
          persistSession(null);
          emit("SIGNED_OUT", null);
        }
        throw error;
      } finally {
        refreshInFlight = null;
      }
    })();
    return refreshInFlight;
  }

  function createClient(config) {
    if (!config?.supabaseUrl || !config?.publishableKey) {
      throw new Error("Supabase yapılandırması eksik. config.js dosyasını kontrol et.");
    }
    let parsedUrl;
    try { parsedUrl = new URL(config.supabaseUrl); }
    catch { throw new Error("config.js içindeki Supabase URL geçersiz."); }
    if (parsedUrl.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(parsedUrl.hostname)) {
      throw new Error("Supabase bağlantısı HTTPS kullanmalı.");
    }

    activeConfig = config;
    activeSession = readStoredSession();

    const auth = {
      async signInWithPassword({ email, password }) {
        try {
          const payload = await request("token", { email: String(email || "").trim(), password: String(password || "") }, { query: "?grant_type=password" });
          const session = normalizeSession(payload);
          if (!session) throw new Error("Supabase giriş yaptı ancak oturum anahtarlarını döndürmedi.");
          persistSession(session);
          emit("SIGNED_IN", session);
          return { data: { user: session.user, session }, error: null };
        } catch (error) {
          return { data: { user: null, session: null }, error };
        }
      },

      async signUp({ email, password, options = {} }) {
        try {
          const redirect = options.emailRedirectTo
            ? `?redirect_to=${encodeURIComponent(options.emailRedirectTo)}`
            : "";
          const payload = await request("signup", { email: String(email || "").trim(), password: String(password || "") }, { query: redirect });
          const session = normalizeSession(payload);
          if (session) {
            persistSession(session);
            emit("SIGNED_IN", session);
          }
          return { data: { user: payload.user || null, session }, error: null };
        } catch (error) {
          return { data: { user: null, session: null }, error };
        }
      },

      async getSession() {
        try {
          if (!activeSession) activeSession = readStoredSession();
          if (!activeSession) return { data: { session: null }, error: null };
          const secondsLeft = Number(activeSession.expires_at) - Math.floor(Date.now() / 1000);
          if (secondsLeft <= 60) {
            const next = await refreshSession();
            return { data: { session: next }, error: null };
          }
          return { data: { session: activeSession }, error: null };
        } catch (error) {
          return { data: { session: activeSession }, error };
        }
      },

      async signOut() {
        const oldSession = activeSession || readStoredSession();
        try {
          if (oldSession?.access_token) {
            await request("logout", {}, { accessToken: oldSession.access_token });
          }
        } catch (error) {
          console.warn("SoleriaCore: uzak oturum kapatma isteği tamamlanamadı; yerel oturum temizlenecek.", error);
        }
        persistSession(null);
        emit("SIGNED_OUT", null);
        return { error: null };
      },

      onAuthStateChange(callback) {
        if (typeof callback !== "function") throw new TypeError("Auth callback bir fonksiyon olmalı.");
        listeners.add(callback);
        queueMicrotask(() => {
          if (listeners.has(callback)) callback("INITIAL_SESSION", activeSession || readStoredSession());
        });
        return { data: { subscription: { unsubscribe: () => listeners.delete(callback) } } };
      }
    };

    window.addEventListener("storage", (event) => {
      if (event.key !== sessionStorageKey()) return;
      activeSession = readStoredSession();
      emit(activeSession ? "SIGNED_IN" : "SIGNED_OUT", activeSession);
    });

    return { auth };
  }

  window.SoleriaAuth = Object.freeze({ createClient });
})();
