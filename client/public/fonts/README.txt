Hemi Head font
==============

Frontend je podešen da koristi pravi Hemi Head font.

1. Kopiraj svoje licencirane fajlove u ovaj folder:
   - HemiHead-Bold.otf
   - HemiHead-BoldItalic.otf

2. Restartuj Vite dev server posle kopiranja.

CSS prvo pokušava lokalno instaliran Hemi Head, a zatim /fonts/*.otf fajlove.
Ako fajlovi nisu prisutni niti je font instaliran na računaru, browser koristi fallback font i zato izgled nije isti kao u referenci.
