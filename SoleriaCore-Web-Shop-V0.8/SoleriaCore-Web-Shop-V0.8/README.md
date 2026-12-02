# SoleriaCore Web-Shop V0.8

## Hosting güncellemesi
V0.8 web paketindeki dosyaların tamamını hostingin web kök klasörüne mevcut dosyaların üzerine yükle. `index.html`, `register.html`, JavaScript dosyaları, `config.js` ve `styles.css` aynı klasörde bulunmalıdır. Ardından tarayıcı önbelleğini `Ctrl + F5` ile yenile.

## Yeni özellikler
- Sol üstte kompakt kullanılabilir bakiye, bekleyen çekim ve Kristal özeti.
- Dişli düğmesinden açılan Ayarlar panelinde para çekme, Kristal merkezi ve son 30 işlem.
- Çift yönlü kur: 1 Kristal = 1.000.000 oyun parası.
- Minecraft/voxel esintili yeni tema ve mobil uyumlu panel.

## Supabase backend
Bu paketin hazırlanması sırasında `webshop-wallet-api` Edge Function V5 olarak dağıtıldı ve `webshop_convert_crystals_to_cash` veritabanı fonksiyonu migration ile eklendi. Yeni API rotası: `POST /v1/web/crystals/redeem`. Backend canlı sürümü zaten güncellendi; normal kurulumda SQL dosyasını tekrar çalıştırma.

## Güvenlik
- `config.js` yalnızca Supabase URL ve publishable key içerir.
- `SUPABASE_SERVICE_ROLE_KEY`, `WEB_SHOP_SERVER_SECRET` veya başka sunucu gizlileri tarayıcı dosyalarına eklenmez.
- Tarayıcı cüzdan bakiyesini doğrudan güncellemez. Kristal bozdurma, kimlik doğrulamalı API ve service-role RPC üzerinden atomik olarak yapılır.
- Tekrarlanan isteklerin çift bakiye işlemi oluşturmaması için UUID request ID kullanılır.
