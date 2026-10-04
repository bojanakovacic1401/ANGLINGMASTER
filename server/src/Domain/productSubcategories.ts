import { HttpError } from "../Middleware/errorMiddleware";

export type ProductSubcategory = { category: string; name: string };

export function normalizeProductSubcategories(value: unknown, categories: string[]): ProductSubcategory[] {
    if (!Array.isArray(value) || value.length > 30) throw new HttpError(400, "Proizvod može imati najviše 30 podkategorija.");
    const result: ProductSubcategory[] = [];
    const keys = new Set<string>();
    for (const item of value) {
        if (!item || typeof item !== "object" || Array.isArray(item) || Object.keys(item).some(key => key !== "category" && key !== "name")
            || typeof item.category !== "string" || typeof item.name !== "string") throw new HttpError(400, "Neispravna podkategorija.");
        const name = item.name.trim();
        const parent = item.category.trim();
        const category = categories.find(c => c.toLowerCase() === parent.toLowerCase());
        if (!name || name.length > 80 || !category) throw new HttpError(400, "Podkategorija mora imati naziv i pripadati izabranoj kategoriji proizvoda.");
        const key = JSON.stringify([category.toLowerCase(), name.toLowerCase()]);
        if (!keys.has(key)) { result.push({ category, name }); keys.add(key); }
    }
    return result;
}
