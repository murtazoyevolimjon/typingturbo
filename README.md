# Turbo Qurt

O'quv markazi uchun tez yozish o'yin-platformasi. Monkeytype uslubi, LAN'da internetsiz ishlaydi.

> Holat: yakka rejim, qurt va turbo, xonalar, lobbi, 30 kishigacha poyga, vaqt sinxroni, Chiniqmoq, g'oliblar shohsupasi (toj va konfetti), zaif harflar mashqi va natija rasmi tayyor. Replay va soya qurt keyingi bosqichlarda.

## Markazda musobaqa o'tkazish

1. O'qituvchi kompyuterida `npm install && npm start`. Konsolda `O'quvchilar uchun: http://192.168.x.x:3000` chiqadi.
2. O'qituvchi sahifani oching, yuqoridagi **ko'p o'yinchi** tugmasini bosing, ismingizni yozing va rolni tanlang:
   - **men ham o'ynayman** — boshqa o'yinchilar kabi faqat o'z qurtingizni ko'rasiz;
   - **faqat boshqaraman (kuzatuvchi)** — proyektorda poyga paytida hamma qurtni jonli ko'rasiz, poygani boshlaysiz va to'xtatasiz (`Esc`).
3. Lobbida 4 xonali kod va havola chiqadi. O'quvchilar havolani ochadi yoki asosiy sahifada kodni kiritadi (faqat ism kerak, ro'yxatdan o'tish yo'q). Maksimum 30 o'yinchi, 31-chisiga "Xona to'ldi" chiqadi.
4. Host vaqtni (⚙ bilan `90`, `2m`, `1m30s` ham), matn turi va tilini, punctuation/numbers, g'olibni aniqlash qoidasini va minimal aniqlikni (standart 80%) sozlaydi, so'ng **boshlash** ni bosadi. 3-2-1 sanog'idan keyin hamma bir vaqtda boshlaydi va bir xil matn oladi.
5. Poyga davomida o'yinchi faqat o'z qurtini ko'radi. Vaqt tugagach natijalar hammaga birdan ochiladi. **qayta o'ynash** yangi matn bilan shu guruhni qayta boshlaydi.
6. Natijalar tepasida **g'oliblar shohsupasi** chiqadi: avval 3-o'rin, keyin 2-o'rin, oxirida 1-o'rin; boshiga toj tushadi va konfetti yog'adi (Sozlamalarda tovush yoqilgan bo'lsa, g'alaba ohangi ham). Aniqligi pastlar shohsupaga chiqmaydi. O'rin olgan har bir o'quvchi **Natija rasmi** tugmasi bilan o'z natijasini rasm qilib oladi.

**Bexosdan chiqishdan himoya:** o'qituvchi (xona boshlig'i) chap menyudagi Mashq yoki Chiniqmoqni, logotipni, "Mashqqa qaytish" yoki "Xonadan chiqish"ni bossa, avval **Rostdan chiqasizmi?** deb so'raladi. Poyga paytida chiqmoqchi bo'lgan o'quvchidan ham so'raladi. Standart tanlov "Qolish": tasodifiy Enter, probel yoki Esc hech narsani yopmaydi.

Boshqa kompyuterlar ochilmasa, Windows xavfsizlik devori 3000-portni to'sayotgan bo'lishi mumkin. Node.js uchun "Private networks" ga ruxsat bering. Hamma qurilma bir xil tarmoqda bo'lishi kerak.

**Uzilish:** o'yinchining internet/Wi-Fi uzilsa, u yozishda davom etadi, ulanish qaytgach natijasi yuboriladi (boshqalarning poygasi to'xtamaydi). O'yinchi sahifani yangilasa, shu poygaga qaytadi va qolgan vaqtda yozadi, lekin yangilashdan oldin yozgani hisobga olinmaydi. Yangi o'quvchi poyga tugaguncha kira olmaydi. Bir o'quvchi ikkinchi oynada ochsa (tabni nusxalasa), yangi oyna ishlaydi, eskisi uziladi.

**Host uzilsa:** `npm start` rejimida 10 soniyadan keyin boshqaruv keyingi o'yinchiga o'tadi. Vercel rejimida xona o'qituvchining brauzerida, shuning uchun u sahifani yopsa yoki yangilasa xona yopiladi.

## Qurt va poyga sahnasi

- **Qahramonni tanlash:** birinchi kirishda 8 ta qahramondan biri tanlanadi (Quyosh, Chaqmoq, Zumrad, Lola, Binafsha, Tun, Alanga, Oltin). Keyin yuqori o'ngdagi ism chipi yoki qurt ustidagi ism orqali almashtiriladi. Xonada qurt lobbida ham almashtiriladi va hamma qurtlar o'z qahramoni bilan ko'rinadi. Qahramonlar `public/js/worm/skins.js` da, yangisini qo'shish uchun bitta qator yetadi.
- **Shapkalar:** qahramonni tanlagach 11 xil shapka tanlanadi (kepka, qishki shapka, silindr, sehrgar, toj, kovboy, bayram, kaska, bandana, oshpaz, bitiruvchi). Yoki qahramonning asl shapkasi qoladi, yoki shapkasiz. Shapka xonada boshqa o'yinchilarga ham ko'rinadi (tarmoqda `id:shapka` ko'rinishida yuboriladi). Shapkalar `public/js/worm/hats.js` da.
- To'g'ri yozilgan harflar qurtni oldinga siljitadi. Qurt ustida ism turadi (ismni bosib o'zgartiring).
- **Turbo:** ketma-ket 5 ta xatosiz so'z (tuzatilgan xato ham hisobga olinadi). Qurt tezroq siljiydi, iz yorqinlashadi, ism yonadi.
- **Xato:** qurt titraydi va sekinlashadi, turbo uziladi. Yozish to'xtamaydi.
- `time` rejimida trassada hamma uchun bir xil 40 WPM maqsad chizig'i bor (`public/js/worm/scale.js` dagi `TARGET_WPM`). Marra — vaqt tugashi. Boshqa rejimlarda marra — matn oxiri.
- `/demo.html` — 10 ta qurtli poyga sahnasi namunasi (chap paneldan olib tashlangan, manzili orqali ochiladi; keyin natijalar replay'i shu sahnada bo'ladi).

## Chiniqmoq (barmoqlarni to'g'ri qo'yishni o'rganish)

Chap paneldagi **Chiniqmoq** bo'limi uch qismdan iborat. Hammasida ekrandagi klaviatura va ikki qo'l bor, har bir barmoq o'z rangida.

- **Xarita:** barmoqni yoki tugmani bosing, qaysi barmoq qaysi tugmalarni bosishi (harf, son, belgi) ko'rinadi.
- **Darslar** (20 dars, barmoq-barmoq): harflar (F J, D K, S L, A ;, keyin yuqori va pastki qatorlar), sonlar (4 5, 6 7, 3 8, 2 9, 1 0), belgilar (katta harflar va Shift, tinish belgilari, apostrof `o'` `g'`, `! ? : " ( )`, aralash). Yangi barmoqlar avval ko'rsatiladi, keyin qurtingiz xodalardan sakraydi: to'g'ri tugma bosilsa keyingi xodaga o'tadi, xato bosilsa joyida qoladi.
- **Sinov:** ekranda bitta barmoq yonadi, uning tugmalaridan birini bosasiz (12 savol). Tugma ranglari javobni ko'rsatmaydi.

**Ko'rsatma xiralashadi:** birinchi darslarda klaviatura, qo'llar va yozuv to'liq ko'rinadi, keyin xira bo'ladi, oxirgi darslarda butunlay yashirinadi (sezib yozasiz). Yashirin darsda xato bosilsa, to'g'ri tugma qisqa vaqt ko'rsatiladi.

Aniqlik 90% dan yuqori bo'lsa dars o'tilgan (95% — 2, 99% — 3 yulduz). Natijalar brauzerda (`tq.train`) saqlanadi. Darslar lotin QWERTY klaviaturasi uchun. Darslar ro'yxati va mashq yaratish — `public/js/engine/lessons.js`, barmoqlar xaritasi — `engine/fingers.js`, mashq hisobi — `engine/drill.js`, xodalar sahnasi — `ui/logscene.js`.

**Xato harflar mashqi:** Mashq natijasidagi **Xato harflarni mashq qilish** tugmasi eng ko'p xato qilingan tugmalardan (5 tagacha) shaxsiy mashq tuzadi: har biri barmoqning asosiy tugmasi bilan almashib keladi (`frfr`, `l.l.`) va shu tugmali so'zlar aralashadi. Lotin harflarida klaviatura va qo'llar ko'rsatiladi, ruscha harflar klaviaturasiz mashq qilinadi. `Tab` — shu mashq qaytadan, `Enter` — yangisi, `Esc` — natijaga qaytish. Darslar yulduzlariga ta'sir qilmaydi.

## Natija rasmi

Mashq natijasida va musobaqada o'rin olgan o'yinchida **Natija rasmi** tugmasi bor: qurt, ism, tezlik, aniqlik va o'rin tushirilgan 1080×1080 rasm. **Yuklab olish** hamma joyda ishlaydi; **Nusxalash** (Telegram'da `Ctrl+V`) faqat `https` saytda yoki `localhost` da chiqadi, `npm start` bilan `http://192.168...` orqali kirgan o'quvchida bu tugma bo'lmaydi.

O'quv markazingiz nomi rasm tepasida chiqishi uchun `public/js/config.js` dagi `CENTER_NAME` ga yozing.

## Ishga tushirish

```
npm install
npm start
```

Konsolda manzillar chiqadi:

```
Shu kompyuterda:   http://localhost:3000
O'quvchilar uchun: http://192.168.x.x:3000
```

Sahifani `index.html` fayliga ikki marta bosib ochish ishlamaydi (brauzer ES modullarni `file://` dan bloklaydi). Doim `npm start` orqali oching. "Port 3000 band" chiqsa, dastur allaqachon ishlab turgan bo'lishi mumkin; boshqa portda ochish (PowerShell): `$env:PORT=3001; npm start`.

## Internetda joylash (Vercel)

Vercel'da hamma narsa, jumladan **musobaqa ham**, ishlaydi. Qo'shimcha sozlash kerak emas (`vercel.json` tayyor).

Vercel WebSocket serverini qo'llamaydi, shuning uchun u yerda **xona uni ochgan o'qituvchining brauzerida** ishlaydi, o'quvchilar unga to'g'ridan-to'g'ri (WebRTC) ulanadi. Qurilmalar bir-birini topishi uchun [PeerJS](https://peerjs.com) ning bepul xizmati ishlatiladi; to'g'ridan ulanib bo'lmasa, ma'lumot uning TURN serveri orqali o'tadi.

**Darsda bilish kerak:**
- O'qituvchi xona ochgan sahifani musobaqa tugaguncha **yopmasin va yangilamasin** (xona o'sha yerda). Noutbuk uxlab qolmasin.
- Internet kerak. Ba'zi tarmoqlar (qattiq firewall) ulanishni to'sishi mumkin: darsdan oldin ikkita qurilma bilan sinab ko'ring. Ishlamasa boshqa Wi-Fi yoki lokal rejimni (`npm start`) ishlating.
- PeerJS xizmati bepul va kafolatsiz. Bitta internet manzilidan (maktabda hamma o'quvchi odatda bitta manzildan chiqadi) qisqa vaqtda juda ko'p ulanish bo'lsa, u vaqtincha rad etadi (HTTP 429). Bir necha soat ichida yuzlab sinov ulanishidan keyin shunday bo'ldi va blok qariyb bir soatga qo'yildi. Aniq chegara e'lon qilinmagan. Dastur qisqa uzilishda o'zi 2 marta qayta urinadi; baribir ulanmasa, sahifani ketma-ket yangilayvermang, lokal rejimga o'ting.
- Muhim musobaqa uchun lokal rejim (`npm start`) eng ishonchlisi: unda PeerJS ishlatilmaydi.

**Lokal rejim (`npm start`)** avvalgidek ishlaydi: xona o'qituvchi kompyuteridagi Node serverida, internet shart emas.

## O'z serveringiz (Render, ixtiyoriy)

O'z serveringiz bo'lsa, internetdagi musobaqa PeerJS'ga bog'liq bo'lmaydi: xona o'qituvchi brauzerida emas, serverda turadi. Sayt Vercel'da qoladi.

1. Oxirgi kod GitHub'da bo'lsin (`render.yaml` shu repo ichida).
2. https://dashboard.render.com da hisob oching (GitHub bilan kirish qulay).
3. **New > Blueprint** → `typingturbo` repo yonidagi **Connect** → Blueprint nomi va `main` branch → **Deploy Blueprint**. `render.yaml` Frankfurt serveri, bepul tarif va Node 24 ni belgilaydi (server joyini keyin o'zgartirib bo'lmaydi).
4. Deploy tugagach servis manzilini oching (`https://….onrender.com`) — sayt ochilsa, server tayyor.
5. Shu manzilni `public/index.html` dagi `<meta name="tq-server" content="">` ichiga yozing va GitHub'ga push qiling. Vercel saytida xona ochilganda "sahifani yopmang" eslatmasi chiqmasa, server ishlayapti.

`npm start` (lokal rejim) bundan o'zgarmaydi: lokal manzildan ochilgan sahifa doim o'z serveridan foydalanadi.

**Bepul tarif cheklovlari** (Render hujjati bo'yicha):
- 15 daqiqa hech narsa kelmasa server uxlaydi; uyg'onishi taxminan 1 daqiqa. Sayt ochilishi bilanoq ilova uni uyg'otadi va kutish xabarini ko'rsatadi. Ochiq xona (o'yinchilar ulangan) uni uyg'oq ushlab turadi.
- Render bepul serverni istalgan payt qayta ishga tushirishi mumkin, xonalar esa xotirada turadi, shunda ochiq xona yo'qoladi.
- Dars paytida GitHub'ga push qilmang: server qayta joylanadi va ulanganlar uziladi.
## Klaviatura

| Tugma | Amal |
|---|---|
| `Tab` | shu matnni qayta boshlash |
| `Enter` | yangi matn |
| `Esc` | to'xtatish (natija saqlanmaydi) |
| `Ctrl+Backspace` | so'zni o'chirish |

Vaqt birinchi harf bosilganda boshlanadi. Chap pastdagi **Sozlamalar** tugmasi matn tili, mavzu, matn o'lchami va tovushni ochadi (istalgan bo'limdan, xona kutish zalidan ham). «Boshqa» tugmasi vaqtni o'zingiz kiritishga imkon beradi: `90`, `2m`, `1m30s` (5 soniya – 10 daqiqa).

## Matnlar

`public/data/` papkasidagi JSON fayllar. Yangi so'z yoki maqol qo'shish uchun faylni tahrirlang va sahifani yangilang. Yangi til qo'shish uchun fayllar yarating va `public/data/meta.json` ga qator qo'shing. `npm test` takroriy so'zlarni va noto'g'ri formatni tekshiradi.

## Tuzilma

```
public/js/engine/   hisob-kitob (DOM'siz, testlanadi): typing, stats, textgen, timeparse, normalize, keys, fingers, lessons
public/js/ui/       panellar, sozlamalar oynasi, Chiniqmoq (train, keyboard), matn ko'rinishi, modal, natija, grafik, tovush,
                    g'oliblar shohsupasi (podium, confetti), natija rasmi (card)
public/js/worm/     qurt, trassa va masshtab
public/js/rooms/    ko'p o'yinchi: net (WebSocket yoki brauzerlararo p2p + soat sinxroni), race, rooms (ekranlar), leave (chiqishni tasdiqlash)
public/js/config.js natija rasmidagi o'quv markazi nomi va sayt manzili
public/css/         main.css, themes.css (yangi mavzu — bitta blok)
server/             Node: statik fayllar va WebSocket
public/js/host/     xona mantig'i (rooms, winner, protokol, matn) - Node serveri va brauzerdagi xona egasi uchun umumiy
public/data/        matnlar (JSON)
test/               unit testlar (npm test)
```

## Sozlamalar

Natija darajalari `public/js/engine/stats.js` dagi `LEVELS` da (Boshlovchi < 30, O'rta 30–49, Tez 50–79, Usta 80+ WPM). Rekordlar va sozlamalar brauzerning localStorage'ida saqlanadi.
