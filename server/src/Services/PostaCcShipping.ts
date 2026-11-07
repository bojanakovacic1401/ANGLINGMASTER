import { HttpError } from "../Middleware/errorMiddleware";

const RSD = 100n;
const MAX_WEIGHT_GRAMS = 31_500;
const MAX_DECLARED_VALUE_MINOR = 5_000_000n; // 50,000 RSD
export const POSTA_CC_FREE_SHIPPING_THRESHOLD_MINOR = 500_000n; // 5,000 RSD

function percentOneCeil(valueMinor: bigint): bigint {
    return (valueMinor + 99n) / 100n;
}

function baseCodPackageMinor(weightGrams: number): bigint {
    if (!Number.isInteger(weightGrams) || weightGrams < 1) {
        throw new HttpError(409, "Product shipping weight is not configured correctly.");
    }
    if (weightGrams > MAX_WEIGHT_GRAMS) {
        throw new HttpError(409, "CC package exceeds the 31.5 kg maximum weight.");
    }
    if (weightGrams <= 2_000) return 452n * RSD;
    if (weightGrams <= 5_000) return 502n * RSD;
    if (weightGrams <= 10_000) return 579n * RSD;
    if (weightGrams <= 15_000) return 782n * RSD;
    if (weightGrams <= 20_000) return 882n * RSD;
    const additionalKg = Math.ceil((weightGrams - 20_000) / 1_000);
    return (882n + BigInt(additionalKg) * 40n) * RSD;
}

export function calculatePostaCcCodShippingMinor(subtotalMinor: bigint, weightGrams: number): bigint {
    if (subtotalMinor < 0n) throw new HttpError(409, "Invalid parcel value.");
    if (subtotalMinor > MAX_DECLARED_VALUE_MINOR) {
        throw new HttpError(409, "Pošta Srbije CC/otkupni paket supports a declared value up to 50,000 RSD.");
    }

    // Validate the parcel even when the store absorbs the shipping cost.
    // Free shipping changes what the buyer pays; it does not expand the
    // carrier limits for weight or declared value.
    const base = baseCodPackageMinor(weightGrams);
    if (subtotalMinor === 0n) return 0n;
    if (subtotalMinor >= POSTA_CC_FREE_SHIPPING_THRESHOLD_MINOR) return 0n;

    const declaredValueFee = subtotalMinor <= 650_000n ? 65n * RSD : percentOneCeil(subtotalMinor);

    // The COD money-transfer fee depends on the amount collected from the buyer.
    // Iterate because the collected amount includes shipping itself.
    let shipping = base + declaredValueFee + 50n * RSD;
    for (let i = 0; i < 6; i += 1) {
        const codAmount = subtotalMinor + shipping;
        const transferFee = codAmount <= 500_000n ? 50n * RSD : percentOneCeil(codAmount);
        const next = base + declaredValueFee + transferFee;
        if (next === shipping) break;
        shipping = next;
    }
    return shipping;
}
