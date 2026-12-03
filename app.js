async function initSoleriaApp() {
const config = window.SOLERIACORE_CONFIG;
const $ = (id) => document.getElementById(id);

function showStartupError(message) {
  const box = $("authFeedback");
  if (box) {
    box.textContent = message;
    box.dataset.type = "error";
    box.hidden = false;
  }
  console.error("SoleriaCore Web-Shop:", message);
}

if (!config?.supabaseUrl || !config?.publishableKey || !config?.walletFunctionUrl) {
  showStartupError("Web-Shop yapılandırması eksik. config.js dosyasının V0.7 sürümünü aynı klasöre yükle.");
  throw new Error("SoleriaCore Web-Shop config.js eksik veya hatalı.");
}

let supabase;
try {
  supabase = window.SoleriaAuth.createClient(config);
} catch (error) {
  showStartupError(error?.message || "Supabase bağlantısı başlatılamadı.");
  throw error;
}
const fmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
let toastTimer = null;

function toast(message, type = "success") {
  const el = $("toast");
  el.textContent = message;
  el.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = "toast"; }, 4200);
}

function parseAmount(raw) {
  const value = String(raw ?? "").trim().replaceAll(" ", "").replace(",", ".").toUpperCase();
  const match = value.match(/^(\d+(?:\.\d+)?)(K|M|B)?$/);
  if (!match) return null;
  const factor = match[2] === "K" ? 1_000 : match[2] === "M" ? 1_000_000 : match[2] === "B" ? 1_000_000_000 : 1;
  const amount = Number(match[1]) * factor;
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1_000_000_000_000) return null;
  return amount;
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  if (busy) {
    button.dataset.oldText = button.innerHTML;
    button.textContent = "İşleniyor…";
  } else if (button.dataset.oldText) {
    button.innerHTML = button.dataset.oldText;
    delete button.dataset.oldText;
  }
}

async function api(path, { method = "GET", body } = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Oturumun sona ermiş. Tekrar giriş yap.");
  const headers = {
    apikey: config.publishableKey,
    Authorization: `Bearer ${session.access_token}`
  };
  const options = { method, headers, cache: "no-store" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  const response = await fetch(`${config.walletFunctionUrl}${path}`, options);
  let data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) {
    const code = data.error || data.status || `HTTP_${response.status}`;
    throw new Error(humanError(code));
  }
  return data;
}

function humanError(code) {
  const messages = {
    AUTH_REQUIRED: "Oturum doğrulanamadı. Yeniden giriş yap.",
    INVALID_CODE: "Bağlantı kodu geçersiz veya süresi dolmuş.",
    CODE_EXPIRED: "Bağlantı kodunun süresi dolmuş. Minecraft'tan yeni kod al.",
    CODE_ALREADY_USED: "Bu bağlantı kodu daha önce kullanılmış.",
    PLAYER_ALREADY_LINKED: "Bu Minecraft hesabı başka bir web hesabına bağlı.",
    USER_ALREADY_LINKED: "Bu web hesabına zaten başka bir Minecraft hesabı bağlı.",
    WALLET_NOT_LINKED: "Önce Minecraft hesabını bağlamalısın.",
    INSUFFICIENT_FUNDS: "Cüzdanında yeterli kullanılabilir bakiye yok.",
    OPERATION_PENDING: "Önceki para transferin hâlâ bekliyor. Tamamlanmasını bekle.",
    INVALID_AMOUNT_OR_REQUEST_ID: "Miktar veya işlem kimliği geçersiz.",
    INVALID_CRYSTAL_AMOUNT_OR_REQUEST_ID: "Kristal miktarı geçersiz.",
    WITHDRAWAL_CREATE_FAILED: "Para çekme talebi oluşturulamadı.",
    MANUAL_REVIEW: "İşlem güvenlik kontrolüne alındı. Yönetici incelemesi gerekiyor.",
    CRYSTAL_CONVERSION_FAILED: "Kristal dönüşümü gerçekleştirilemedi.",
    INSUFFICIENT_CRYSTALS: "Yeterli Kristalin yok.",
    CRYSTAL_REDEMPTION_FAILED: "Kristal bozdurma işlemi gerçekleştirilemedi.",
    PRODUCT_UNAVAILABLE: "Bu ürün şu anda satışta değil.",
    INVALID_QUANTITY: "Bu ürün için seçilen miktar geçerli değil.",
    PURCHASE_FAILED: "Satın alma işlemi tamamlanamadı.",
    INVALID_ORDER_REQUEST: "Sipariş isteği geçersiz.",
    ORDERS_READ_FAILED: "Sipariş geçmişi yüklenemedi.",
    PRODUCTS_READ_FAILED: "Ürün kataloğu yüklenemedi.",
    IDEMPOTENCY_CONFLICT: "Bu işlem kimliği farklı bir işlem için kullanılmış. Sayfayı yenile ve yeniden dene."
  };
  return messages[code] || `İşlem başarısız: ${code}`;
}

function showAuth() {
  $("authPanel").hidden = false;
  $("appPanel").hidden = true;
  $("topBalances").hidden = true;
  $("topControls").hidden = true;
  $("settingsPanel").hidden = true;
  $("settingsBackdrop").hidden = true;
  document.body.classList.remove("drawer-open");
  $("settingsToggle").setAttribute("aria-expanded", "false");
}

function showApp() {
  $("authPanel").hidden = true;
  $("appPanel").hidden = false;
  $("topBalances").hidden = false;
  $("topControls").hidden = false;
}

function renderWallet(wallet) {
  const cash = Number(wallet.available_cash ?? 0);
  const reserved = Number(wallet.reserved_cash ?? 0);
  const crystals = Number(wallet.crystal_balance ?? 0);
  $("headerCash").textContent = fmt.format(cash);
  $("headerReserved").textContent = fmt.format(reserved);
  $("headerCrystals").textContent = fmt.format(crystals);
  $("notLinkedCard").hidden = true;
  $("settingsToggle").hidden = false;
  $("withdrawShortcut").hidden = false;
}

function operationTypeLabel(type) {
  return ({
    GAME_DEPOSIT: "Minecraft → Cüzdan",
    GAME_WITHDRAWAL: "Cüzdan → Minecraft",
    CRYSTAL_CONVERSION: "Para → Kristal",
    CRYSTAL_REDEMPTION: "Kristal → Para"
  })[type] || type;
}

function operationStatus(status) {
  if (status === "COMPLETED") return ["Tamamlandı", "state-ok"];
  if (status === "PENDING" || status === "PROCESSING") return ["Bekliyor", "state-pending"];
  if (status === "MANUAL_REVIEW") return ["İncelemede", "state-pending"];
  return ["Başarısız", "state-bad"];
}

function renderOperations(items) {
  const body = $("operationsBody");
  body.replaceChildren();
  if (!items?.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.className = "empty-row";
    cell.textContent = "Henüz işlem bulunmuyor.";
    row.append(cell);
    body.append(row);
    return;
  }
  for (const item of items) {
    const row = document.createElement("tr");
    const type = document.createElement("td");
    type.textContent = operationTypeLabel(item.operation_type);
    const amount = document.createElement("td");
    if (item.operation_type === "CRYSTAL_CONVERSION") {
      amount.textContent = `−${fmt.format(Number(item.amount))} para · +${fmt.format(Number(item.amount) / 1_000_000)} ✧`;
    } else if (item.operation_type === "CRYSTAL_REDEMPTION") {
      amount.textContent = `+${fmt.format(Number(item.amount))} para · −${fmt.format(Number(item.amount) / 1_000_000)} ✧`;
    } else {
      amount.textContent = fmt.format(Number(item.amount));
    }
    const statusCell = document.createElement("td");
    const [label, cls] = operationStatus(item.status);
    const pill = document.createElement("span");
    pill.className = `state-pill ${cls}`;
    pill.textContent = label;
    statusCell.append(pill);
    const date = document.createElement("td");
    date.textContent = new Date(item.created_at).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
    row.append(type, amount, statusCell, date);
    body.append(row);
  }
}

async function loadWallet() {
  const walletResult = await api("/v1/web/wallet");
  if (walletResult.status === "NOT_LINKED") {
    $("notLinkedCard").hidden = false;
    $("topBalances").hidden = true;
    setSettingsOpen(false);
    $("settingsToggle").hidden = true;
    $("withdrawShortcut").hidden = true;
    $("headerCash").textContent = "—";
    $("headerReserved").textContent = "—";
    $("headerCrystals").textContent = "—";
  } else {
    renderWallet(walletResult.wallet);
    $("topBalances").hidden = false;
  }
  const operations = await api("/v1/web/operations");
  renderOperations(operations.operations || []);
  await Promise.all([loadStoreProducts(), loadStoreOrders()]);
}

async function refreshApp(showMessage = false) {
  try {
    await loadWallet();
    if (showMessage) toast("Cüzdan bilgileri yenilendi.", "success");
  } catch (error) {
    toast(error.message || "Cüzdan yüklenemedi.", "error");
  }
}

$("year").textContent = new Date().getFullYear();


function storeMoney(value) {
  return `${fmt.format(Number(value || 0))} COIN`;
}

function renderStoreProducts(products, status = "OK") {
  const host = $("storeProducts");
  host.replaceChildren();
  if (status === "NOT_LINKED") {
    const message = document.createElement("p");
    message.className = "store-empty";
    message.textContent = "Ürün satın almak için önce Minecraft hesabını bağlamalısın.";
    host.append(message);
    return;
  }
  if (!products?.length) {
    const message = document.createElement("p");
    message.className = "store-empty";
    message.textContent = "Mağazada henüz satışa açık ürün yok. Ürünler eklendiğinde burada görünecek.";
    host.append(message);
    return;
  }
  for (const product of products) {
    const card = document.createElement("article");
    card.className = "store-product-card";

    const art = document.createElement("div");
    art.className = "store-product-art";
    art.setAttribute("aria-hidden", "true");
    const cube = document.createElement("span");
    cube.className = "store-product-cube";
    art.append(cube);

    const copy = document.createElement("div");
    copy.className = "store-product-copy";
    const kicker = document.createElement("span");
    kicker.className = "store-kicker";
    kicker.textContent = "SOLERIACORE ÜRÜNÜ";
    const title = document.createElement("h3");
    title.textContent = product.name || "Minecraft ürünü";
    const description = document.createElement("p");
    description.textContent = product.description || "Oyun içi teslimat ürünü.";
    const meta = document.createElement("div");
    meta.className = "store-product-meta";
    const amount = document.createElement("span");
    amount.textContent = `Paket: ${fmt.format(Number(product.item_count || 1))} adet`;
    const price = document.createElement("b");
    price.textContent = storeMoney(product.price_cash);
    meta.append(amount, price);

    const button = document.createElement("button");
    button.type = "button";
    button.className = "store-buy-button";
    button.dataset.productId = String(product.id || "");
    button.textContent = "Satın al";
    button.disabled = !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(product.id || ""));

    copy.append(kicker, title, description, meta, button);
    card.append(art, copy);
    host.append(card);
  }
}

function storeOrderStatus(status) {
  if (status === "DELIVERED") return ["Oyunda teslim edildi", "state-ok"];
  if (status === "CLAIMED") return ["Teslimat onayı bekliyor", "state-pending"];
  if (status === "PENDING") return ["Oyunda /Web-orders ile al", "state-pending"];
  if (status === "MANUAL_REVIEW") return ["Yönetici incelemesi", "state-pending"];
  if (status === "CANCELLED") return ["İptal edildi", "state-bad"];
  return ["Durum bilinmiyor", "state-bad"];
}

function renderStoreOrders(items) {
  const host = $("storeOrders");
  host.replaceChildren();
  if (!items?.length) {
    const empty = document.createElement("p");
    empty.className = "store-empty";
    empty.textContent = "Henüz sipariş vermedin.";
    host.append(empty);
    return;
  }
  for (const order of items) {
    const row = document.createElement("article");
    row.className = "store-order-row";
    const copy = document.createElement("div");
    copy.className = "store-order-copy";
    const name = document.createElement("b");
    name.textContent = order.product_name || "Minecraft ürünü";
    const details = document.createElement("small");
    const created = order.created_at ? new Date(order.created_at).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" }) : "";
    details.textContent = `${fmt.format(Number(order.item_count || 0))} adet · ${storeMoney(order.total_price_cash)} · ${created}`;
    copy.append(name, details);
    const [label, style] = storeOrderStatus(order.status);
    const pill = document.createElement("span");
    pill.className = `state-pill ${style}`;
    pill.textContent = label;
    row.append(copy, pill);
    host.append(row);
  }
}

async function loadStoreProducts() {
  try {
    const result = await api("/v1/web/products");
    renderStoreProducts(result.products || [], result.status || "OK");
  } catch (error) {
    const host = $("storeProducts");
    host.replaceChildren();
    const note = document.createElement("p");
    note.className = "store-empty store-error";
    note.textContent = error.message || "Ürün kataloğu yüklenemedi.";
    host.append(note);
  }
}

async function loadStoreOrders() {
  try {
    const result = await api("/v1/web/orders");
    renderStoreOrders(result.orders || []);
  } catch (error) {
    const host = $("storeOrders");
    host.replaceChildren();
    const note = document.createElement("p");
    note.className = "store-empty store-error";
    note.textContent = error.message || "Sipariş geçmişi yüklenemedi.";
    host.append(note);
  }
}

async function buyStoreProduct(productId, button) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId)) {
    toast("Ürün kimliği geçersiz.", "error");
    return;
  }
  setBusy(button, true);
  const storageKey = `sc_pending_store_purchase_${productId}`;
  let requestId;
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (saved) {
      const previous = JSON.parse(saved);
      if (previous?.quantity === 1 && typeof previous.requestId === "string") {
        requestId = previous.requestId;
      } else {
        sessionStorage.removeItem(storageKey);
      }
    }
    if (!requestId) {
      requestId = crypto.randomUUID();
      sessionStorage.setItem(storageKey, JSON.stringify({ quantity: 1, requestId }));
    }
  } catch {
    setBusy(button, false);
    toast("Satın alma güvenli şekilde başlatılamadı. Tarayıcı oturum depolamasını kontrol et.", "error");
    return;
  }

  try {
    const result = await api("/v1/web/orders/create", {
      method: "POST",
      body: { product_id: productId, quantity: 1, request_id: requestId }
    });
    if (result.status === "PURCHASED") {
      sessionStorage.removeItem(storageKey);
      toast(`${result.product_name || "Ürün"} siparişin oluşturuldu. Minecraft'ta /Web-orders komutuyla teslim al.`, "success");
      await refreshApp();
    } else {
      if (["INSUFFICIENT_FUNDS", "PRODUCT_UNAVAILABLE", "INVALID_QUANTITY", "WALLET_NOT_LINKED", "INVALID_INPUT"].includes(result.status)) {
        sessionStorage.removeItem(storageKey);
      }
      toast(humanError(result.status || "PURCHASE_FAILED"), "warning");
    }
  } catch (error) {
    toast(error.message || "Satın alma sonucu doğrulanamadı. Aynı düğmeye tekrar basarsan aynı istek güvenli biçimde kontrol edilir.", "error");
  } finally {
    setBusy(button, false);
  }
}

$("storeProducts").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-product-id]");
  if (button) buyStoreProduct(button.dataset.productId, button);
});

$("refreshStoreOrders").addEventListener("click", async () => {
  await Promise.all([loadStoreProducts(), loadStoreOrders()]);
  toast("Mağaza ve sipariş bilgileri yenilendi.", "success");
});

function authErrorMessage(error) {
  const message = String(error?.message || error || "").toLowerCase();
  if (message.includes("invalid login credentials") || message.includes("invalid_credentials")) {
    return "E-posta veya şifre yanlış. E-posta adresini kontrol et; bu hesapla daha önce şifre belirlediğinden emin ol.";
  }
  if (message.includes("email not confirmed") || message.includes("email_not_confirmed") || message.includes("email_not_verified")) {
    return "E-posta henüz doğrulanmamış. Gelen doğrulama e-postasını açıp ardından yeniden giriş yap.";
  }
  if (message.includes("failed to fetch") || message.includes("networkerror") || message.includes("load failed")) {
    return "Supabase'e bağlanılamadı. İnternet bağlantısını ve tarayıcının Supabase adresine erişimini kontrol et.";
  }
  if (message.includes("signups not allowed") || message.includes("signup is disabled") || message.includes("signup_disabled")) {
    return "Yeni kayıtlar Supabase projesinde kapalı. Supabase Dashboard → Authentication → Providers → Email bölümünde yeni kullanıcı kayıtlarına izin verilmeli.";
  }
  if (message.includes("email rate limit") || message.includes("rate limit")) {
    return "Çok kısa sürede fazla kayıt e-postası istendi. Bir süre sonra tekrar dene veya Supabase e-posta gönderim limitlerini kontrol et.";
  }
  if (message.includes("user already registered") || message.includes("already been registered")) {
    return "Bu e-posta zaten kayıtlı. Kayıt olmak yerine Giriş yap sekmesini kullan.";
  }
  if (message.includes("password") && (message.includes("weak") || message.includes("short") || message.includes("characters"))) {
    return "Şifre kabul edilmedi. En az 8 karakterli, güçlü bir şifre belirle.";
  }
  if (message.includes("redirect") || message.includes("url") && message.includes("allow")) {
    return "E-posta yönlendirme adresi Supabase'te izinli değil. Siteyi HTTPS üzerinden yayınlayıp URL Configuration → Redirect URLs listesine site adresini ekle.";
  }
  return error?.message || "Kimlik doğrulama başarısız. Supabase Auth ayarlarını ve tarayıcı konsolunu kontrol et.";
}

function showAuthFeedback(message, type = "error") {
  const el = $("authFeedback");
  el.textContent = message;
  el.dataset.type = type;
  el.hidden = false;
}

$("authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("authSubmit");
  const email = $("authEmail").value.trim();
  const password = $("authPassword").value;
  const feedback = $("authFeedback");
  feedback.hidden = true;

  if (!email || !password) {
    showAuthFeedback("E-posta ve şifre alanlarını doldur.", "error");
    return;
  }

  setBusy(button, true);
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data?.session?.access_token) {
      throw new Error("Supabase giriş yanıtı oturum içermiyor. E-posta doğrulamasını ve Auth ayarlarını kontrol et.");
    }

    // Confirm that the session was actually persisted before leaving the login screen.
    const { data: stored, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!stored?.session?.access_token) {
      throw new Error("Giriş yanıtı alındı fakat oturum tarayıcıya kaydedilemedi. Çerez/site verisi iznini açıp tekrar dene.");
    }

    showApp();
    feedback.hidden = true;
    toast("Giriş başarılı. Cüzdan açılıyor.", "success");
    await refreshApp();
  } catch (error) {
    showAuth();
    const message = authErrorMessage(error);
    showAuthFeedback(message, "error");
    toast(message, "error");
    console.error("SoleriaCore sign-in failed:", error);
  } finally {
    setBusy(button, false);
  }
});

$("logoutButton").addEventListener("click", async () => {
  await supabase.auth.signOut();
  sessionStorage.removeItem("sc_pending_withdrawal_request");
  sessionStorage.removeItem("sc_pending_crystal_request");
  sessionStorage.removeItem("sc_pending_crystal_redeem_request");
  showAuth();
  toast("Oturum kapatıldı.", "success");
});

$("refreshButton").addEventListener("click", () => refreshApp(true));

function setSettingsOpen(open, targetId = null) {
  const shouldOpen = Boolean(open);
  $("settingsPanel").hidden = !shouldOpen;
  $("settingsBackdrop").hidden = !shouldOpen;
  document.body.classList.toggle("drawer-open", shouldOpen);
  $("settingsToggle").setAttribute("aria-expanded", String(shouldOpen));
  $("settingsToggle").setAttribute("aria-label", shouldOpen ? "Ayarları kapat" : "Ayarları aç");
  if (shouldOpen && targetId) {
    requestAnimationFrame(() => $(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
}

$("settingsToggle").addEventListener("click", () => {
  setSettingsOpen($("settingsPanel").hidden);
});
$("settingsClose").addEventListener("click", () => setSettingsOpen(false));
$("settingsBackdrop").addEventListener("click", () => setSettingsOpen(false));
$("withdrawShortcut").addEventListener("click", () => setSettingsOpen(true, "withdrawSection"));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("settingsPanel").hidden) setSettingsOpen(false);
});

$("linkForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  // Base64URL codes are ASCII and case-sensitive. On Turkish keyboards,
  // capital I may be entered as U+0130 (İ) and lowercase i as U+0131 (ı).
  // Normalize only those keyboard variants; do not change any other casing.
  const code = $("linkCode").value.trim()
    .replaceAll("\u0130", "I")
    .replaceAll("\u0131", "i");
  $("linkCode").value = code;
  if (!/^[A-Za-z0-9_-]{28}$/.test(code)) {
    toast("Kod tam 28 karakter olmalı. Türkçe İ/ı yerine İngilizce I/i kullan; kod büyük-küçük harfe duyarlıdır.", "warning");
    return;
  }
  setBusy(button, true);
  try {
    const result = await api("/v1/web/link/redeem", { method: "POST", body: { code } });
    if (result.status === "LINKED" || result.status === "ALREADY_LINKED") {
      $("linkCode").value = "";
      toast("Minecraft hesabın başarıyla bağlandı.", "success");
      await loadWallet();
    } else {
      toast(humanError(result.status || "LINK_FAILED"), "warning");
    }
  } catch (error) {
    toast(error.message, "error");
  } finally {
    setBusy(button, false);
  }
});

function stableRequestId(storageKey, amount) {
  const raw = sessionStorage.getItem(storageKey);
  if (raw) {
    try {
      const pending = JSON.parse(raw);
      if (pending && pending.amount === amount && typeof pending.requestId === "string") {
        return pending.requestId;
      }
      throw new Error("Önceki isteğinin sonucu belirsiz. Aynı miktarı tekrar göndererek işlemi kontrol et.");
    } catch (error) {
      if (error instanceof SyntaxError) sessionStorage.removeItem(storageKey);
      else throw error;
    }
  }
  const requestId = crypto.randomUUID();
  sessionStorage.setItem(storageKey, JSON.stringify({ amount, requestId }));
  return requestId;
}

function clearStableRequestId(storageKey) {
  sessionStorage.removeItem(storageKey);
}

$("withdrawForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  const amount = parseAmount($("withdrawAmount").value);
  if (amount === null) return toast("Geçerli bir miktar yaz. Örnek: 10K, 566K veya 1M.", "warning");
  setBusy(button, true);
  const key = "sc_pending_withdrawal_request";
  let requestId;
  try { requestId = stableRequestId(key, amount); }
  catch (error) { setBusy(button, false); return toast(error.message, "warning"); }
  try {
    const result = await api("/v1/web/withdrawals/create", { method: "POST", body: { amount, request_id: requestId } });
    if (result.status === "PENDING" || result.status === "PROCESSING" || result.status === "COMPLETED") {
      sessionStorage.removeItem(key);
      $("withdrawAmount").value = "";
      toast(`Çekim talebi oluşturuldu: ${fmt.format(amount)}. Oyun sunucusu işlemi tamamlayacak.`, "success");
      await loadWallet();
    } else {
      if (["INSUFFICIENT_FUNDS", "INVALID_INPUT", "INVALID_AMOUNT", "OPERATION_PENDING", "WALLET_NOT_LINKED"].includes(result.status)) {
        clearStableRequestId(key);
      }
      toast(humanError(result.status || "WITHDRAWAL_FAILED"), "warning");
    }
  } catch (error) {
    toast(error.message, "error");
  } finally {
    setBusy(button, false);
  }
});

function updateCrystalCost() {
  const count = Number($("crystalAmount").value || 1);
  const cost = Number.isSafeInteger(count) && count > 0 ? count * 1_000_000 : 1_000_000;
  $("crystalCost").textContent = fmt.format(cost);
}
$("crystalAmount").addEventListener("input", updateCrystalCost);
updateCrystalCost();

$("crystalForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  const crystals = Number($("crystalAmount").value);
  if (!Number.isSafeInteger(crystals) || crystals < 1 || crystals > 1000000) return toast("1 ile 1.000.000 arasında tam sayı gir.", "warning");
  setBusy(button, true);
  const key = "sc_pending_crystal_request";
  let requestId;
  try { requestId = stableRequestId(key, crystals); }
  catch (error) { setBusy(button, false); return toast(error.message, "warning"); }
  try {
    const result = await api("/v1/web/crystals/convert", { method: "POST", body: { crystals, request_id: requestId } });
    if (result.status === "COMPLETED") {
      sessionStorage.removeItem(key);
      toast(`${fmt.format(crystals)} Kristal oluşturuldu. ${fmt.format(result.cash_spent)} oyun parası düşüldü.`, "success");
      await loadWallet();
    } else {
      if (["INSUFFICIENT_FUNDS", "INVALID_INPUT", "INVALID_CRYSTAL_AMOUNT", "WALLET_NOT_LINKED"].includes(result.status)) {
        clearStableRequestId(key);
      }
      toast(humanError(result.status || "CRYSTAL_CONVERSION_FAILED"), "warning");
    }
  } catch (error) {
    toast(error.message, "error");
  } finally {
    setBusy(button, false);
  }
});

function updateRedeemCashValue() {
  const count = Number($("redeemCrystalAmount").value || 1);
  const cash = Number.isSafeInteger(count) && count > 0 && count <= 1000000 ? count * 1_000_000 : 1_000_000;
  $("redeemCashValue").textContent = fmt.format(cash);
}
$("redeemCrystalAmount").addEventListener("input", updateRedeemCashValue);
updateRedeemCashValue();

$("crystalRedeemForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  const crystals = Number($("redeemCrystalAmount").value);
  if (!Number.isSafeInteger(crystals) || crystals < 1 || crystals > 1000000) {
    return toast("1 ile 1.000.000 arasında tam sayı gir.", "warning");
  }
  setBusy(button, true);
  const key = "sc_pending_crystal_redeem_request";
  let requestId;
  try { requestId = stableRequestId(key, crystals); }
  catch (error) { setBusy(button, false); return toast(error.message, "warning"); }
  try {
    const result = await api("/v1/web/crystals/redeem", {
      method: "POST",
      body: { crystals, request_id: requestId }
    });
    if (result.status === "COMPLETED") {
      sessionStorage.removeItem(key);
      $("redeemCrystalAmount").value = "";
      updateRedeemCashValue();
      toast(`${fmt.format(result.crystals_spent ?? crystals)} Kristal bozduruldu. ${fmt.format(result.cash_added ?? (crystals * 1000000))} oyun parası eklendi.`, "success");
      await loadWallet();
    } else {
      if (["INSUFFICIENT_CRYSTALS", "INVALID_INPUT", "WALLET_NOT_LINKED"].includes(result.status)) {
        clearStableRequestId(key);
      }
      toast(humanError(result.status || "CRYSTAL_REDEMPTION_FAILED"), "warning");
    }
  } catch (error) {
    toast(error.message, "error");
  } finally {
    setBusy(button, false);
  }
});

supabase.auth.onAuthStateChange((event, session) => {
  if (session?.access_token) {
    showApp();
  } else if (event === "SIGNED_OUT" || event === "INITIAL_SESSION") {
    showAuth();
  }
});

try {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (session?.access_token) {
    showApp();
    await refreshApp();
  } else {
    showAuth();
  }
} catch (error) {
  showAuth();
  showAuthFeedback(authErrorMessage(error), "error");
  console.error("SoleriaCore session restore failed:", error);
}

}

initSoleriaApp().catch((error) => {
  console.error("SoleriaCore Web-Shop başlatılamadı:", error);
  const box = document.getElementById("authFeedback");
  if (box) {
    box.textContent = error?.message || "Giriş sistemi başlatılamadı. auth-client.js ve diğer V0.7 dosyalarının aynı klasörde olduğunu kontrol et.";
    box.dataset.type = "error";
    box.hidden = false;
  }
});
