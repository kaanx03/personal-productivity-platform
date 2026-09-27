# Aura — Desktop App Roadmap

Alışkanlık takibi + bağımlılık bırakma (perhiz) masaüstü uygulaması.
Bu dosya, projeyi geliştiren AI asistanı (Claude Code) için yol haritası ve kurallar belgesidir.

## Kaynak dosyalar

- `aura-design.html` — **Tasarım ve davranış referansı (source of truth).** Tek dosyalık çalışan web prototipi. Renkler, boşluklar, tipografi, animasyonlar, metinler, hesaplama mantığı (streak, seri, mühür, tasarruf) buradan alınır. Tarayıcıda açıp incele.
- `ROADMAP.md` — bu dosya.

## Stack

| Katman | Seçim |
|---|---|
| Desktop shell | **Tauri v2** (Rust) |
| UI | **React 18 + TypeScript** (strict) |
| Build | **Vite** |
| Styling | **Tailwind CSS v3.4** (tasarımdaki `tailwind.config` token'ları birebir taşınır) |
| State | **Zustand** |
| Database | **SQLite** — `@tauri-apps/plugin-sql` + SQL migration dosyaları |
| Tarih | **date-fns** (`tr` locale) |
| Font | **Open Sans** — `@fontsource/open-sans` ile yerel (CDN yok). İleride GT Standard lisanslanırsa sadece font token'ı değişir. |
| İkonlar | **Material Symbols Outlined** — `material-symbols` npm paketi ile yerel |
| Grafikler | Kütüphane yok. Tasarımdaki gibi elle SVG (bar chart, ring) |
| Test | **Vitest** (domain mantığı) |
| Kalite | ESLint + Prettier |
| Paket yöneticisi | pnpm |
| Tauri plugin'leri | `sql`, `notification`, `global-shortcut`, `autostart`, `dialog`, `fs`, `window-state` (tray, Tauri v2 core'da) |

Hedef platform: önce **Windows**, sonra macOS. Linux ikincil.

## Klasör yapısı

```
aura/
├─ src/
│  ├─ app/                 # App.tsx, layout (Header, Sidebar), view router
│  ├─ components/ui/       # Button, Chip, Card, Modal, ProgressBar, Ring, Toast, EmptyState
│  ├─ features/
│  │  ├─ today/            # Hero, HabitCard, QuitMiniCard, WeekMatrix, JournalEditor
│  │  ├─ habits/           # HabitList, HabitRow (30 gün şeridi), HabitForm
│  │  ├─ quits/            # QuitPanel, UrgeBars, SealRow, HealthTimeline, QuitPresetPicker, QuitForm, CravingModal
│  │  ├─ calendar/         # MonthGrid, DayDetail
│  │  ├─ journal/          # JournalPage
│  │  └─ settings/         # Currency, Backup, Reset
│  ├─ domain/              # SAF fonksiyonlar + testleri (UI/DB bağımsız)
│  │  ├─ dates.ts          # dkey, addDays, week helpers
│  │  ├─ habits.ts         # isScheduled, isDone, streak, bestStreak, rate30, dayRatio, consistency
│  │  ├─ quits.ts          # quitMetrics, seals, avoided, resisted7d, whenToTimestamp, quitCost
│  │  └─ *.test.ts
│  ├─ db/
│  │  ├─ migrations/       # 001_init.sql, ...
│  │  ├─ client.ts         # plugin-sql bağlantısı
│  │  └─ repositories/     # habitsRepo, logsRepo, quitsRepo, cravingsRepo, journalRepo, settingsRepo
│  ├─ store/               # Zustand store'lar (repo'ları çağırır)
│  ├─ lib/platform.ts      # dosya kaydet/aç, bildirim, tray köprüsü (Tauri API'leri tek yerde)
│  └─ styles/index.css
├─ src-tauri/              # Rust tarafı, tray, plugin kayıtları, capabilities
└─ tailwind.config.ts
```

## Veri modeli (SQLite)

```sql
habits(id TEXT PK, name TEXT, icon TEXT, color TEXT CHECK(color IN ('azure','terracotta','gold','ink')),
       type TEXT CHECK(type IN ('check','count')), target REAL, unit TEXT, step REAL,
       days TEXT,            -- JSON array, JS getDay(): 0=Pazar ... 6=Cumartesi
       created TEXT,         -- 'YYYY-MM-DD'
       sort INTEGER, archived INTEGER DEFAULT 0)

habit_logs(habit_id TEXT, date TEXT, value REAL, PRIMARY KEY(habit_id, date))

quits(id TEXT PK, name TEXT, icon TEXT, start_ts INTEGER,   -- son kullanım (ms)
      cost_per_day REAL, units_per_day REAL, unit TEXT, reason TEXT,
      health TEXT,            -- 'smoke' | ''
      pack_price REAL NULL, pack_size INTEGER NULL,
      best_ms INTEGER DEFAULT 0, sort INTEGER)

cravings(id INTEGER PK, quit_id TEXT, ts INTEGER, intensity INTEGER, trigger TEXT, resisted INTEGER)
relapses(id INTEGER PK, quit_id TEXT, ts INTEGER, streak_ms INTEGER, note TEXT)
journal_entries(date TEXT PK, mood INTEGER, text TEXT)
settings(key TEXT PK, value TEXT)   -- currency ('zł'), last_backup, sample_loaded ...
```

Yedek dosyası formatı, `aura-design.html` içindeki JSON state ile **aynı** olmalı (`{ v, cur, habits, logs, quits, journal, lastBackup }`). Böylece web prototipinden alınan yedek masaüstüne yüklenebilir.

## Kurallar (AI için)

1. **Tasarım referansına sadık kal.** Renk token'ları, font boyutları, border/radius, kart yapısı ve animasyonlar `aura-design.html` ile aynı olmalı. Yeni görsel stil icat etme.
2. **UI dili Türkçe, kısa ve sade.** Latince/süs etiketler, gereksiz alt başlıklar, alıntılar ekleme. Sabit terimler: *Bugün, Alışkanlıklar, Perhiz, Takvim, Günlük, Ayarlar, Günü Mühürle, Dürtü geldi, Direndim, Kaydım*.
3. **Kod, değişken ve commit mesajları İngilizce.**
4. **Domain mantığı saf fonksiyon** olacak (`src/domain`). React ve DB'den bağımsız, Vitest ile test edilecek. Hesaplamaları tasarım dosyasındaki fonksiyonlardan (`hStreak`, `hBest`, `consistency`, `qm`, `seal`, `whenToTs`, `quitCost` …) birebir port et.
5. Tauri API çağrıları sadece `src/lib/platform.ts` ve `src/db` içinde olur. Component'ler Tauri'yi doğrudan import etmez.
6. Listede olmayan yeni bir dependency eklemeden önce sor.
7. Her faz sonunda: `pnpm lint`, `pnpm test`, `pnpm tauri dev` çalışır durumda olmalı. Faz bitince dur, özet ver, onay bekle.
8. `prefers-reduced-motion` desteklenmeli. Klavye focus görünür olmalı.
9. Sağlıkla ilgili metinler (sigara iyileşme takvimi) tasarımdaki gibi kalır, yeni tıbbi iddia eklenmez.

## Fazlar

### Faz 0 — Kurulum
- Tauri v2 + React + TS + Vite projesi (`pnpm create tauri-app`).
- Tailwind v3.4 kur. Tasarımdaki `colors`, `fontSize`, `borderRadius` token'larını `tailwind.config.ts`'e taşı.
- Open Sans ve Material Symbols'ı yerel yükle.
- ESLint, Prettier, Vitest ayarla. Git init.
- **Kabul:** Boş pencere, header (Aura logosu + tarih + "Günü Mühürle") ve sidebar tasarımdaki gibi görünüyor.

### Faz 1 — Domain katmanı
- `src/domain` fonksiyonlarını port et. Tipleri tanımla (`Habit`, `HabitLog`, `Quit`, `Craving`, `Relapse`, `JournalEntry`).
- Unit testler: streak (planlanmamış günleri atlama, bugün henüz yapılmadıysa dünden sayma), consistency (%75 eşiği), mühür ilerlemesi, tasarruf, `whenToTs` seçenekleri, paket fiyatından günlük maliyet.
- **Kabul:** Testler geçiyor, coverage domain için %90+.

### Faz 2 — UI (in-memory veri)
- Tasarımdaki seed verisiyle Zustand store'u doldur.
- Ekranlar: Bugün, Alışkanlıklar, Perhiz, Takvim, Günlük, Ayarlar.
- Modal'lar: alışkanlık formu, perhiz preset seçici + form (zaman chip'leri, paket hesabı, aylık önizleme), "Dürtü geldi" modalı (kutu nefesi animasyonu, şiddet, sebep, Direndim/Kaydım).
- Animasyonlar: view geçişi, progress bar dolması, tamamlama pop efekti, ring ve mühür animasyonu, modal girişi.
- **Kabul:** Tasarım dosyasıyla yan yana açıldığında görünüm ve davranış aynı.

### Faz 3 — SQLite kalıcılık
- Migration `001_init.sql`. Repository katmanı. Store'lar repo üzerinden okur/yazar.
- İlk açılışta boş DB ise "Örnek veri yükle / Temiz başla" seçeneği.
- Canlı sayaçlar (perhiz saati) her saniye güncellenir, DB'ye yazmaz.
- **Kabul:** Uygulama kapatılıp açıldığında tüm veri duruyor.

### Faz 4 — Yedekleme
- "Yedeği indir": `dialog.save` + `fs.writeTextFile`, dosya adı `aura-yedek-YYYY-MM-DD.json`.
- "Yedekten yükle": `dialog.open`, doğrulama, onay modalı, DB'ye transaction ile yaz.
- Opsiyonel: haftalık otomatik yedek (app data klasörüne, son 5 dosya).
- **Kabul:** Web prototipinden indirilen yedek masaüstüne sorunsuz yükleniyor.

### Faz 5 — Masaüstü özellikleri
- **Tray:** pencere kapanınca tray'e küçül. Tray menüsü: aktif perhizlerin süresi, "Dürtü geldi", "Aç", "Çıkış".
- **Bildirimler:** Ayarlar'dan açılıp kapanan günlük hatırlatma saati (ör. 21:00'de tamamlanmamış alışkanlıklar). Mühür kazanıldığında bildirim.
- **Global shortcut:** `Ctrl+Shift+A` ile küçük hızlı kayıt penceresi.
- **Autostart** (Ayarlar'da toggle) ve **window-state** (pencere boyutu/konumu hatırlanır).
- **Kabul:** Hepsi Windows'ta çalışıyor.

### Faz 6 — Cilalama
- Klavye kısayolları (1–5 ile sekmeler, `N` yeni alışkanlık).
- Boş durumlar, hata mesajları, erişilebilirlik kontrolü.
- Alışkanlıkları sürükle-bırak sıralama, arşivleme.
- Opsiyonel: koyu tema (token bazlı).

### Faz 7 — Paketleme
- Uygulama ikonu, isim, versiyon.
- Windows installer (NSIS/MSI), macOS `.dmg`.
- Sonra: `tauri-plugin-updater` ile otomatik güncelleme.

## Sonraki fikirler (şimdilik kapsam dışı)
- AI özeti: haftalık alışkanlık/dürtü analizi ve öneriler.
- Mobil (React Native) ile senkronizasyon.
