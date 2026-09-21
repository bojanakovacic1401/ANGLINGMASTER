# Brand font

Frontend je konfigurisan da koristi **Hemi Head Italic Bold** kao display/brand font.

Font fajl nije uključen u projekat. Dodaj svoj licencirani `.woff2` fajl ovde, npr.:

`hemi-head-italic-bold.woff2`

Zatim u `src/styles/globals.css` dodaj odgovarajući `@font-face` iznad `:root` bloka.

Dok font fajl nije dodat, `.font-brand` koristi sistemski fallback i zadržava italic/black stil.
