# SoleriaCore Web-Shop V0.8

- Cüzdan bakiyeleri ana panelin sol üstünde üç kompakt göstergeye taşındı: kullanılabilir bakiye, bekleyen çekim ve Kristal bakiyesi.
- Para çekme kısa yolu küçültüldü; yanına dişli simgesi eklendi. Dişli, para çekme, Kristal dönüşümü ve son işlemleri içeren Ayarlar panelini açıp kapatır.
- Para çekme, dönüşüm formları ve son 30 işlem Ayarlar paneline taşındı.
- Minecraft/voxel esintili, daha canlı orman-yeşili, elmas mavisi ve Kristal moru teması eklendi; mobil yerleşim düzenlendi.
- Çift yönlü Kristal dönüşümü eklendi: 1 Kristal = 1.000.000 oyun parası. Kristal → Para işlemi backend RPC, idempotent request ID ve ledger kaydıyla güvenli biçimde işlenir.
- Yeni Supabase RPC ve API rotası canlıya alındı: `webshop_convert_crystals_to_cash` ve `POST /v1/web/crystals/redeem`. Wallet Edge Function V5.
- Mevcut para → Kristal rotası korunmuştur. Giriş/kayıt ve Minecraft bağlantı akışı değiştirilmemiştir.
