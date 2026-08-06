# Loraix Console

Loraix GPS Tracker filo yönetim yazılımı — **local install**, müşterinin PC'sine
kurulur. ChirpStack uplink'lerini MQTT'den dinler, SQLite'a yazar, React dashboard
üzerinden çoklu cihaz takibi yapar.

## Özellikler

- **Filo görünümü** — kaç cihaz online, son 24 saat uplink/konum sayısı
- **Ayırt edilebilir filo marker'ları** — araç adı hover/popup, DevEUI ve online/offline rengi
- **Cihaz başına detay** — harita üstünde konum geçmişi (RT mavi, offline batch turuncu)
- **Online/offline tespit** — eşik konfigüre edilebilir (default 120 sn)
- **Real-time push** — Socket.IO ile yeni uplink/konum anında dashboard'a düşer
- **Auto-discovery** — yeni DevEUI ilk uplink'te otomatik kayıt
- **Fabrika kapsaması** — gateway'den uplink alınan araç GPS olsa da olmasa da
  fabrika içinde sayılır; geçersiz/yüksek HDOP konumu kaydedilmez ve haritada
  gösterilmez (varsayılan maksimum HDOP: 10)
- **Tek dosya DB** — `backend/data/loraix.db` (SQLite, başka servis gerekmez)

## Mimari

```
┌──────────────┐  MQTT WS  ┌──────────────────┐  WebSocket  ┌──────────────┐
│  ChirpStack  │ ────────▶ │ Loraix Console   │ ──────────▶ │  React UI    │
│  (broker)    │           │ Fastify + SQLite │             │ (Vite build) │
└──────────────┘           └──────────────────┘             └──────────────┘
                                    │
                                    └─── decoder.js (RT CTV + batch frame)
```

- **Backend**: Node.js, Fastify, better-sqlite3, mqtt.js, socket.io
- **Frontend**: Vite + React 18 + Tailwind + react-leaflet + react-router

## Hızlı kurulum

### Gereksinimler
- Node.js 20+
- npm

### Setup

```bash
cd loraix-console
npm run setup             # backend + frontend kurulumunu ve build'i yapar
npm start                 # tek port (3001) backend + UI'yi servis eder
```

Windows'ta alternatif olarak `install.bat` dosyasi calistirilabilir. Kok dizinde
`npm install` calistirmak gerekmez; otomatik `postinstall` bilerek kullanilmaz.

Tarayıcıda → **http://127.0.0.1:3001**

İlk açılışta **Ayarlar** sayfasına git → MQTT broker URL/topic gir → **Kaydet**.
Ayarlar SQLite'a yazılır, backend MQTT'ye otomatik yeniden bağlanır.

### Geliştirme modu

```bash
npm run dev    # backend (3001) + Vite dev server (5173) eşzamanlı
```

Tarayıcı: **http://localhost:5173** (Vite proxy → backend)

## Yapılandırma

İlk açılışta default değerler:

| Ayar | Default |
|---|---|
| `mqtt.url` | boş (UI'dan girilir) |
| `mqtt.topic` | `gps/+` |
| `mqtt.user` / `mqtt.pass` | (boş) |
| `online.threshold_s` | 120 |
| `gps.max_hdop` | 10 |

Tüm ayarlar UI'dan **Ayarlar** sayfasında değiştirilebilir, anında etki eder.
Gerçek MQTT parolaları Git'e eklenmez; ilk kurulumda **Ayarlar** sayfasından girilir.
Uygulama `.env` dosyasına veya `dotenv` paketine ihtiyaç duymaz.

### ChirpStack tarafı

ChirpStack v3+ MQTT broker'ı default olarak Mosquitto/EMQX TCP 1883 üzerinde
çalışır. WebSocket için **8083** portunu açtığından emin ol:

```yaml
# mosquitto.conf
listener 1883
listener 8083
protocol websockets
```

ChirpStack uplink topic format'ı: `application/{appId}/device/{devEUI}/event/up`

## Veri modeli (SQLite)

| Tablo | Anahtar | Notlar |
|---|---|---|
| `devices` | `deveui` PK | Son konum, RSSI, fCnt, total_uplinks |
| `positions` | `id` AI | RT ve batch konumları, indeksli |
| `uplinks` | `id` AI | Ham hex + decoded JSON audit |
| `settings` | `key` PK | Key-value, MQTT config + threshold |

DB dosyası: `backend/data/loraix.db` (WAL modu, foreign keys ON).

## API uçları

| Method | Path | Açıklama |
|---|---|---|
| GET | `/api/stats` | Toplam/online cihaz + 24sa uplink/konum |
| GET | `/api/devices` | Tüm cihazlar (last position dahil) |
| GET | `/api/devices/:eui` | Tek cihaz detay |
| PATCH | `/api/devices/:eui` | İsim güncelle |
| DELETE | `/api/devices/:eui` | Cihazı + tüm verisini sil |
| GET | `/api/devices/:eui/positions?since=ms&limit=N` | Konum geçmişi |
| GET | `/api/devices/:eui/uplinks?limit=N` | Ham uplink listesi |
| GET | `/api/settings` | Mevcut ayarlar (parola maskelenir) |
| PUT | `/api/settings` | Ayar güncelle (MQTT yeniden bağlanır) |
| GET | `/api/mqtt/status` | Broker bağlantı durumu |
| POST | `/api/mqtt/restart` | Broker'a yeniden bağlan |

### WebSocket eventleri (Socket.IO)

| Event | Payload |
|---|---|
| `mqtt:status` | `{ state, error, ts }` |
| `device:seen` | `{ deveui, last_seen }` |
| `position:new` | konum kaydı (lat/lon/alt/src/...) |
| `uplink` | tam decoded uplink |

## Loraix-c3 firmware uyumu

| Frame türü | İlk byte | Format |
|---|---|---|
| **Realtime (CTV)** | `01 88 ...` | Milesight 31 byte (lat/lon/alt/sats/hdop/fix) |
| **Batch START** | `0xAA` | flush başlangıç + total_frames |
| **Batch DATA** | `0xBB` | offline entry'ler (14 byte/entry) |
| **Batch END** | `0xCC` | flush bitiş |

Decoder: `backend/src/decoder.js` — `loraix-c3-tracker/codec/decoder.py` ile
birebir aynı semantik.

## Klasör yapısı

```
loraix-console/
├── backend/
│   ├── package.json
│   ├── data/loraix.db          (gitignored, ilk acilista olusur)
│   └── src/
│       ├── index.js            (Fastify bootstrap)
│       ├── db.js               (SQLite katmani)
│       ├── decoder.js          (RT CTV + batch frame)
│       ├── mqtt-ingest.js      (broker subscriber + persistence)
│       └── routes/api.js       (REST endpoints)
├── frontend/
│   ├── index.html
│   ├── vite.config.js          (5173 → 3001 proxy)
│   ├── tailwind.config.js      (brand renkler: #20264C)
│   ├── public/                 (logo SVG'leri)
│   └── src/
│       ├── main.jsx, App.jsx
│       ├── api.js, ws.js, theme.css
│       ├── components/         (StatCard, MapView, DeviceRow, Panel)
│       └── pages/              (Dashboard, Devices, DeviceDetail, Settings)
└── package.json                (root, concurrently dev script)
```

## Müşteri PC'sine deploy

1. Reponun bir kopyasını PC'ye kopyala (veya zip aç)
2. Node.js 20+ kurulu olmasını sağla
3. `npm run setup` veya Windows'ta `install.bat` (bir kez)
4. `npm start` ile çalıştır
5. Linux/PM2 kurulumu için `KURULUM-PM2.md` dosyasındaki adımları uygula

PC kapatılınca DB dosyası kalıcıdır (`backend/data/loraix.db`).

## Marka

- Birincil renk: `#20264C`
- Vurgu: `#4F5BAB` (brand-accent), `#3FB950` (online), `#F0883E` (offline batch)
- Logo: `frontend/public/loraix-logo-white.svg` (header), `loraix-icon-white.svg` (favicon)
