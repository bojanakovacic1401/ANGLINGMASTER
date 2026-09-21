# Angling Master frontend — Step 10

Ovaj paket sadrži samo `client/`. Backend nije menjan.

## Pokretanje

```bash
cp .env.example .env
npm install
npm run dev
```

Default frontend: `http://localhost:5173`
Default API: `http://localhost:5000/api`

Backend `CLIENT_ORIGIN` mora da dozvoli frontend origin (npr. `http://localhost:5173`) zato što autentikacija koristi HTTP-only cookie-je i `withCredentials`.

## Šta je povezano sa backendom

- auth: login / register / refresh / logout / me
- public katalog: list, search, category, product details
- product images: cover + gallery iz `/products/:id/images`
- cart: čuva samo realne numeric `productId` vrednosti
- checkout: kreira `/orders` sa `Idempotency-Key`
- shipping: backend pravilo 350 RSD, besplatno od 5.000 RSD, store pickup 0 RSD
- card checkout: `/payments/orders/:orderId/checkout`, redirect ili form-post instrukcija procesora
- payment result: proverava server-side payment status
- account: profile + moje porudžbine
- admin: dashboard, products, users, orders, payments, shipments, audit logs, product image upload

## Važno — varijante / arome

Trenutni backend model proizvoda ima jedan `product_id`, jedan `sku`, jednu cenu i jedan lager. Checkout prima samo `productId` i `quantity`.

Zato Step 10 namerno NE prikazuje izmišljene arome ili veličine. Prave varijante zahtevaju backend/db proširenje (npr. `product_variants`) i checkout koji prima `variantId`. Dok to ne postoji, svaki SKU treba unositi kao stvaran proizvod ako mora imati zasebnu cenu/lager.

## Slike

Kupac vidi slike iz tvoje baze/storage API-ja. Admin već može da kreira proizvod i potom uploaduje više slika. To znači da finalni frontend ne zavisi od starog WordPress sajta.
