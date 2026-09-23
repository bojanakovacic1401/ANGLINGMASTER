# Korak 10 — frontend ↔ backend integracija

Ovaj dokument opisuje trenutno povezivanje klijenta sa postojećim API-jem.

## Povezano

- Auth: register, login, refresh, logout, `/auth/me`
- Nalog: profil i moje porudžbine
- Katalog: list, search, category, detalj proizvoda
- Slike: light/dark/shared galerija iz `/products/:id/images`
- Kategorije: više kategorija po proizvodu
- Varijante: `productId + optional variantId`, sa zasebnim SKU/cenom/lagerom
- Korpa: čuva `productId + variantId + quantity` i pri prikazu ponovo učitava aktuelnu cenu/lager sa API-ja
- Checkout: `/orders` + `Idempotency-Key`
- Dostava pouzećem: Pošta Srbije CC obračun prema težini, vrednosti i otkupnom iznosu
- Kartice: backend ima `/payments/orders/:orderId/checkout` i server-side proveru rezultata; trenutni storefront checkout ipak šalje `cash`
- Admin: dashboard, proizvodi, kategorije, varijante, korisnici, porudžbine, plaćanja, isporuke, audit i upload slika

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

Backend mora imati `CLIENT_ORIGIN=http://localhost:5173` (ili stvarni frontend origin) zato što auth koristi HTTP-only cookies i CORS credentials. CORS mora dozvoliti i `PUT`, pošto admin menja kompletan skup kategorija preko `PUT /products/:id/categories`.

## Hemi Head

CSS je podešen da učita:

- `/fonts/HemiHead-Bold.otf`
- `/fonts/HemiHead-BoldItalic.otf`

Lokalno licencirane font fajlove kopiraj u `client/public/fonts/` pre pokretanja/build-a.

## Varijante / arome

Varijante su implementirane u bazi (`product_variants`), API-ju i checkout-u. Klijent šalje `variantId` kada je dodatna varijanta izabrana; bez `variantId` backend koristi osnovni SKU/cenu/lager proizvoda.

## Dostava

Za trenutni storefront tok (`cash + delivery`) backend računa Pošta Srbije CC cenu. Nema više fiksnog pravila „350 RSD / besplatno preko 5.000 RSD“. Store pickup je na backendu 0 RSD, ali trenutni storefront checkout šalje `delivery`.
