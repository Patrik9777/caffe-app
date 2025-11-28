# ☕ Magyarország Legolcsóbb Kávéi

A modern webalkalmazás, amely valós időben követi Magyarország legolcsóbb kávéit több nyílt adatbázisból és árösszehasonlító oldalról.

## 🚀 Funkciók

- **Valós idejű árkövetés**: Automatikus lekérés több forrásból
- **Több bolt összehasonlítása**: Tesco, Ár.hu és Open Prices API
- **Modern UI**: Reszponzív, kávé témájú felhasználói felület
- **Gyorsítótárazás**: 1 órás cache az API hívások csökkentésére
- **Duplikátum szűrés**: Ugyanaz a termék nem jelenik meg többször

## 📋 Rendszerkövetelmények

- Node.js 14+
- npm vagy yarn
- Internetkapcsolat

## 🔧 Telepítés

### 1. Projekt klónozása és függőségek telepítése

```bash
cd C:\Users\ASUS\CascadeProjects\coffee-iot-app
npm install
```

### 2. Szerver indítása

```bash
npm start
```

A szerver a `http://localhost:3001` címen fog futni.

### 3. Webalkalmazás megnyitása

Nyissa meg a böngészőjében:
```
http://localhost:3001
```


## 🌐 API Végpontok

### Kávé adatok lekérése

```http
GET /api/cheapest-coffees
```

**Válasz:**
```json
{
  "success": true,
  "data": [
    {
      "name": "Kávé márka",
      "price": 1500,
      "brand": "Márka",
      "source": "Tesco"
    }
  ]
}
```

## 📊 Adatforrások

- **Open Prices API**: https://prices.openfoodfacts.org/
  - Nyílt adatbázis az Open Food Facts-ből
  - Valós idejű árak Magyarországról
  
- **Ár.hu**: https://ar.hu/
  - Magyar árösszehasonlító oldal
  - Több ezer termék ára
  
- **Tesco Online**: https://www.tesco.hu/
  - Tesco specifikus termékek és árai

## 🛠️ Fejlesztés

### Fejlesztői mód (auto-reload)

```bash
npm run dev
```

### Projekt struktúra

```
coffee-iot-app/
├── server.js              # Express szerver
├── public/
│   └── index.html         # Webalkalmazás
├── package.json           # Node.js függőségek
├── .env                   # Környezeti változók
└── README.md              # Ez a fájl
```

## 🐛 Hibaelhárítás

### Kávé adatok nem töltődnek be

1. Ellenőrizze az internet kapcsolatot
2. Nézze meg a szerver naplóit (konzol)
3. Az API-k lehetnek átmenetileg offline
4. Próbáljon meg frissíteni az oldalt (F5)

### Szerver nem indul el

1. Ellenőrizze, hogy a Node.js telepítve van-e
2. Futtassa a `npm install` parancsot
3. Ellenőrizze, hogy a 3001-es port szabad-e

## 📝 Licencia

MIT License

## 👨‍💻 Szerző

Készült a Cascade AI asszisztenssel

## 🤝 Támogatás

Kérdések vagy problémák esetén nyisson meg egy issue-t vagy forduljon az ügyfélszolgálathoz.
