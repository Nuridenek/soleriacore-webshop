# V0.4

- Giriş yap / Kayıt ol için ayrı, belirgin sekmeler eklendi.
- Kayıt hataları için sayfa içi, açıklayıcı hata mesajları eklendi.
- Supabase signup kapalı, e-posta limiti, mevcut hesap ve redirect URL hataları için yönlendirme eklendi.
- Statik `file://` adresinde signup denemesi yerine HTTPS yayınlama gerekliliği açıkça gösteriliyor.
- Owner hesabı için herkese açık kayıt yerine Supabase Auth daveti ve sonrasında `admin_users` rol atama adımları eklendi.
- Owner e-postası veya herhangi bir yönetici anahtarı tarayıcı koduna eklenmedi.
