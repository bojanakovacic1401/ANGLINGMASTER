/** Archived variants stay in the database for previous orders, but leave the editor. */
export function activeProductVariants<T extends { isActive: boolean }>(variants: T[]): T[] {
  return variants.filter(variant => variant.isActive);
}
