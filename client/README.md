# Angling Master frontend

React/Vite storefront i admin klijent za Angling Master API.

## Pokretanje

```bash
cp .env.example .env
npm install
npm run dev
```

Default frontend: `http://localhost:5173`  
Default API: `http://localhost:5000/api`

Backend `CLIENT_ORIGIN` mora da odgovara frontend origin-u (npr. `http://localhost:5173`) zato što autentikacija koristi HTTP-only cookie-je i `withCredentials`.

## Šta je povezano sa backendom

- auth: login / register / refresh / logout / me
- public katalog: list, search, category, product details
- product images: light/dark/shared cover + gallery iz `/products/:id/images`
- product categories: proizvod može pripadati većem broju kategorija; prva je primarna
- product variants: poseban SKU, cena, lager i opciono aroma / veličina / pakovanje
- cart: čuva `productId + variantId + quantity`
- checkout: kreira `/orders` sa `Idempotency-Key`
- shipping: trenutni storefront koristi dostavu pouzećem preko Pošte Srbije CC; cenu računa backend prema težini, vrednosti pošiljke i otkupnom iznosu
- store pickup: backend podržava preuzimanje sa cenom dostave 0 RSD, ali trenutni storefront checkout šalje `delivery`
- card payments: backend infrastruktura i payment rute postoje, ali trenutni storefront checkout šalje `cash`
- account: profil + moje porudžbine
- admin: dashboard, products, categories, variants, users, orders, payments, shipments, audit logs, product image upload

## Dostava

Za `cash + delivery` backend koristi `PostaCcShipping.ts`. Osnovna CC tarifa zavisi od ukupne težine porudžbine, a zatim se dodaju naknada za označenu vrednost i naknada za prenos otkupnog iznosa. Maksimalna podržana težina je 31,5 kg, a deklarisana vrednost za ovaj tok je ograničena na 50.000 RSD.

Frontend prikazuje isti obračun pre slanja porudžbine; konačna vrednost se ponovo računa i potvrđuje na backendu.

## Varijante / arome

Backend i baza podržavaju `product_variants`. Checkout prihvata opcioni `variantId`; kada je prosleđen, cena, SKU i lager se uzimaju sa izabrane varijante. Ako `variantId` nije prosleđen, koristi se osnovni proizvod.

Admin može da kreira, menja i deaktivira varijante preko `/products/:id/variants`.

## Slike

Kupac vidi slike iz baze/storage API-ja. Admin kreira upload intent, šalje sliku u storage i zatim finalizuje upload. Podrazumevani maksimalni upload je 8 MiB (`PRODUCT_IMAGE_MAX_BYTES=8388608`). Ako je API iza nginx-a, `client_max_body_size` mora biti najmanje toliko velik.
