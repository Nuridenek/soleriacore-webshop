# SoleriaCore Web-Shop V0.7

- Supabase JavaScript SDK'nin esm.sh / jsDelivr CDN yükleme bağımlılığı kaldırıldı.
- Giriş, kayıt, oturum yenileme ve çıkış Supabase Auth HTTPS uç noktaları üzerinden yürütülüyor.
- HTML giriş/kayıt sayfaları klasik `defer` script sırasıyla çalışıyor; module import gerekmiyor.
- Oturum yenileme ve çoklu sekme storage olayları ele alındı.
- Başlatma hataları görünür Türkçe hata kutusunda gösteriliyor.
- API wallet akışı ve mevcut veritabanı tabloları değiştirilmedi.
