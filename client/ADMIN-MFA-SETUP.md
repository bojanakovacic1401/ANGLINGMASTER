# Admin MFA setup

Backend zahteva MFA za svaki admin API poziv. Frontend sada sprečava da admin panel otvara stranice koje bi vratile `Admin MFA is required.` i umesto toga vodi na `/nalog/detalji?mfa=required`.

Koraci:

1. Prijavi se admin emailom i lozinkom.
2. Ako MFA nije uključen, bićeš automatski prebačen na **Detalji naloga → Dvofaktorska zaštita (MFA)**.
3. Unesi trenutnu lozinku i klikni **Uključi MFA**.
4. Dodaj prikazani secret / `otpauth` nalog u Google Authenticator, Microsoft Authenticator, 1Password ili drugu TOTP aplikaciju.
5. Unesi 6-cifreni kod i klikni **Potvrdi MFA**.
6. Sačuvaj recovery kodove.
7. Prijavi se ponovo. Login će tada tražiti 6-cifreni MFA kod i nakon uspešne prijave otvoriće `/admin`.

Ako se admin nalog i dalje prikazuje kao da nema MFA nakon potvrde, odjavi se i prijavi ponovo da backend izda novu sesiju/JWT sa ažuriranim `mfaEnabled` stanjem.
