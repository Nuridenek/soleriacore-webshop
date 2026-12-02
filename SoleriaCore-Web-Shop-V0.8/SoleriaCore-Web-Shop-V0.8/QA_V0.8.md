# V0.8 Test Raporu

## Kod kontrolleri
- `app.js` ve `register.js` Node.js sözdizimi kontrolünden geçti.
- Tüm HTML sayfalarındaki yerel script ve stil referansları mevcut dosyalara karşılık geliyor.
- Uygulama JavaScript'inde kullanılan DOM ID'leri HTML'de tekil olarak mevcut.
- Yeni kristal bozdurma formu `/v1/web/crystals/redeem` rotasına `crystals` ve UUID `request_id` gönderir.
- Dönüşüm ve bozdurma için ayrı idempotency anahtarları kullanılır; çift gönderim aynı işlemi tekrar bakiye yazmadan döndürür.
- İşlem geçmişi `CRYSTAL_CONVERSION` ve `CRYSTAL_REDEMPTION` hareketlerini ayrı yönleriyle gösterir.

## Supabase kontrolleri
- `webshop-wallet-api` Edge Function V5 aktif.
- `webshop_convert_crystals_to_cash(uuid,bigint,uuid)` RPC mevcut.
- `CRYSTAL_REDEMPTION` operasyon ve ledger event türleri için veritabanı kısıtları güncellendi.
- RPC çalıştırma yetkisi yalnızca `service_role` rolünde; `anon` ve `authenticated` doğrudan çağırmayı yapamaz.

## Sınır
Gerçek cüzdan bakiyesinde para/kristal değişimi yapılmadı. Canlı hosting dosyaları burada yüklenmedi; V0.8 web dosyalarının hostingteki mevcut dosyaların üzerine yüklenmesi gerekir.
