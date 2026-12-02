# SoleriaCore Web-Shop — Owner hesabı

`abbasadnuri@gmail.com` Supabase Auth'ta kayıtlıdır ve `public.admin_users` tablosunda `owner` rolü atanmıştır.

- Owner hesabı `index.html` üzerinden **Giriş yap** ile kullanılmalıdır.
- Bu e-posta ile tekrar `Kayıt ol` yapılması gerekmez.
- Diğer kullanıcılar `register.html` üzerinden kendi hesaplarını oluşturabilir.
- Owner rolünü tarayıcı kodundan veya e-posta adına göre belirleme. Yetki `admin_users` tablosundaki sunucu tarafı kaydıyla verilir.

Kontrol SQL'i:

```sql
select u.email, au.display_name, au.role
from public.admin_users au
join auth.users u on u.id = au.user_id
where lower(u.email) = lower('abbasadnuri@gmail.com');
```

Beklenen rol `owner` değeridir. Mevcut owner kayıtlarını kaldırma veya topluca değiştirme.
