import { HttpError } from "../Middleware/errorMiddleware";

export type WholesalePack = { id: string; mode: "fixed" | "mixed"; size: number; count: number };
export type WholesaleLine = { productId: number; variantId?: number | null; quantity: number; pack?: WholesalePack };
export type WholesaleRule = {
    productId: number; enabled: boolean; unitPrice: string; packSize: number;
    mode: "fixed" | "mixed" | "both"; allowedVariantIds: Array<number | null>;
    variantPrices: Record<string, string>;
};
export type WholesaleAccount = {
    userId: number; companyName: string; pib: string; registrationNumber: string;
    address: string; city: string; postalCode: string; phone: string;
    shippingCost: string; active: boolean;
};
export type WholesaleOrderSnapshot = {
    company: WholesaleAccount;
    packs: Array<WholesalePack & { productId: number; contents: Array<{
        variantId: number | null; quantity: number; sku: string; productName: string; unitPrice: string;
    }> }>;
};

/** Validate the original groups before merging SKU quantities for stock locking. */
export function validateWholesalePacks(lines: WholesaleLine[], rules: Map<number, WholesaleRule>, wholesale: boolean): void {
    if (!wholesale) {
        if (lines.some(line => line.pack !== undefined)) throw new HttpError(403, "Veleprodajni paketi zahtevaju odobren B2B nalog.");
        return;
    }
    const groups = new Map<string, WholesaleLine[]>();
    for (const line of lines) {
        const rule = rules.get(line.productId);
        const pack = line.pack;
        if (!rule?.enabled || !pack) throw new HttpError(409, "Za B2B kupovinu izaberite dostupno veleprodajno pakovanje na stranici proizvoda.");
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(pack.id) ||
            !["fixed", "mixed"].includes(pack.mode) || !Number.isInteger(pack.count) || pack.count < 1 || pack.count > 1000 ||
            !Number.isInteger(pack.size) || pack.size !== rule.packSize ||
            (rule.mode !== "both" && rule.mode !== pack.mode)) throw new HttpError(400, "Pravila pakovanja su promenjena ili paket nije ispravan. Ponovo sastavite paket.");
        if (!rule.allowedVariantIds.includes(line.variantId ?? null)) throw new HttpError(400, "Varijanta nije dozvoljena u ovom B2B paketu.");
        if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 1000 || line.quantity % pack.count !== 0) throw new HttpError(400, "Količina ne odgovara broju paketa.");
        groups.set(pack.id, [...(groups.get(pack.id) ?? []), line]);
    }
    for (const group of groups.values()) {
        const first = group[0], pack = first.pack!;
        const variants = new Set<number | null>();
        for (const line of group) {
            if (line.productId !== first.productId || line.pack!.id !== pack.id || line.pack!.mode !== pack.mode || line.pack!.size !== pack.size || line.pack!.count !== pack.count) throw new HttpError(400, "Stavke paketa moraju imati ista pravila i isti proizvod.");
            const variantId = line.variantId ?? null;
            if (variants.has(variantId)) throw new HttpError(400, "Varijanta se ponavlja u istom paketu.");
            variants.add(variantId);
        }
        if (pack.mode === "fixed" && group.length !== 1) throw new HttpError(400, "Fiksni paket može sadržati samo jednu varijantu.");
        if (group.reduce((sum, line) => sum + line.quantity, 0) !== pack.size * pack.count) throw new HttpError(400, "Paket mora biti potpuno popunjen.");
    }
}
