# V0.7 Kontrol Raporu

## Yapılan kontroller

- `app.js`, `register.js`, `auth-client.js`: Node.js sözdizimi kontrolünden geçti.
- HTML dosyalarının çağırdığı yerel JavaScript dosyaları mevcut.
- Giriş akışı: parola grant isteği, Supabase oturumunun kaydı ve panelin açılması simüle edilerek doğrulandı.
- Kayıt akışı: signup isteği ve e-posta doğrulama bekleyen yanıt simüle edilerek doğrulandı.
- Çıkış akışı: logout isteği ve tarayıcı oturumunun temizlenmesi simüle edilerek doğrulandı.
- Eski Supabase JS yerel depolama anahtarı (`sb-<project-ref>-auth-token`) ile oturum uyumluluğu doğrulandı.
- Cüzdan API'sinin giriş sonrası çağrıldığı doğrulandı.

## Sınır

Bunlar yerel otomasyon testleridir. Hosting ortamında gerçek e-posta/şifreyle canlı Supabase girişi, hosting dosyaları yüklenmeden test edilemez. Canlıda giriş başarısızsa V0.7 artık genel bir ekranda kalmak yerine Supabase'in döndürdüğü hata mesajını gösterecektir.
