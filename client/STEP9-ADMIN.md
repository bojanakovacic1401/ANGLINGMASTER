# Korak 9 — Admin frontend

Ovaj dokument opisuje trenutno stanje admin frontenda i API-ja koji koristi.

## Admin rute

- `/admin` — dashboard
- `/admin/proizvodi` — proizvodi, kategorije, varijante, lager, aktivacija i slike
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
- `PUT /api/products/:id/categories`
- `POST /api/products/:id/variants`
- `PATCH /api/products/:id/variants/:variantId`
- `DELETE /api/products/:id/variants/:variantId`
- `PATCH /api/admin/products/:productId/active`
- `GET /api/products/:id/images`
- `POST /api/products/:id/images/upload-intent`
- direktan upload u storage (presigned S3 ili lokalni raw upload)
- `POST /api/products/:id/images/finalize`
- `PATCH /api/products/:id/images/:imageId`
- `DELETE /api/products/:id/images/:imageId`

## Varijante

Varijante su implementirane end-to-end. Svaka varijanta može imati poseban SKU, cenu, lager, redosled prikaza i opciona polja za aromu, veličinu i pakovanje. Checkout prosleđuje `variantId` kada kupac izabere varijantu, a backend zaključava i proverava odgovarajući lager u transakciji.

Osnovni proizvod i dalje može da se kupi bez `variantId`, čak i kada dodatne varijante postoje.

## Kategorije

Jedan proizvod može pripadati većem broju kategorija. `PUT /api/products/:id/categories` postavlja kompletan skup kategorija proizvoda; prva kategorija se tretira kao primarna i sinhronizuje sa legacy `product.product_category` poljem.

## Slike

Admin koristi storage API za upload i finalizaciju slika. Podrazumevani limit aplikacije je 8 MiB, pa reverse proxy mora imati najmanje isti body limit.
