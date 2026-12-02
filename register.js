async function initSoleriaRegister() {
const config = window.SOLERIACORE_CONFIG;
const form = document.getElementById("registerForm");
const feedback = document.getElementById("registerFeedback");
const submitButton = document.getElementById("registerSubmit");
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

function showFeedback(message, type = "error") {
  feedback.textContent = message;
  feedback.dataset.type = type;
  feedback.hidden = false;
}

function authErrorMessage(error) {
  const message = String(error?.message || error || "").toLowerCase();
  if (message.includes("failed to fetch") || message.includes("networkerror") || message.includes("load failed")) {
    return "Supabase'e bağlanılamadı. İnternet bağlantısını ve tarayıcı erişimini kontrol et.";
  }
  if (message.includes("signups not allowed") || message.includes("signup is disabled") || message.includes("signup_disabled")) {
    return "Yeni kullanıcı kayıtları Supabase tarafında kapalı. Dashboard → Authentication → Sign In / Providers bölümünde ‘Allow new users to sign up’ ayarını aç.";
  }
  if (message.includes("email rate limit") || message.includes("rate limit")) {
    return "Çok kısa sürede fazla kayıt e-postası istendi. Bir süre sonra tekrar dene.";
  }
  if (message.includes("user already registered") || message.includes("already been registered")) {
    return "Bu e-posta ile zaten hesap var. Giriş yap sayfasını kullan.";
  }
  if (message.includes("password") && (message.includes("weak") || message.includes("short") || message.includes("characters"))) {
    return "Şifre kabul edilmedi. En az 8 karakterli, güçlü bir şifre belirle.";
  }
  if (message.includes("redirect") || (message.includes("url") && message.includes("allow"))) {
    return "Site adresi Supabase Redirect URLs listesinde izinli değil. Authentication → URL Configuration bölümüne sitenin HTTPS adresini ekle.";
  }
  return error?.message || "Kayıt oluşturulamadı. Supabase Auth ayarlarını kontrol et.";
}

if (!config?.supabaseUrl || !config?.publishableKey) {
  showFeedback("Supabase yapılandırması eksik. config.js dosyasını kontrol et.");
  submitButton.disabled = true;
} else {
  let supabase;
  try {
    supabase = window.SoleriaAuth.createClient(config);
  } catch (error) {
    showFeedback(error?.message || "Supabase bağlantısı başlatılamadı.");
    submitButton.disabled = true;
    throw error;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    feedback.hidden = true;
    const email = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("registerPasswordConfirm").value;

    if (!email) return showFeedback("E-posta adresini gir.");
    if (password.length < 8) return showFeedback("Şifre en az 8 karakter olmalı.");
    if (password !== confirmPassword) return showFeedback("Şifreler birbiriyle eşleşmiyor.");

    const isLocalDev = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    if (window.location.protocol !== "https:" && !isLocalDev) {
      return showFeedback("Kayıt için siteyi HTTPS destekli web adresinde aç. file:// adresinde kayıt yapılamaz.");
    }

    submitButton.disabled = true;
    const oldText = submitButton.innerHTML;
    submitButton.textContent = "Hesap oluşturuluyor…";
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: new URL("./index.html", window.location.href).href }
      });
      if (error) throw error;
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error("Bu e-posta ile zaten hesap var. Giriş yap sayfasını kullan.");
      }
      if (!data.session) {
        showFeedback("Kayıt isteğin alındı. E-posta adresine gelen doğrulama bağlantısını aç; ardından Giriş yap sayfasından oturum aç.", "warning");
        form.reset();
      } else {
        showFeedback("Hesabın oluşturuldu. Cüzdan sayfasına yönlendiriliyorsun…", "success");
        window.location.replace("./index.html");
      }
    } catch (error) {
      showFeedback(authErrorMessage(error), "error");
    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = oldText;
    }
  });
}

}

initSoleriaRegister().catch((error) => {
  console.error("SoleriaCore kayıt sistemi başlatılamadı:", error);
  const box = document.getElementById("registerFeedback");
  if (box) {
    box.textContent = error?.message || "Kayıt sistemi başlatılamadı. V0.7 dosyalarının aynı klasörde olduğunu kontrol et.";
    box.dataset.type = "error";
    box.hidden = false;
  }
});
