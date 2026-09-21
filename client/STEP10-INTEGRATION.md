# Korak 10 — frontend ↔ postojeći backend

Ovaj paket sadrži samo `client/`. Backend i SQL nisu menjani.

## Povezano

- Auth: register, login, refresh, logout, `/auth/me`
- Nalog: profil i moje porudžbine
- Katalog: list, search, category, detalj proizvoda
- Slike: galerija iz `/products/:id/images`
- Korpa: čuva stvarne numeric `productId` vrednosti i pri prikazu ponovo učitava cenu/lager sa API-ja
- Checkout: `/orders` + `Idempotency-Key`
- Dostava: 350 RSD ispod 5.000 RSD, 0 RSD od 5.000 RSD naviše, preuzimanje 0 RSD
- Kartice: `/payments/orders/:orderId/checkout` i server-side provera rezultata
- Admin: dashboard, proizvodi, korisnici, porudžbine, plaćanja, isporuke, audit i upload slika

## Pokretanje

```bash
cp .env.example .env
npm install
npm run dev
```

`.env` podrazumevano koristi:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Backend mora imati `CLIENT_ORIGIN=http://localhost:5173` (ili stvarni frontend origin) zato što auth koristi HTTP-only cookies i CORS credentials.

## Hemi Head

CSS je podešen da učita:

- `/fonts/HemiHead-Bold.otf`
- `/fonts/HemiHead-BoldItalic.otf`

Svoje lokalno licencirane font fajlove kopiraj u `client/public/fonts/` pre pokretanja/build-a.

## Varijante / arome

Postojeći backend trenutno ima jedan SKU, cenu i lager po `productId`, a checkout prima samo `productId + quantity`. Zato ovaj korak ne izmišlja varijante koje baza ne može da sačuva. Za prave arome/veličine sa zasebnim lagerom potreban je backend/db model tipa `product_variants` i `variantId` u checkout-u.
