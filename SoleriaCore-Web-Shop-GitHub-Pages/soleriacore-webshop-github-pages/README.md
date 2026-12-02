# SoleriaCore Web-Shop

SoleriaCore Web-Shop için GitHub Pages üzerinde yayınlanacak statik web istemcisi.

## GitHub Pages kurulumu
1. `soleriacore-webshop` adında **Public** bir GitHub deposu oluştur.
2. Bu klasördeki dosyaları depo köküne yükle. `index.html` doğrudan kök dizinde bulunmalı.
3. GitHub deposunda **Settings → Pages** bölümünü aç.
4. **Build and deployment → Source** ayarını `Deploy from a branch` seç.
5. Branch olarak `main`, klasör olarak `/(root)` seçip `Save` et.
6. Site adresi `https://nuridenek.github.io/soleriacore-webshop/` olacaktır.

## Supabase yönlendirme ayarı
GitHub Pages adresi yayına çıktıktan sonra Supabase Dashboard → Authentication → URL Configuration bölümünde Site URL olarak aşağıdaki adresi ayarla ve Redirect URLs listesine hem tam giriş sayfası adresini hem de alt yol jokerini ekle:
- `https://nuridenek.github.io/soleriacore-webshop/`
- `https://nuridenek.github.io/soleriacore-webshop/index.html`
- `https://nuridenek.github.io/soleriacore-webshop/**`

## Güvenlik
- `config.js` yalnızca tarayıcıda kullanılmak üzere tasarlanmış Supabase publishable key içerir.
- Service-role anahtarı, server secret, kişisel yönetici notları veya veritabanı migration dosyaları bu yayın paketine dahil değildir.
- GitHub Pages statik hostingdir. Sunucu sırları hiçbir zaman bu depoya eklenmemelidir.
