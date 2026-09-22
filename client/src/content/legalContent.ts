export type LegalBlock =
  | { type: "h2" | "h3" | "p" | "connector"; html: string }
  | { type: "line" };

export type LegalDocument = { title: string; blocks: LegalBlock[] };

export const legalContent: Record<string, LegalDocument> = {
  "uslovi-online-kupovine": {
    "title": "Uslovi online kupovine",
    "blocks": [
      {
        "type": "p",
        "html": "Internet prodavnica <strong>Angling Master</strong> posluje u okviru preduzetnika:"
      },
      {
        "type": "p",
        "html": "<strong>ŽELJKO MIHAILOVIĆ PREDUZETNIK GAJENJE ŠUMA I OSTALE ŠUMARSKE DELATNOSTI I UZGOJ ŽIVOTINJA ECO-TEAM BOGOJEVO</strong>"
      },
      {
        "type": "p",
        "html": "Sedište: <strong>BEM APO 13, 25245 Bogojevo, Republika Srbija</strong>"
      },
      {
        "type": "p",
        "html": "PIB: <strong>103915932</strong>"
      },
      {
        "type": "p",
        "html": "Matični broj: <strong>57082020</strong>"
      },
      {
        "type": "p",
        "html": "Obveznik PDV-a: <strong>Da</strong>"
      },
      {
        "type": "p",
        "html": "E-mail: <strong>office@anglingmaster.rs</strong>"
      },
      {
        "type": "p",
        "html": "Maloprodajni objekat Bogojevo: <strong>Petefi Šandora 2, Bogojevo</strong>"
      },
      {
        "type": "p",
        "html": "Telefon: <strong>069/30-222-35</strong>"
      },
      {
        "type": "p",
        "html": "Maloprodajni objekat Apatin: <strong>Dunavska obala 45, Apatin (Marina)</strong>"
      },
      {
        "type": "p",
        "html": "Telefon: <strong>069/30-22-115</strong>"
      },
      {
        "type": "p",
        "html": "U daljem tekstu: <strong>Prodavac</strong> ili <strong>Angling Master</strong>."
      },
      {
        "type": "h3",
        "html": "Opšte odredbe"
      },
      {
        "type": "p",
        "html": "Ovim uslovima uređuju se uslovi kupovine putem internet prodavnice Angling Master, način poručivanja, plaćanja, isporuke, ostvarivanja prava potrošača, reklamacija i druga pitanja u vezi sa kupovinom na daljinu."
      },
      {
        "type": "p",
        "html": "Kupovinu mogu obavljati fizička lica, pravna lica i preduzetnici."
      },
      {
        "type": "p",
        "html": "Potrošačem se smatra fizičko lice koje robu pribavlja u svrhe koje nisu namenjene njegovoj poslovnoj ili drugoj komercijalnoj delatnosti. Prava koja važe isključivo za potrošače ne primenjuju se na kupovine pravnih lica i preduzetnika u okviru njihove poslovne delatnosti."
      },
      {
        "type": "h3",
        "html": "Proizvodi"
      },
      {
        "type": "p",
        "html": "Angling Master se bavi prodajom ribolovačke opreme, pribora, mamaca, ribolovačke hrane i drugih proizvoda povezanih sa ribolovom."
      },
      {
        "type": "p",
        "html": "Osnovne karakteristike proizvoda, cena i druge relevantne informacije prikazane su uz svaki proizvod u internet prodavnici."
      },
      {
        "type": "p",
        "html": "Prodavac nastoji da fotografije i opisi proizvoda što vernije odgovaraju stvarnom proizvodu. Manje razlike u izgledu ambalaže ili pakovanja koje ne utiču na svojstva i funkcionalnost proizvoda moguće su usled izmena koje vrši proizvođač."
      },
      {
        "type": "h3",
        "html": "Cene"
      },
      {
        "type": "p",
        "html": "Sve maloprodajne cene na internet prodavnici iskazane su u dinarima Republike Srbije (RSD) i uključuju PDV."
      },
      {
        "type": "p",
        "html": "Trošak dostave nije uključen u cenu proizvoda, osim u slučajevima kada je izričito navedeno drugačije."
      },
      {
        "type": "p",
        "html": "Za porudžbine ukupne vrednosti <strong>5.000 RSD i više dostava je besplatna</strong>."
      },
      {
        "type": "p",
        "html": "Kod porudžbina manje vrednosti trošak dostave obračunava se prema težini pošiljke i prikazuje kupcu tokom postupka poručivanja, pre konačne potvrde porudžbine."
      },
      {
        "type": "h3",
        "html": "Poručivanje"
      },
      {
        "type": "p",
        "html": "Kupac bira proizvode i količinu, dodaje ih u korpu i unosi podatke potrebne za realizaciju porudžbine."
      },
      {
        "type": "p",
        "html": "Kupac je odgovoran za tačnost podataka koje unosi prilikom poručivanja, naročito imena i prezimena, broja telefona, e-mail adrese i adrese za isporuku."
      },
      {
        "type": "p",
        "html": "Pre konačnog slanja porudžbine kupcu se omogućava da proveri sadržaj korpe i ispravi eventualne greške."
      },
      {
        "type": "p",
        "html": "Nakon uspešnog prijema porudžbine kupcu se elektronskim putem dostavlja potvrda o prijemu porudžbine."
      },
      {
        "type": "p",
        "html": "Prodavac može kontaktirati kupca radi potvrde porudžbine, provere podataka ili dogovora u vezi sa isporukom."
      },
      {
        "type": "p",
        "html": "U slučaju da naručeni proizvod nije dostupan, Prodavac će o tome obavestiti kupca u najkraćem mogućem roku."
      },
      {
        "type": "h3",
        "html": "Plaćanje"
      },
      {
        "type": "p",
        "html": "Porudžbina koja se dostavlja kurirskom službom može se platiti <strong>pouzećem</strong>, prilikom preuzimanja pošiljke."
      },
      {
        "type": "p",
        "html": "Kod ličnog preuzimanja roba se plaća u maloprodajnom objektu, u skladu sa načinima plaćanja dostupnim na tom prodajnom mestu."
      },
      {
        "type": "p",
        "html": "Online plaćanje platnim karticama trenutno nije omogućeno."
      },
      {
        "type": "p",
        "html": "Plaćanje po predračunu za pravna lica trenutno nije omogućeno."
      },
      {
        "type": "h3",
        "html": "Isporuka"
      },
      {
        "type": "p",
        "html": "Dostava porudžbina vrši se na teritoriji Republike Srbije putem <strong>Pošte Srbije – CC paket</strong> usluge."
      },
      {
        "type": "p",
        "html": "Očekivani rok isporuke je <strong>2–5 radnih dana</strong>. Angling Master nastoji da porudžbine pripremi i pošalje istog ili narednog radnog dana kada je to moguće."
      },
      {
        "type": "p",
        "html": "Detaljni uslovi dostave navedeni su na stranici „Način isporuke“."
      },
      {
        "type": "h3",
        "html": "Lično preuzimanje"
      },
      {
        "type": "p",
        "html": "Kupac može izabrati lično preuzimanje porudžbine u maloprodajnim objektima Angling Master-a, nakon potvrde da je porudžbina spremna za preuzimanje:"
      },
      {
        "type": "p",
        "html": "<strong>Petefi Šandora 2, Bogojevo</strong>"
      },
      {
        "type": "connector",
        "html": "ili"
      },
      {
        "type": "p",
        "html": "<strong>Dunavska obala 45, Apatin (Marina).</strong>"
      },
      {
        "type": "p",
        "html": "Kod ličnog preuzimanja ne obračunava se trošak kurirske dostave."
      },
      {
        "type": "h3",
        "html": "Pravo na odustanak od ugovora"
      },
      {
        "type": "p",
        "html": "Potrošač koji je izvršio kupovinu na daljinu ima pravo da odustane od ugovora bez navođenja razloga u roku od <strong>14 dana od dana kada roba dospe u njegovu državinu ili državinu trećeg lica koje je odredio, a koje nije prevoznik</strong>."
      },
      {
        "type": "p",
        "html": "Potrošač može odustati slanjem obrasca za odustanak ili druge nedvosmislene izjave na e-mail <strong>office@anglingmaster.rs</strong>."
      },
      {
        "type": "p",
        "html": "Roba se vraća na adresu:"
      },
      {
        "type": "p",
        "html": "<strong>Angling Master – maloprodajni objekat Bogojevo</strong>"
      },
      {
        "type": "p",
        "html": "<strong>Petefi Šandora 2, Bogojevo</strong>"
      },
      {
        "type": "p",
        "html": "Potrošač je dužan da robu vrati bez odlaganja, a najkasnije u roku od 14 dana od dana kada je poslao izjavu o odustanku."
      },
      {
        "type": "p",
        "html": "Direktne troškove vraćanja robe snosi potrošač, osim ako se sa Prodavcem drugačije dogovori."
      },
      {
        "type": "p",
        "html": "Potrošač odgovara za umanjenu vrednost robe nastalu rukovanjem koje prevazilazi ono što je neophodno radi utvrđivanja prirode, karakteristika i funkcionalnosti robe."
      },
      {
        "type": "p",
        "html": "Pravo na odustanak ne postoji u slučajevima predviđenim zakonom, između ostalog kod robe proizvedene prema posebnim zahtevima kupca ili jasno personalizovane robe, robe podložne pogoršanju kvaliteta ili sa kratkim rokom trajanja, kao i odgovarajuće zapečaćene robe koja je nakon prijema otpečaćena i koja se zbog zaštite zdravlja ili higijenskih razloga ne može vratiti."
      },
      {
        "type": "h3",
        "html": "Reklamacije i saobraznost"
      },
      {
        "type": "p",
        "html": "Prodavac odgovara za saobraznost robe u skladu sa važećim propisima Republike Srbije."
      },
      {
        "type": "p",
        "html": "Potrošač može izjaviti reklamaciju putem e-maila <strong>office@anglingmaster.rs</strong>, telefonom, lično u maloprodajnom objektu ili slanjem reklamacije na adresu <strong>Petefi Šandora 2, Bogojevo</strong>."
      },
      {
        "type": "p",
        "html": "Detaljna pravila nalaze se na stranici „Obaveštenja“."
      },
      {
        "type": "h3",
        "html": "Važeći uslovi"
      },
      {
        "type": "p",
        "html": "Na porudžbinu se primenjuju uslovi koji su bili objavljeni i važeći u trenutku kada je porudžbina izvršena."
      },
      {
        "type": "p",
        "html": "Na pitanja koja nisu posebno uređena ovim uslovima primenjuju se važeći propisi Republike Srbije."
      }
    ]
  },
  "politika-privatnosti": {
    "title": "Politika privatnosti",
    "blocks": [
      {
        "type": "p",
        "html": "Angling Master posvećuje pažnju zaštiti privatnosti i podataka svojih korisnika i kupaca."
      },
      {
        "type": "p",
        "html": "Rukovalac podacima o ličnosti je:"
      },
      {
        "type": "p",
        "html": "<strong>ŽELJKO MIHAILOVIĆ PREDUZETNIK GAJENJE ŠUMA I OSTALE ŠUMARSKE DELATNOSTI I UZGOJ ŽIVOTINJA ECO-TEAM BOGOJEVO</strong>"
      },
      {
        "type": "p",
        "html": "Sedište: <strong>BEM APO 13, 25245 Bogojevo</strong>"
      },
      {
        "type": "p",
        "html": "PIB: <strong>103915932</strong>"
      },
      {
        "type": "p",
        "html": "Matični broj: <strong>57082020</strong>"
      },
      {
        "type": "p",
        "html": "E-mail za pitanja u vezi sa privatnošću: <strong>office@anglingmaster.rs</strong>"
      },
      {
        "type": "h3",
        "html": "Podaci koje obrađujemo"
      },
      {
        "type": "p",
        "html": "Prilikom korišćenja internet prodavnice i kupovine mogu se obrađivati podaci kao što su ime i prezime, adresa za isporuku, broj telefona, e-mail adresa, podaci o korisničkom nalogu, podaci o porudžbini i kupljenim proizvodima, podaci potrebni za realizaciju plaćanja i dostave, kao i tehnički podaci koji nastaju prilikom korišćenja sajta."
      },
      {
        "type": "p",
        "html": "Kod poslovnih kupaca mogu se obrađivati podaci potrebni za identifikaciju kupca i izdavanje odgovarajuće poslovne dokumentacije. Ako podaci poslovnog kupca sadrže podatke fizičkog lica, na takve podatke primenjuju se pravila o zaštiti podataka o ličnosti."
      },
      {
        "type": "h3",
        "html": "Svrha obrade podataka"
      },
      {
        "type": "p",
        "html": "Podaci se obrađuju radi omogućavanja registracije i korišćenja korisničkog naloga, prijema i obrade porudžbine, komunikacije sa kupcem, isporuke proizvoda, izdavanja računa i druge dokumentacije, rešavanja reklamacija i zahteva za povrat, izvršavanja zakonskih obaveza Prodavca, sprečavanja zloupotreba i obezbeđivanja sigurnog i pravilnog rada internet prodavnice."
      },
      {
        "type": "p",
        "html": "Podaci se ne koriste za automatsko donošenje odluka koje proizvode pravno dejstvo prema korisniku niti za marketinško profilisanje."
      },
      {
        "type": "h3",
        "html": "Primaoci podataka"
      },
      {
        "type": "p",
        "html": "Podaci se prosleđuju trećim licima samo kada je to potrebno radi realizacije usluge ili ispunjavanja zakonske obaveze."
      },
      {
        "type": "p",
        "html": "Podaci potrebni za dostavu mogu biti prosleđeni <strong>Pošti Srbije</strong> kao pružaocu usluge dostave."
      },
      {
        "type": "p",
        "html": "Određenim podacima mogu, u meri u kojoj je to potrebno, pristupati pružaoci hosting, tehničkih i IT usluga, pružaoci računovodstvenih usluga i nadležni državni organi kada za to postoji zakonski osnov."
      },
      {
        "type": "p",
        "html": "Podaci kupaca se ne prodaju trećim licima."
      },
      {
        "type": "h3",
        "html": "Čuvanje podataka"
      },
      {
        "type": "p",
        "html": "Podaci se čuvaju samo onoliko dugo koliko je potrebno za svrhu za koju su prikupljeni, odnosno tokom rokova koji proizlaze iz poreskih, računovodstvenih, potrošačkih i drugih važećih propisa."
      },
      {
        "type": "p",
        "html": "Podaci korisničkog naloga mogu se obrađivati dok je nalog aktivan, odnosno dok postoji opravdan ili zakonski osnov za njihovo dalje čuvanje."
      },
      {
        "type": "p",
        "html": "Podaci čije je čuvanje neophodno radi ostvarivanja ili zaštite pravnih zahteva mogu se čuvati do isteka odgovarajućih zakonskih rokova."
      },
      {
        "type": "h3",
        "html": "Prava korisnika"
      },
      {
        "type": "p",
        "html": "Fizičko lice na koje se podaci odnose, u skladu sa zakonom i kada su ispunjeni odgovarajući uslovi, može zahtevati informacije o obradi svojih podataka, pristup podacima, ispravku i dopunu netačnih ili nepotpunih podataka, brisanje podataka, ograničenje obrade, prenosivost podataka ili uložiti prigovor na obradu."
      },
      {
        "type": "p",
        "html": "Zahtev se može poslati na:"
      },
      {
        "type": "p",
        "html": "<strong>office@anglingmaster.rs</strong>"
      },
      {
        "type": "p",
        "html": "Korisnik takođe ima pravo da podnese pritužbu Povereniku za informacije od javnog značaja i zaštitu podataka o ličnosti ukoliko smatra da se njegovi podaci obrađuju suprotno propisima."
      },
      {
        "type": "h3",
        "html": "Kolačići i browser storage"
      },
      {
        "type": "p",
        "html": "Internet prodavnica Angling Master <strong>ne koristi Google Analytics, Meta Pixel, marketinške ili analitičke kolačiće, newsletter tracking niti druge alate za praćenje korisnika u marketinške svrhe</strong>."
      },
      {
        "type": "p",
        "html": "Sajt koristi tehnički neophodne kolačiće i tehnologije skladištenja podataka u internet pregledaču, uključujući funkcionalni browser storage, kada je to potrebno za bezbedno i pravilno funkcionisanje sajta, autentifikaciju, održavanje korisničke sesije i funkcionisanje funkcija koje je korisnik zatražio."
      },
      {
        "type": "p",
        "html": "Takvi tehnički podaci ne koriste se za oglašavanje, remarketing, marketinško profilisanje niti analitičko praćenje korisnika."
      },
      {
        "type": "p",
        "html": "Tehnički neophodni kolačići i skladištenje podataka koriste se samo u meri potrebnoj za pružanje funkcionalnosti sajta."
      },
      {
        "type": "h3",
        "html": "Bezbednost podataka"
      },
      {
        "type": "p",
        "html": "Angling Master primenjuje odgovarajuće tehničke i organizacione mere radi zaštite podataka od neovlašćenog pristupa, izmene, gubitka, zloupotrebe ili neovlašćenog otkrivanja."
      },
      {
        "type": "h3",
        "html": "Izmene Politike privatnosti"
      },
      {
        "type": "p",
        "html": "Politika privatnosti može biti izmenjena kada dođe do promene funkcionalnosti sajta, načina obrade podataka ili važećih propisa."
      },
      {
        "type": "p",
        "html": "Važeća verzija Politike privatnosti uvek će biti dostupna na internet prodavnici Angling Master."
      }
    ]
  },
  "nacin-isporuke": {
    "title": "Način isporuke",
    "blocks": [
      {
        "type": "p",
        "html": "Angling Master omogućava dostavu poručenih proizvoda na teritoriji Republike Srbije, kao i lično preuzimanje robe u maloprodajnim objektima."
      },
      {
        "type": "h3",
        "html": "Dostava kurirskom službom"
      },
      {
        "type": "p",
        "html": "Porudžbine se trenutno šalju putem:"
      },
      {
        "type": "p",
        "html": "<strong>Pošta Srbije – CC paket</strong>"
      },
      {
        "type": "p",
        "html": "Očekivani rok isporuke je <strong>2–5 radnih dana</strong>."
      },
      {
        "type": "p",
        "html": "Angling Master nastoji da porudžbine pripremi i pošalje istog ili narednog radnog dana kada je to moguće. Navedeni rok predstavlja očekivani rok i može biti produžen u slučaju povećanog obima porudžbina, neradnih dana, okolnosti na strani poštanskog operatora, više sile ili drugih okolnosti na koje Prodavac ne može razumno da utiče."
      },
      {
        "type": "p",
        "html": "Kupac će biti kontaktiran ukoliko dođe do okolnosti koje značajno utiču na realizaciju porudžbine."
      },
      {
        "type": "h3",
        "html": "Cena dostave"
      },
      {
        "type": "p",
        "html": "Za porudžbine ukupne vrednosti <strong>5.000 RSD i više dostava je besplatna</strong>."
      },
      {
        "type": "p",
        "html": "Za porudžbine čija je ukupna vrednost manja od 5.000 RSD trošak dostave obračunava se prema ukupnoj težini pošiljke."
      },
      {
        "type": "p",
        "html": "Trošak dostave prikazuje se kupcu prilikom poručivanja, pre konačne potvrde porudžbine."
      },
      {
        "type": "h3",
        "html": "Lično preuzimanje"
      },
      {
        "type": "p",
        "html": "Kupac može izabrati lično preuzimanje robe, nakon potvrde da je porudžbina pripremljena."
      },
      {
        "type": "p",
        "html": "Lično preuzimanje moguće je na sledećim lokacijama:"
      },
      {
        "type": "p",
        "html": "<strong>Maloprodajni objekat Bogojevo</strong>"
      },
      {
        "type": "p",
        "html": "Petefi Šandora 2, Bogojevo"
      },
      {
        "type": "p",
        "html": "Telefon: 069/30-222-35"
      },
      {
        "type": "p",
        "html": "<strong>Maloprodajni objekat Apatin</strong>"
      },
      {
        "type": "p",
        "html": "Dunavska obala 45, Apatin (Marina)"
      },
      {
        "type": "p",
        "html": "Telefon: 069/30-22-115"
      },
      {
        "type": "p",
        "html": "Kod ličnog preuzimanja ne obračunava se trošak kurirske dostave."
      },
      {
        "type": "h3",
        "html": "Podaci za isporuku"
      },
      {
        "type": "p",
        "html": "Kupac je odgovoran za unošenje tačne i potpune adrese, broja telefona i drugih podataka potrebnih za isporuku."
      },
      {
        "type": "p",
        "html": "Preporučuje se da kupac prilikom prijema pregleda spoljašnje stanje pošiljke. Ako su na pakovanju vidljiva značajna oštećenja, kupac može na to ukazati dostavljaču i kontaktirati Angling Master."
      },
      {
        "type": "p",
        "html": "Postojanje ili nepostojanje spoljašnjeg oštećenja ambalaže ne utiče na zakonska prava potrošača u vezi sa saobraznošću i reklamacijom robe."
      },
      {
        "type": "p",
        "html": "Kontakt za pitanja u vezi sa isporukom:"
      },
      {
        "type": "p",
        "html": "<strong>office@anglingmaster.rs</strong>"
      }
    ]
  },
  "nacin-placanja": {
    "title": "Način plaćanja",
    "blocks": [
      {
        "type": "p",
        "html": "Sve cene u internet prodavnici Angling Master iskazane su u dinarima Republike Srbije (RSD) i uključuju PDV."
      },
      {
        "type": "p",
        "html": "Kupcima su trenutno dostupni sledeći načini plaćanja."
      },
      {
        "type": "h3",
        "html": "Plaćanje pouzećem"
      },
      {
        "type": "p",
        "html": "Kod dostave putem Pošte Srbije kupac porudžbinu plaća <strong>pouzećem prilikom preuzimanja pošiljke</strong>."
      },
      {
        "type": "p",
        "html": "Iznos za naplatu odgovara ukupnom iznosu porudžbine sa pripadajućim troškom dostave, ako se dostava naplaćuje."
      },
      {
        "type": "p",
        "html": "Za porudžbine u vrednosti <strong>5.000 RSD i više dostava je besplatna</strong>."
      },
      {
        "type": "h3",
        "html": "Plaćanje kod ličnog preuzimanja"
      },
      {
        "type": "p",
        "html": "Kod ličnog preuzimanja porudžbine kupac plaćanje vrši u izabranom maloprodajnom objektu, u skladu sa načinima plaćanja dostupnim na tom prodajnom mestu."
      },
      {
        "type": "h3",
        "html": "Online kartično plaćanje"
      },
      {
        "type": "p",
        "html": "<strong>Online plaćanje platnim karticama trenutno nije omogućeno.</strong>"
      },
      {
        "type": "p",
        "html": "Angling Master neće od kupca putem internet prodavnice tražiti unos podataka platne kartice dok usluga bezbednog online kartičnog plaćanja ne bude zvanično uvedena."
      },
      {
        "type": "h3",
        "html": "Pravna lica"
      },
      {
        "type": "p",
        "html": "Pravna lica i preduzetnici mogu obavljati kupovinu, ali <strong>plaćanje po predračunu trenutno nije omogućeno</strong>."
      },
      {
        "type": "p",
        "html": "Za sva pitanja u vezi sa plaćanjem kupac može kontaktirati Angling Master putem e-mail adrese:"
      },
      {
        "type": "p",
        "html": "<strong>office@anglingmaster.rs</strong>"
      }
    ]
  },
  "obavestenja": {
    "title": "Obaveštenja",
    "blocks": [
      {
        "type": "h3",
        "html": "Kontakt podaci"
      },
      {
        "type": "p",
        "html": "Za pitanja u vezi sa porudžbinama, isporukom, reklamacijama, povratom robe i ostvarivanjem prava potrošača možete nas kontaktirati:"
      },
      {
        "type": "p",
        "html": "<strong>E-mail:</strong> office@anglingmaster.rs"
      },
      {
        "type": "p",
        "html": "<strong>Bogojevo:</strong> 069/30-222-35"
      },
      {
        "type": "p",
        "html": "<strong>Apatin:</strong> 069/30-22-115"
      },
      {
        "type": "p",
        "html": "Adresa za prijem povrata i reklamirane robe:"
      },
      {
        "type": "p",
        "html": "<strong>Angling Master – maloprodajni objekat Bogojevo</strong>"
      },
      {
        "type": "p",
        "html": "<strong>Petefi Šandora 2, Bogojevo</strong>"
      },
      {
        "type": "h3",
        "html": "Reklamacije"
      },
      {
        "type": "p",
        "html": "Potrošač može izjaviti reklamaciju zbog nesaobraznosti robe, pogrešno obračunate cene ili drugih nedostataka za koje je Prodavac odgovoran u skladu sa zakonom."
      },
      {
        "type": "p",
        "html": "Reklamacija se može podneti:"
      },
      {
        "type": "p",
        "html": "elektronskim putem na <strong>office@anglingmaster.rs</strong>,"
      },
      {
        "type": "p",
        "html": "telefonom,"
      },
      {
        "type": "p",
        "html": "lično u maloprodajnom objektu,"
      },
      {
        "type": "p",
        "html": "ili poštom na adresu <strong>Petefi Šandora 2, Bogojevo</strong>."
      },
      {
        "type": "p",
        "html": "Radi lakše i brže obrade reklamacije preporučuje se da kupac navede ime i prezime, broj porudžbine ili drugi dokaz o kupovini, naziv proizvoda, opis problema, zahtev kupca i kontakt podatke."
      },
      {
        "type": "p",
        "html": "Prodavac će bez odlaganja potvrditi prijem reklamacije i kupcu saopštiti broj pod kojim je reklamacija evidentirana."
      },
      {
        "type": "p",
        "html": "Prodavac će na reklamaciju odgovoriti pisanim ili elektronskim putem <strong>najkasnije u roku od 8 dana od dana prijema reklamacije</strong>."
      },
      {
        "type": "p",
        "html": "Rok za rešavanje reklamacije ne može biti duži od <strong>15 dana</strong>, odnosno <strong>30 dana za tehničku robu i nameštaj</strong>, računajući od dana podnošenja reklamacije, osim u slučajevima u kojima zakon dozvoljava produženje roka uz saglasnost potrošača."
      },
      {
        "type": "p",
        "html": "Kada Prodavac u odgovoru predloži način rešavanja reklamacije, potrošač se o predlogu izjašnjava u zakonskom roku."
      },
      {
        "type": "p",
        "html": "Nedostatak originalne ambalaže sam po sebi nije razlog za odbijanje reklamacije."
      },
      {
        "type": "h3",
        "html": "Saobraznost robe"
      },
      {
        "type": "p",
        "html": "Prodavac odgovara za nesaobraznost robe ugovoru koja se pojavi u roku od <strong>dve godine od dana isporuke robe potrošaču</strong>, u skladu sa zakonom."
      },
      {
        "type": "p",
        "html": "Potrošač treba da obavesti Prodavca o nesaobraznosti u roku propisanom zakonom."
      },
      {
        "type": "p",
        "html": "U slučaju opravdane reklamacije potrošač ima prava predviđena Zakonom o zaštiti potrošača, uključujući, kada su ispunjeni zakonski uslovi, opravku, zamenu, odgovarajuće umanjenje cene ili raskid ugovora."
      },
      {
        "type": "h3",
        "html": "Odustanak od kupovine na daljinu"
      },
      {
        "type": "p",
        "html": "Potrošač ima pravo da odustane od ugovora zaključenog putem internet prodavnice u roku od <strong>14 dana</strong>, bez navođenja razloga."
      },
      {
        "type": "p",
        "html": "Kod kupovine robe rok se računa od dana kada roba dospe u državinu potrošača ili trećeg lica koje je potrošač odredio, a koje nije prevoznik."
      },
      {
        "type": "p",
        "html": "Izjava o odustanku može se poslati putem obrasca navedenog u nastavku ili drugom jasnom i nedvosmislenom izjavom na:"
      },
      {
        "type": "p",
        "html": "<strong>office@anglingmaster.rs</strong>"
      },
      {
        "type": "p",
        "html": "Nakon odustanka roba se vraća na adresu:"
      },
      {
        "type": "p",
        "html": "<strong>Angling Master – maloprodajni objekat Bogojevo</strong>"
      },
      {
        "type": "p",
        "html": "<strong>Petefi Šandora 2, Bogojevo</strong>"
      },
      {
        "type": "p",
        "html": "Roba mora biti poslata bez odlaganja, a najkasnije u roku od 14 dana od dana slanja izjave o odustanku."
      },
      {
        "type": "p",
        "html": "Direktne troškove vraćanja robe snosi potrošač, osim ako se Prodavac saglasi da ih preuzme."
      },
      {
        "type": "p",
        "html": "Potrošač odgovara za umanjenu vrednost robe koja nastane zbog rukovanja robom koje prevazilazi ono što je potrebno da bi se ustanovili priroda, karakteristike i funkcionalnost proizvoda."
      },
      {
        "type": "h3",
        "html": "Povraćaj novca"
      },
      {
        "type": "p",
        "html": "U slučaju valjanog odustanka od ugovora Prodavac će izvršiti povraćaj primljenog iznosa u skladu sa zakonskim rokovima."
      },
      {
        "type": "p",
        "html": "Povraćaj se vrši istim sredstvom plaćanja koje je korišćeno u prvobitnoj transakciji, osim ako se potrošač izričito saglasi sa drugim načinom povraćaja i zbog toga ne snosi dodatne troškove."
      },
      {
        "type": "p",
        "html": "Prodavac može odložiti povraćaj sredstava do prijema vraćene robe ili do trenutka kada potrošač dostavi dokaz da je robu poslao, u zavisnosti od toga šta nastupi ranije."
      },
      {
        "type": "h3",
        "html": "Kada pravo na odustanak ne postoji"
      },
      {
        "type": "p",
        "html": "Pravo na odustanak ne primenjuje se u slučajevima predviđenim zakonom."
      },
      {
        "type": "p",
        "html": "Za ponudu Angling Master-a posebno može biti relevantna roba koja je podložna pogoršanju kvaliteta ili ima kratak rok trajanja, roba proizvedena prema posebnim zahtevima kupca ili jasno personalizovana roba, kao i zapečaćena roba koja se nakon otvaranja ne može vratiti zbog zaštite zdravlja ili higijenskih razloga."
      },
      {
        "type": "p",
        "html": "Na ostalu robu pravo na odustanak primenjuje se kada su ispunjeni zakonski uslovi."
      },
      {
        "type": "h3",
        "html": "Vansudsko rešavanje potrošačkih sporova"
      },
      {
        "type": "p",
        "html": "Potrošač koji je prethodno izjavio reklamaciju ili prigovor Prodavcu ima pravo da pokrene postupak vansudskog rešavanja potrošačkog spora pred nadležnim telom sa liste koju vodi Ministarstvo unutrašnje i spoljne trgovine Republike Srbije."
      },
      {
        "type": "p",
        "html": "<strong>ECO-TEAM / Angling Master je, u skladu sa Zakonom o zaštiti potrošača, obavezan da učestvuje u postupku vansudskog rešavanja potrošačkog spora pred nadležnim telom.</strong>"
      },
      {
        "type": "p",
        "html": "Informacije o postupku i lista tela za vansudsko rešavanje potrošačkih sporova dostupne su na internet prezentaciji Ministarstva unutrašnje i spoljne trgovine Republike Srbije."
      }
    ]
  },
  "obrazac-za-odustanak": {
    "title": "Obrazac za odustanak",
    "blocks": [
      {
        "type": "h3",
        "html": "Podaci o trgovcu"
      },
      {
        "type": "p",
        "html": "<strong>ŽELJKO MIHAILOVIĆ PREDUZETNIK GAJENJE ŠUMA I OSTALE ŠUMARSKE DELATNOSTI I UZGOJ ŽIVOTINJA ECO-TEAM BOGOJEVO</strong>"
      },
      {
        "type": "p",
        "html": "Sedište: BEM APO 13, 25245 Bogojevo"
      },
      {
        "type": "p",
        "html": "Adresa za povrat robe: Petefi Šandora 2, Bogojevo"
      },
      {
        "type": "p",
        "html": "Telefon: 069/30-222-35"
      },
      {
        "type": "p",
        "html": "E-mail: office@anglingmaster.rs"
      },
      {
        "type": "p",
        "html": "Faks: nije u upotrebi"
      },
      {
        "type": "p",
        "html": "PIB: 103915932"
      },
      {
        "type": "p",
        "html": "Matični broj: 57082020"
      },
      {
        "type": "h3",
        "html": "Izjava o odustanku"
      },
      {
        "type": "p",
        "html": "Ovim putem obaveštavam trgovca da odustajem od ugovora o kupovini sledeće robe:"
      },
      {
        "type": "line"
      },
      {
        "type": "line"
      },
      {
        "type": "p",
        "html": "Broj porudžbine:"
      },
      {
        "type": "line"
      },
      {
        "type": "p",
        "html": "Datum zaključenja ugovora / poručivanja:"
      },
      {
        "type": "line"
      },
      {
        "type": "p",
        "html": "Datum prijema robe:"
      },
      {
        "type": "line"
      },
      {
        "type": "p",
        "html": "Razlog odustanka:"
      },
      {
        "type": "line"
      },
      {
        "type": "line"
      },
      {
        "type": "p",
        "html": "<strong>Navođenje razloga za odustanak nije obavezno.</strong>"
      },
      {
        "type": "p",
        "html": "Ime i prezime potrošača:"
      },
      {
        "type": "line"
      },
      {
        "type": "p",
        "html": "Adresa potrošača:"
      },
      {
        "type": "line"
      },
      {
        "type": "p",
        "html": "Telefon / e-mail:"
      },
      {
        "type": "line"
      },
      {
        "type": "p",
        "html": "Datum popunjavanja obrasca:"
      },
      {
        "type": "line"
      },
      {
        "type": "p",
        "html": "Potpis potrošača, ukoliko se obrazac dostavlja u papirnoj formi:"
      },
      {
        "type": "line"
      },
      {
        "type": "p",
        "html": "Popunjen obrazac može se poslati elektronskim putem na <strong>office@anglingmaster.rs</strong> ili poštom na adresu <strong>Petefi Šandora 2, Bogojevo</strong>."
      }
    ]
  }
};
