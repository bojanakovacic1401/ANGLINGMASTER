# Prvi admin nalog

Backend nema podrazumevani admin email/lozinku. Registracija uvek pravi `role = user`.

## 1. Registruj nalog

Otvori `/registracija` i napravi svoj nalog.

## 2. Potvrdi email

Klikni verification link iz emaila. Frontend sada ima `/verify-email?token=...` stranicu koja taj token šalje backendu.

## 3. Uključi MFA

Prijavi se kao običan korisnik i idi na:

`/nalog/detalji`

U sekciji **Dvofaktorska zaštita (MFA)**:
- potvrdi trenutnu lozinku,
- dodaj secret u Google Authenticator / Microsoft Authenticator / 1Password ili drugu TOTP aplikaciju,
- unesi 6-cifreni kod,
- sačuvaj recovery kodove.

Backend će nakon potvrde MFA odjaviti trenutnu sesiju. To je očekivano.

## 4. Jednokratno postavi ulogu prvog admina u MySQL-u

Pokreni nad svojom AnglingMaster bazom:

```sql
UPDATE users
SET role = 'admin'
WHERE email = 'TVOJ_EMAIL'
  AND email_verified_at IS NOT NULL
  AND mfa_enabled = TRUE
  AND is_active = TRUE;
```

Provera:

```sql
SELECT user_id, email, role, email_verified_at, mfa_enabled, is_active
FROM users
WHERE email = 'TVOJ_EMAIL';
```

Treba da vidiš `role = admin`, `mfa_enabled = 1`, `is_active = 1`.

## 5. Prijavi se ponovo

Otvori `/prijava`, unesi email i lozinku. Kada backend zatraži drugi faktor, forma će prikazati dodatno polje za:
- 6-cifreni authenticator kod, ili
- recovery kod.

Posle uspešne prijave admin se automatski šalje na `/admin`.

Ovo ručno menjanje role je potrebno samo za **prvog** admina. Kasnije postojeći admin može upravljati ulogama kroz admin API/panel, uz bezbednosne provere backenda.
