# Korak 9 — Admin frontend

Ovaj korak menja samo `client/`.

## Admin rute

- `/admin` — dashboard
- `/admin/proizvodi` — proizvodi, kreiranje, izmena, lager, aktivacija, slike
- `/admin/porudzbine`
- `/admin/korisnici`
- `/admin/placanja`
- `/admin/isporuke`
- `/admin/audit`

Admin guard proverava postojeći backend preko `GET /api/auth/me`; backend i dalje odlučuje da li je korisnik admin.

## Product API koji UI koristi

- `GET /api/admin/dashboard`
- `GET /api/admin/products`
- `POST /api/products`
- `PATCH /api/products/:id`
- `PATCH /api/products/:id/stock`
- `PATCH /api/admin/products/:productId/active`
- `GET /api/products/:id/images`
- `POST /api/products/:id/images/upload-intent`
- direktan presigned upload u storage
- `POST /api/products/:id/images/finalize`
- `DELETE /api/products/:id/images/:imageId`

## AM slike sa starog sajta

`src/features/admin/amSourceImages.ts` sadrži samo ručno proverene Angling Master own-brand fotografije sa `anglingmaster.rs`. Treće strane nisu ubačene u ovu listu.

Trenutno frontend može da ih prikaže direktno sa postojećeg sajta. Za produkciju ih treba migrirati u storage koji je već predviđen backendom, da novi shop ne zavisi od starog WordPress URL-a.

## Varijante

Frontend već može da bira aromu/veličinu, ali postojeći backend model proizvoda ima jedan SKU/cenu/lager po proizvodu. Persistiranje varijanti je planirano za sledeći korak kroz `product_variants` tabelu + API.
