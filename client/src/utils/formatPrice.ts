const formatter = new Intl.NumberFormat("sr-RS", {
  style: "currency",
  currency: "RSD",
  maximumFractionDigits: 0,
});

export function formatPrice(value: number) {
  return formatter.format(value);
}
