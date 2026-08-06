# Loraix Console — Ubuntu/Linux kurulumu

## Gereksinimler

- Node.js 20 veya 22 LTS
- npm
- Sunucudan MQTT broker'a ağ erişimi
- Arayüze başka bilgisayarlardan erişilecekse TCP 3001 portunun yerel ağda açık olması

## 1. Paketi aç

```bash
unzip loraix-console-deploy-2026-07-22.zip
cd loraix-console
```

## 2. Kur ve PM2 ile başlat

```bash
npm run setup
sudo npm install -g pm2
pm2 start ecosystem.config.cjs
```

Kontrol:

```bash
pm2 status
pm2 logs loraix-console --lines 50
```

Loglarda `Server listening` ve `[MQTT] subscribed` görünmelidir.

## 3. Bilgisayar açıldığında otomatik başlat

```bash
pm2 save
pm2 startup
```

`pm2 startup` ekrana `sudo ...` ile başlayan bir komut yazdırır. O komutu aynen
kopyalayıp bir kez çalıştır, ardından tekrar:

```bash
pm2 save
```

## Kontrol komutları

```bash
curl http://127.0.0.1:3001/api/stats
pm2 status
pm2 logs loraix-console --lines 100
```

Arayüz: `http://SUNUCU_IP:3001`

## Güncelleme

Yeni paketi aynı klasörün üzerine açtıktan sonra:

```bash
npm run setup
pm2 restart loraix-console
```

Veriler `backend/data/loraix.db` dosyasındadır. Güncellemeden önce bu dosyanın
yedeğini al. Dağıtım ZIP'inde müşteri cihaz veritabanı bulunmaz; ilk çalıştırmada
otomatik oluşturulur.

> Uygulamada kullanıcı girişi bulunmadığından 3001 portunu internete doğrudan
> açma. Yalnız güvenilen fabrika LAN'ı/VPN üzerinden erişim ver.
