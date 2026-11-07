# AnglingMaster — ispravke QA izveštaja AM-01–AM-23

Datum: 7. novembar 2026. Ovaj paket menja aplikaciju; testovi iz originalnog paketa od 4.300 slučajeva zadržavaju svoje provere.

## Osnova paketa

GitHub URL iz zahteva: https://github.com/bojanakovacic1401/ANGLINGMASTER . Pristup repozitorijumu iz ovog okruženja tražio je autentikaciju. Zbog toga je korišćen prethodno dostavljen `ANGLINGMASTER-main.zip`, čiji se SHA-256 poklapa sa izvorom navedenim u PDF-u:

```text
c00d537b3d5e1778afe0b17b81487c5ebe7ec19649322b7f708b301ab97c5821
```

Nije izvršen push, merge niti deploy. Ne tvrdi se da je trenutna GitHub grana identična ovoj osnovi. Mali Git patch proverava primenjivost pre upisa; kompletan ZIP može se otvoriti u odvojenom folderu.

## Primena preko Git-a

Sačuvaj patch van repozitorijuma, otvori PowerShell u root folderu projekta i sačuvaj postojeće lokalne izmene pre primene. Primer podrazumeva da je patch u roditeljskom folderu:

```powershell
git status --short
git switch -c fix/qa-report
git apply --check ../AnglingMaster_QA_fixes.patch
git apply ../AnglingMaster_QA_fixes.patch
```

Ako `--check` prijavi konflikt, tvoja kopija se razlikuje od osnove. Potrebno je spojiti izmene sa tom verzijom; nemoj nasilno prepisivati noviji kod. Nakon migracija i provera ispod, pregledaj `git diff` i napravi commit.

## Dve migracije za postojeću bazu

Prvo napravi rezervnu kopiju baze i zaustavi upis aplikacije tokom migracija. Zameni `DB_USER` i `AnglingMaster` stvarnim korisnikom i nazivom baze. Lozinka se unosi na upit; ne upisuje se u dokument.

```powershell
mysqldump -u DB_USER -p --single-transaction --result-file=anglingmaster-before-qa.sql AnglingMaster
mysql -u DB_USER -p AnglingMaster --execute="SELECT order_id, COUNT(*) AS pending_count FROM payments WHERE status = 'pending' GROUP BY order_id HAVING COUNT(*) > 1;"
```

Ako upit vrati redove, prvo proveri stvarni status tih pokušaja kod provajdera i uskladi zapise. Ne briši finansijske podatke naslepo. Migracija za jedinstven pending pokušaj namerno prijavljuje grešku dok konflikt postoji.

```powershell
mysql -u DB_USER -p AnglingMaster --execute="source db/migrations/2026-11-07-qa-checkout-snapshots.sql"
mysql -u DB_USER -p AnglingMaster --execute="source db/migrations/2026-11-07-single-pending-payment.sql"
```

Obe migracije mogu ponovo da se izvrše. MySQL DDL nije jedna rollback transakcija: prekid može ostaviti deo dodatih kolona, a ponovno izvršavanje nastavlja proverom postojećih objekata. Prva migracija proširuje snapshot nazive i menja poređenje checkout ključa. Druga dodaje jedinstveno ograničenje aktivnog plaćanja i kolone za kratki zakup inicijalizacije.

Za potpuno novu, praznu bazu koristi `db/schema.sql`, koji već sadrži izmene. Ne izvršavaj ceo schema fajl preko postojeće baze. Ove dve migracije pretpostavljaju osnovnu strukturu iz dostavljenog projekta, uključujući njegove ranije migracije.

## Instalacija i build

Potrebni su Node.js 20.19+ i npm; korišćeni testni Node bio je 24.22.1. Klijent sada koristi React Router 7.18.5, uz postojeći React 18. Produkciona konfiguracija i tajne preuzimaju se iz sopstvenog okruženja ili odgovarajućeg `.env.example` fajla.

```powershell
npm ci --prefix server
npm ci --prefix client
npm run build --prefix server
$env:VITE_API_BASE_URL = "/api"
npm run build --prefix client -- --outDir ../server/public
Remove-Item Env:VITE_API_BASE_URL
npm run test:transactions --prefix server
npm run test:images --prefix server
npm run test:b2b --prefix server
npm run test:catalog --prefix server
npm run test:concurrency --prefix client
```

`node_modules`, privatni `.env`, testne baze i privremeni fajlovi nisu deo paketa. Frontend se gradi iz izvornog koda; postojeće slike u `client/public` i `client/src/assets` ostaju deo kompletnog ZIP-a. Ovaj paket ne briše produkcione upload-e.

## Šta je promenjeno

| ID | Promena i ponašanje posle ispravke | Glavni fajlovi |
| --- | --- | --- |
| AM-01 | Snapshot naziva u porudžbini i refundaciji prima 400 znakova. Komponente varijante sa `$&`, `$1` i sličnim sadržajem zamenjuju se doslovno. Osnovni naziv proizvoda ostaje ograničen na 120 znakova. | `db/schema.sql`, prva migracija, `OrderService.ts`, `products.data.ts` |
| AM-02 | Paralelno odobravanje istog normalizovanog B2B email-a ponavlja samo potpuno vraćenu DB transakciju pri deadlock-u. Kreiranje korisnika, firme, pozivnice i outbox zapisa ostaje atomsko. | `WholesaleService.ts`, `Database/transaction.ts` |
| AM-03 | Zakasneli GET profila ne prepisuje već promenjena polja. Neuspešno učitavanje nudi retry koji čuva započeti unos. Čuvanje čeka spreman profil, a promena naloga čisti lične podatke i MFA stanje. | `AccountDetailsPage.tsx` |
| AM-04 | Neispravan JSON daje kontrolisani 400, prevelik body 413, nepodržano kodiranje 415. Odgovor sadrži request ID; parserov raw body se ne loguje. | `errorMiddleware.ts` |
| AM-05 | Razlikuju se odsutan, neispravan i prisutan cookie. Neispravan izabrani access cookie ne prebacuje autentikaciju na drugi credential. Refresh vraća 401 i čisti cookies; logout može da ih očisti i kad su neispravni. | `cookies.ts`, `authMiddleware.ts`, `AuthController.ts` |
| AM-06 | Rezervisani `/api` i `/uploads` segmenti, uključujući mešovita velika/mala slova, ne padaju na HTML SPA fallback za nepostojeće putanje. | `index.ts` |
| AM-07 | B2B lista prihvata samo jedan decimalni `page`, u rasponu 1–1.000.000. Duplikati, nizovi, nepoznati query parametri, praznine, hex i eksponenti daju 400. | `wholesaleRoutes.ts` |
| AM-08 | Checkout idempotency ključ koristi binarnu kolaciju: ključevi različitog case-a ostaju različiti. | `db/schema.sql`, prva migracija |
| AM-09 | Katalog koristi stabilan sekundarni kriterijum `product_id DESC` uz `created_at DESC`, pa vezani datumi ne prave praznine ili ponavljanja pri paginaciji nepromenjenog skupa. | `ProductRepository.ts` |
| AM-10 | Pražnjenje korpe posle uspešnog checkout-a ne pokreće povratak sa potvrde gosta na praznu korpu dok slanje završava. | `CheckoutFlowPage.tsx` |
| AM-11 | Neispravna slika daje bezbedan 400, nestali privremeni upload 409. Lokalni filesystem/S3 kvarovi ostaju serverske greške. Zajednička provera i WebP re-encoding čuvaju ograničenja dimenzija, piksela, veličine i uklanjanje metadata. | `productImageContent.ts`, `ImageContentError.ts`, oba storage provajdera |
| AM-12 | Zakasneli tracking događaj zadržava originalno vreme u istoriji, ali `last_event_at` ne ide unazad. | `ShippingService.ts` |
| AM-13 | Eksplicitni ručni fiskalni retry obnavlja iscrpljen budžet pokušaja uz isti poslovni ključ. Ako budžet još postoji, zadržava prethodni brojač neuspeha. Ne otvara gotov posao i ne preuzima svež aktivni zakup drugog worker-a. Automatski enqueue ne resetuje budžet. | `FiscalJobQueue.ts`, `FiscalService.ts` |
| AM-14 | Konkurentni shipping zahtevi sa istim ključem imaju ograničen DB retry, trenutna zaključana čitanja i kontrolisan konflikt između različitih porudžbina. Provider poziv nije unutar ponavljane transakcije. | `ShippingService.ts`, `Database/transaction.ts` |
| AM-15 | Email za gotovinski povraćaj više ne tvrdi da sredstva vraća izdavalac kartice. Tekst i HTML razlikuju gotovinu od kartice; oporavak nedostajućeg email-a koristi isto grananje. | `EmailService.ts` |
| AM-16 | Lokalni HTTP koristi `SameSite=Lax`, a produkcioni cookies zadržavaju `SameSite=None; Secure`. Postavljanje i brisanje koriste istu politiku i putanje. | `cookies.ts` |
| AM-17 | Batch slika proverava svaki član liste pre konverzije i deduplikacije. Ne odbacuje tiho loše članove; ceo zahtev vraća 400. Spoljne praznine oko decimalnog člana su prihvaćene radi kompatibilnosti; važi najviše 100 jedinstvenih ID-jeva. | `ProductImageController.ts` |
| AM-18 | Potvrda email-a zaključava aktivnog korisnika pre tokena i atomski troši token i potvrđuje adresu. Deaktivacija opoziva sesije i aktivne tokene pod istim redosledom zaključavanja. | `AccountTokenRepository.ts`, `UserRepository.ts`, `AccountService.ts` |
| AM-19 | Nulta vrednost robe ne zaobilazi ograničenje mase paketa. UI i server proveravaju masu pre besplatne dostave. Posebno dogovorena B2B dostava ostaje poseban poslovni tok. | obe `PostaCcShipping` implementacije, `CheckoutFlowPage.tsx` |
| AM-20 | Ponovljen terminalni kurirski događaj proverava se zaključanim čitanjem pre odbijanja terminalnog stanja. Isti ključ vraća postojeći rezultat, bez novog događaja i email-a. | `ShippingService.ts` |
| AM-21 | Trajno brisanje zaključava proizvod, proverava reference i briše na istoj konekciji. Checkout koji prvi dobije referencu sprečava brisanje kontrolisanim 409; ne dobija se neobrađeni FK 500. | `ProductRepository.ts` |
| AM-22 | Jedan pending payment po porudžbini obezbeđen je jedinstvenim DB indeksom. Kratki zakup štiti provider inicijalizaciju od paralelnih procesa, uz stabilnu referencu. Kartično plaćanje nije omogućeno u produkcionom podešavanju. | `PaymentService.ts`, `db/schema.sql`, druga migracija |
| AM-23 | Kreiranje i finalizacija refundacije zaključavaju order → payment → refund, uz DB-only deadlock retry. Provider refund se ne ponavlja kao deo DB retry-a; raspoloživa količina/iznos ostaju serverski provereni. | `RefundService.ts`, `Database/transaction.ts` |

DB helper ponavlja samo `ER_LOCK_DEADLOCK` posle uspešnog rollback-a, najviše četiri pokušaja i sa kratkim odlaganjem. Iscrpljen budžet daje 503. Nepoznat ishod COMMIT-a se ne ponavlja; takva konekcija se uništava. Nema opšteg retry-a za proizvoljne greške ili spoljne finansijske operacije.

## Zavisnosti

Ažurirani su `sharp`, tranzitivni `body-parser`/`qs` i `follow-redirects`. Nekorišćeni klijentski `zod` je uklonjen. React Router je prebačen na 7.18.5 radi ispravki prijavljenih ranjivosti u starijim verzijama; React ostaje 18.3.1. Oba lock fajla su deo izmena. Detalji o finalnoj proveri i verzijama nalaze se u `QA_REZULTATI.md`.

Relevantni upstream izvori:

- https://github.com/advisories/GHSA-wrjc-x8rr-h8h6
- https://github.com/advisories/GHSA-337j-9hxr-rhxg
- https://github.com/advisories/GHSA-q3jh-wrc6-jgq8

## Ponavljanje 4.300 testova

Raspakuj ranije dostavljen `AnglingMaster_Playwright_4300.zip` tako da je `anglingmaster-playwright` u root-u projekta. Njegov SHA-256 je:

```text
e7e85755bd8e8c087fab4d84bfca627a262ec24d1f0d199475321c8750b9dd33
```

Prati instalaciju njegovih Python zavisnosti i Chromiuma. Pokreni izolovani MySQL iz projekta i novi runner iz root foldera:

```powershell
docker compose -f deploy/docker-compose.security-test.yml up -d --wait
.\anglingmaster-playwright\.venv\Scripts\python.exe scripts/run-playwright-suite.py --allure
```

Runner pravi svež životni ciklus servera po test modulu, sa četiri worker-a i odvojenim privremenim direktorijumima. Time veliki zbirni prolaz ne troši zajednički 15-minutni limit svih ranijih modula. Provere testova i zaštitni limiti aplikacije nisu smanjeni. JUnit, logovi i CSV pregled nastaju u novom podfolderu `qa-results`; opcija `--allure` dodaje Allure rezultate.

Serverske integracione testove pokreni isključivo protiv testne baze, sa `RUN_SECURITY_INTEGRATION=1` i odgovarajućim `TEST_DB_*` podešavanjima, prema postojećem projektu. Te provere namerno kreiraju i brišu testne šeme čiji naziv završava na `_security_test`.

## Granice provere

Testovi koriste lokalne mock provajdere za kartice i fiskalizaciju i lokalni email outbox. S3 granica grešaka dodatno je proverena stubom AWS klijenta. Ovo nije potvrda stvarnog OTP/Fiserv merchant naloga, stvarnog fiskalnog uređaja, realnog SMTP slanja ili dostupnosti produkcionog S3 servisa. Kartice podrazumevano ostaju isključene. Produkciona baza i infrastruktura nisu menjane.
