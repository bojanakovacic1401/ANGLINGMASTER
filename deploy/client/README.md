# Angling Master Frontend — Korak 1

Ovo je frontend foundation dodat uz postojeći backend, bez menjanja `server/` i `db/` koda.

## Stack

- React + TypeScript + Vite
- React Router
- Tailwind CSS
- Axios
- Zustand (spreman za kasniji cart/auth state)
- React Hook Form + Zod (spremno za forme)
- Lucide icons

## Pokretanje

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Backend po postojećoj strukturi ostaje na `http://localhost:5000`, a frontend očekuje API bazu `http://localhost:5000/api`.

## Šta je urađeno

- feature-based folder struktura
- light/dark theme sa `localStorage` + system preference
- brand color tokens
- Hemi Head brand-font hook bez distribucije font fajla
- subtle honeycomb/hex pattern
- TopBar, Header, Footer, Container, PageHero
- logo iz dostavljenog asseta
- sve glavne rute kao foundation
- pravni footer i posebne legal rute
- Products placeholder layout bez finalnih slika
- nema "Akcija -20%" sekcije
- Axios klijent spreman za backend

## Sledeći korak

Korak 2: dovršiti global layout detalje i reusable UI elemente, zatim Korak 3 Home stranu po referentnim slikama.
