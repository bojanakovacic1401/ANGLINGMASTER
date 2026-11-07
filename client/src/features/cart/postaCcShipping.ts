export const POSTA_CC_MAX_WEIGHT_GRAMS = 31_500;
export const POSTA_CC_MAX_VALUE_RSD = 50_000;
export const POSTA_CC_FREE_SHIPPING_THRESHOLD_RSD = 5_000;

function onePercentCeilRsd(valueRsd: number) {
  return Math.ceil(valueRsd) / 100;
}

function baseCodPackageRsd(weightGrams: number) {
  if (weightGrams <= 2_000) return 452;
  if (weightGrams <= 5_000) return 502;
  if (weightGrams <= 10_000) return 579;
  if (weightGrams <= 15_000) return 782;
  if (weightGrams <= 20_000) return 882;
  return 882 + Math.ceil((weightGrams - 20_000) / 1_000) * 40;
}

export function calculatePostaCcCodShipping(subtotalRsd: number, weightGrams: number) {
  if (!Number.isFinite(subtotalRsd) || subtotalRsd < 0 || !Number.isInteger(weightGrams)) return null;
  if (weightGrams < 1 || weightGrams > POSTA_CC_MAX_WEIGHT_GRAMS || subtotalRsd > POSTA_CC_MAX_VALUE_RSD) return null;
  if (subtotalRsd === 0 || subtotalRsd >= POSTA_CC_FREE_SHIPPING_THRESHOLD_RSD) return 0;

  const base = baseCodPackageRsd(weightGrams);
  const declaredValueFee = subtotalRsd <= 6_500 ? 65 : onePercentCeilRsd(subtotalRsd);
  let shipping = base + declaredValueFee + 50;

  for (let i = 0; i < 6; i += 1) {
    const codAmount = subtotalRsd + shipping;
    const transferFee = codAmount <= 5_000 ? 50 : onePercentCeilRsd(codAmount);
    const next = base + declaredValueFee + transferFee;
    if (Math.abs(next - shipping) < 0.005) break;
    shipping = next;
  }

  return Math.round(shipping * 100) / 100;
}
