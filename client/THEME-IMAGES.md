# Theme images

## Category cards

The home page keeps four representative categories. Wafters and Aditivi use separate supplied backgrounds for light and dark mode:

- Wafters: `src/assets/categories/wafters-light.png` / `wafters-dark.png`
- Aditivi: `src/assets/categories/additives-light.png` / `additives-dark.png`

Category images use `object-cover`, so the image always fills the entire card container.

## Product cover images

In Admin > Products > Add/Edit Product there are now three image controls:

1. `LIGHT naslovna` — cover shown in light mode.
2. `DARK naslovna` — cover shown in dark mode.
3. `Dodaj u galeriju` — additional product gallery images.

If there is no DARK cover, the LIGHT cover is automatically reused.

The storefront reads product image sort order 0 as LIGHT and sort order 1 as DARK. Existing backend image endpoints already support sort order, so no backend change is required for this client update.

Product cards now use `object-cover` with no inner padding, so the image fills its image container. For minimal cropping, prepare cover images close to the card ratio `1.07:1` (for example 1284x1200 px).
