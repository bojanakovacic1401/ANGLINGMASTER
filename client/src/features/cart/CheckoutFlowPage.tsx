import { CreditCard, MapPin, PackageOpen, Store, Trash2, Truck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Container } from "@/components/layout/Container";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { useAuthStore } from "@/features/auth/auth.store";
import { useCartStore } from "./cart.store";
import { useCheckoutStore } from "./checkout.store";
import { checkoutErrorMessage, createOrder, startCardPayment, submitPaymentInstruction } from "./order.service";
import { useCartProducts } from "./useCartProducts";
import { CartItemRow } from "./components/CartItemRow";
import { CheckoutChoice } from "./components/CheckoutChoice";
import { CheckoutSteps } from "./components/CheckoutSteps";
import { OrderSummary } from "./components/OrderSummary";
import checkoutHeroDark from "@/assets/lifestyle/cart-hero-dark.png";
import checkoutHeroLight from "@/assets/lifestyle/cart-hero-light.png";

const cities = [
  "Aleksandrovac", "Aleksinac", "Aranđelovac", "Apatin", "Arilje", "Bačka Palanka", "Bačka Topola", "Bački Petrovac", "Bajina Bašta", "Batočina",
  "Bečej", "Bela Crkva", "Beograd", "Blace", "Bogatić", "Boljevac", "Bor", "Bosilegrad", "Brus", "Bujanovac", "Čačak", "Čajetina",
  "Ćićevac", "Ćuprija", "Despotovac", "Dimitrovgrad", "Doljevac", "Gadžin Han", "Gornji Milanovac", "Inđija", "Irig", "Ivanjica", "Jagodina",
  "Kanjiža", "Kikinda", "Kladovo", "Knić", "Knjaževac", "Koceljeva", "Kosjerić", "Kovačica", "Kovin", "Kragujevac", "Kraljevo", "Krupanj",
  "Kruševac", "Kučevo", "Kuršumlija", "Lajkovac", "Lapovo", "Lebane", "Leskovac", "Loznica", "Lučani", "Ljig", "Ljubovija", "Majdanpek",
  "Mali Iđoš", "Mali Zvornik", "Mladenovac", "Negotin", "Niš", "Nova Crnja", "Nova Varoš", "Novi Bečej", "Novi Pazar", "Novi Sad", "Odžaci",
  "Opovo", "Paraćin", "Pećinci", "Petrovac na Mlavi", "Pirot", "Požarevac", "Požega", "Preševo", "Priboj", "Prijepolje", "Prokuplje", "Rača",
  "Raška", "Rekovac", "Ruma", "Senta", "Sečanj", "Sjenica", "Smederevo", "Smederevska Palanka", "Sombor", "Srbobran", "Sremska Mitrovica",
  "Sremski Karlovci", "Stara Pazova", "Subotica", "Surdulica", "Svilajnac", "Svrljig", "Temerin", "Titel", "Topola", "Trstenik", "Tutin", "Ub",
  "Užice", "Valjevo", "Varvarin", "Velika Plana", "Veliko Gradište", "Vladimirci", "Vladičin Han", "Vlasotince", "Vranje", "Vrbas", "Vrnjačka Banja",
  "Vršac", "Zaječar", "Žabalj", "Žagubica", "Žitište", "Žitorađa", "Zrenjanin",
];

const FREE_SHIPPING_THRESHOLD = 5000;
const SHIPPING_PRICE = 350;
const CHECKOUT_KEY_STORAGE = "angling-master-checkout-idempotency";
const CHECKOUT_SIGNATURE_STORAGE = "angling-master-checkout-signature";

function getOrCreateCheckoutKey(signature: string) {
  const existing = sessionStorage.getItem(CHECKOUT_KEY_STORAGE);
  const existingSignature = sessionStorage.getItem(CHECKOUT_SIGNATURE_STORAGE);
  if (existing && existing.length >= 16 && existingSignature === signature) return existing;
  const created = `checkout-${crypto.randomUUID()}`;
  sessionStorage.setItem(CHECKOUT_KEY_STORAGE, created);
  sessionStorage.setItem(CHECKOUT_SIGNATURE_STORAGE, signature);
  return created;
}

function clearCheckoutKey() {
  sessionStorage.removeItem(CHECKOUT_KEY_STORAGE);
  sessionStorage.removeItem(CHECKOUT_SIGNATURE_STORAGE);
}

function getOrCreatePaymentKey(orderId: number) {
  const storageKey = `angling-master-payment-idempotency-${orderId}`;
  const existing = sessionStorage.getItem(storageKey);
  if (existing && existing.length >= 16) return { storageKey, value: existing };
  const value = `payment-${crypto.randomUUID()}`;
  sessionStorage.setItem(storageKey, value);
  return { storageKey, value };
}

export function CheckoutFlowPage({ initialStep = 1 }: { initialStep?: number }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isCheckoutRoute = location.pathname === "/porucivanje";
  const user = useAuthStore((state) => state.user);
  const items = useCartStore((state) => state.items);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const clearCart = useCartStore((state) => state.clearCart);
  const { products: cartProducts, loading: cartLoading, error: cartError } = useCartProducts(items);

  const checkout = useCheckoutStore();
  const updateCheckout = useCheckoutStore((state) => state.update);
  const resetCheckout = useCheckoutStore((state) => state.reset);
  const [activeStep, setActiveStep] = useState(initialStep);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    updateCheckout({
      firstName: checkout.firstName || user.name,
      lastName: checkout.lastName || user.lastname,
      email: checkout.email || user.email,
    });
    // Only fill empty identity fields from the authenticated account.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (cartLoading) return;
    const resolvedKeys = new Set(cartProducts.map((item) => `${item.productId}:${item.variantId ?? "base"}`));
    items.forEach((item) => {
      if (!resolvedKeys.has(`${item.productId}:${item.variantId ?? "base"}`)) removeItem(item.productId, item.variantId);
    });
  }, [cartLoading, cartProducts, items, removeItem]);

  const itemCount = cartProducts.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartProducts.reduce((sum, item) => sum + item.lineTotal, 0);
  const qualifiesForFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;
  const shipping = checkout.shippingMethod === "courier" && subtotal > 0 && !qualifiesForFreeShipping ? SHIPPING_PRICE : 0;
  const hasStockProblem = useMemo(() => cartProducts.some((item) => item.quantity > item.availableStock || item.availableStock <= 0), [cartProducts]);

  const handleContinue = async () => {
    setSubmitError(null);
    if (!isCheckoutRoute) {
      navigate("/porucivanje");
      return;
    }

    if (!user) {
      navigate("/prijava", { state: { from: "/porucivanje" } });
      return;
    }

    const validationError = validateCheckout(checkout, items.length, hasStockProblem);
    if (validationError) {
      setSubmitError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        items: items.map((item) => ({ productId: item.productId, variantId: item.variantId, quantity: item.quantity })),
        paymentMethod: checkout.paymentMethod,
        shippingMethod: checkout.shippingMethod === "courier" ? "delivery" as const : "store" as const,
        customerName: `${checkout.firstName.trim()} ${checkout.lastName.trim()}`.trim(),
        customerEmail: checkout.email.trim(),
        customerPhone: checkout.phone.trim(),
        addressLine: checkout.shippingMethod === "courier" ? checkout.address.trim() : null,
        city: checkout.shippingMethod === "courier" ? checkout.city.trim() : null,
        postalCode: checkout.shippingMethod === "courier" ? checkout.postalCode.trim() : null,
        countryCode: "RS" as const,
        termsAccepted: true as const,
      };
      const created = await createOrder(payload, getOrCreateCheckoutKey(JSON.stringify(payload)));

      sessionStorage.setItem("angling-master-last-order-id", String(created.order.id));

      if (checkout.paymentMethod === "card") {
        const paymentKey = getOrCreatePaymentKey(created.order.id);
        const payment = await startCardPayment(created.order.id, paymentKey.value);
        clearCart();
        resetCheckout();
        clearCheckoutKey();
        sessionStorage.removeItem(paymentKey.storageKey);
        if (payment.checkout) {
          submitPaymentInstruction(payment.checkout);
          return;
        }
        navigate("/payment/result");
        return;
      }

      clearCart();
      resetCheckout();
      clearCheckoutKey();
      navigate(`/nalog/porudzbine?created=${created.order.id}`);
    } catch (error) {
      setSubmitError(checkoutErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="checkout-hero relative min-h-[210px] overflow-hidden border-b border-[var(--border)] bg-[var(--hero-bg)] sm:min-h-[230px] lg:h-[245px]">
        <img
          src={checkoutHeroLight}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-[70%_center] dark:hidden"
        />
        <img
          src={checkoutHeroDark}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 hidden h-full w-full object-cover object-[70%_center] dark:block"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-white/94 via-white/72 to-transparent dark:from-[#070a0d]/96 dark:via-[#070a0d]/74 dark:to-transparent" />
        <Container className="relative flex h-full min-h-[210px] flex-col justify-center py-6 sm:min-h-[230px] lg:min-h-[245px] lg:py-7">
          <Breadcrumbs items={[{ label: "Početna", href: "/" }, { label: "Korpa i poručivanje" }]} />
          <div className="mt-3 max-w-[760px] sm:mt-4">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.34em] text-brand-500 sm:text-xs">ANGLING MASTER</p>
            <h1 className="font-brand text-4xl leading-[0.95] text-[var(--text)] sm:text-5xl lg:text-[56px]">Korpa i poručivanje</h1>
            <p className="mt-2 max-w-[650px] text-sm font-medium text-[var(--text-muted)] sm:mt-3 sm:text-base lg:text-lg">Još samo par koraka do tvoje nove ribolovačke opreme.</p>
          </div>
        </Container>
      </section>

      <Container className="py-7 sm:py-9"><CheckoutSteps activeStep={activeStep} onChange={setActiveStep} /></Container>

      <Container className="pb-12 lg:pb-16">
        {cartLoading ? (
          <div className="grid min-h-[420px] place-items-center"><div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div>
        ) : cartProducts.length === 0 ? (
          <div className="checkout-panel brand-pattern grid min-h-[420px] place-items-center p-8 text-center">
            <div><PackageOpen size={44} className="mx-auto text-brand-500" /><h2 className="font-brand mt-4 text-3xl text-[var(--text)]">Tvoja korpa je prazna</h2><p className="mt-2 text-sm text-[var(--text-muted)]">Dodaj proizvode iz ponude i vrati se ovde da završiš kupovinu.</p><Link to="/proizvodi" className="mt-6 inline-flex h-12 items-center rounded-xl bg-brand-500 px-6 text-sm font-bold text-white hover:bg-brand-600">Pogledaj proizvode</Link></div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.58fr)_minmax(310px,0.92fr)] xl:gap-7">
            <div className="min-w-0 space-y-6">
              <section className="checkout-panel overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-5 sm:px-6">
                  <h2 className="font-brand text-2xl text-[var(--text)]">Vaša korpa <span className="font-sans text-base font-normal not-italic text-[var(--text-muted)]">({itemCount} proizvoda)</span></h2>
                  <button type="button" onClick={clearCart} className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)] transition hover:text-brand-500"><Trash2 size={15} /> Obriši korpu</button>
                </div>
                <div className="px-4 sm:px-5">
                  {cartProducts.map(({ product, variant, variantId, quantity, unitPrice, availableStock }) => (
                    <CartItemRow
                      key={`${product.id}:${variantId ?? "base"}`}
                      product={product}
                      variant={variant}
                      quantity={quantity}
                      unitPrice={unitPrice}
                      availableStock={availableStock}
                      onQuantityChange={(next) => setQuantity(product.id, variantId, next)}
                      onRemove={() => removeItem(product.id, variantId)}
                    />
                  ))}
                </div>
                {cartError ? <p className="border-t border-[var(--border)] px-5 py-3 text-xs font-semibold text-rose-500">{cartError}</p> : null}
                {hasStockProblem ? <p className="border-t border-[var(--border)] px-5 py-3 text-xs font-semibold text-rose-500">Neki proizvod više nema dovoljnu količinu na stanju. Smanji količinu ili ukloni proizvod.</p> : null}
              </section>

              <section className="checkout-panel p-5 sm:p-6">
                <h2 className="font-brand text-2xl text-[var(--text)]">Vaši podaci</h2>
                {!user && isCheckoutRoute ? <div className="mt-4 rounded-xl border border-brand-500/25 bg-brand-500/8 p-4 text-sm text-[var(--text-muted)]">Backend zahteva prijavljen nalog za kreiranje porudžbine. Podatke možeš popuniti sada, a zatim će te dugme odvesti na prijavu.</div> : null}
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Input label="Ime" name="firstName" value={checkout.firstName} onChange={(e) => updateCheckout({ firstName: e.target.value })} placeholder="Unesite ime" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                  <Input label="Prezime" name="lastName" value={checkout.lastName} onChange={(e) => updateCheckout({ lastName: e.target.value })} placeholder="Unesite prezime" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                  <Input label="Email" name="email" type="email" value={checkout.email} onChange={(e) => updateCheckout({ email: e.target.value })} placeholder="vas@email.com" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                  <Input label="Telefon" name="phone" type="tel" value={checkout.phone} onChange={(e) => updateCheckout({ phone: e.target.value })} placeholder="+381 6X XXX XX XX" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                  {checkout.shippingMethod === "courier" ? <>
                    <Input label="Adresa" name="address" value={checkout.address} onChange={(e) => updateCheckout({ address: e.target.value })} placeholder="Ulica i broj" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                    <Input label="Grad" name="city" list="serbia-cities" value={checkout.city} onChange={(e) => updateCheckout({ city: e.target.value })} placeholder="Unesite ili izaberite grad" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                    <Input label="Poštanski broj" name="postalCode" value={checkout.postalCode} onChange={(e) => updateCheckout({ postalCode: e.target.value })} placeholder="11000" required />
                  </> : null}
                </div>
                <datalist id="serbia-cities">{cities.map((city) => <option key={city} value={city} />)}</datalist>
                <div className="mt-5 border-t border-[var(--border)] pt-5">
                  <Checkbox checked={checkout.termsAccepted} onChange={(event) => updateCheckout({ termsAccepted: event.target.checked })} label={<span>Prihvatam <Link to="/pravila-i-obrasci/uslovi-online-kupovine" className="font-bold text-brand-500">Uslove online kupovine</Link> i <Link to="/pravila-i-obrasci/politika-privatnosti" className="font-bold text-brand-500">Politiku privatnosti</Link>.</span>} />
                </div>
                {submitError ? <p className="mt-4 rounded-xl border border-rose-500/25 bg-rose-500/5 px-4 py-3 text-sm font-semibold text-rose-500">{submitError}</p> : null}
              </section>
            </div>

            <aside className="space-y-4 self-start lg:sticky lg:top-28">
              <OrderSummary subtotal={subtotal} shipping={shipping} onContinue={handleContinue} actionLabel={isCheckoutRoute ? (user ? "Potvrdi porudžbinu" : "Prijavi se za poručivanje") : "Nastavi na poručivanje"} loading={submitting} disabled={hasStockProblem} />

              <section className="checkout-panel p-5 sm:p-6">
                <div className="mb-4 flex items-center gap-2"><Truck size={21} className="text-brand-500" /><h2 className="text-lg font-black text-[var(--text)]">Način dostave</h2></div>
                <div className="space-y-2.5">
                  <CheckoutChoice checked={checkout.shippingMethod === "courier"} onChange={() => { updateCheckout({ shippingMethod: "courier" }); setActiveStep((step) => Math.max(step, 3)); }} icon={<Truck size={20} />} title="Brza dostava" description="Isporuka na adresu" trailing={qualifiesForFreeShipping ? <strong className="text-sm text-emerald-600 dark:text-emerald-400">Besplatno</strong> : <strong className="text-sm text-[var(--text)]">350 RSD</strong>} />
                  <CheckoutChoice checked={checkout.shippingMethod === "pickup"} onChange={() => { updateCheckout({ shippingMethod: "pickup" }); setActiveStep((step) => Math.max(step, 3)); }} icon={<MapPin size={20} />} title="Preuzimanje u radnji" description="Lično preuzimanje" trailing={<strong className="text-sm text-emerald-600 dark:text-emerald-400">Besplatno</strong>} />
                </div>
                <p className="mt-3 text-xs leading-5 text-[var(--text-muted)]">Za robu u vrednosti od 5.000 RSD ili više dostava se obračunava kao besplatna, isto kao na backendu.</p>
              </section>

              <section className="checkout-panel p-5 sm:p-6">
                <div className="mb-4 flex items-center gap-2"><CreditCard size={21} className="text-brand-500" /><h2 className="text-lg font-black text-[var(--text)]">Način plaćanja</h2></div>
                <div className="space-y-2.5">
                  <CheckoutChoice checked={checkout.paymentMethod === "card"} onChange={() => { updateCheckout({ paymentMethod: "card" }); setActiveStep(4); }} icon={<CreditCard size={20} />} title="Platnom karticom" description="Preusmeravanje na bezbednu stranicu procesora plaćanja" />
                  <CheckoutChoice checked={checkout.paymentMethod === "cash"} onChange={() => { updateCheckout({ paymentMethod: "cash" }); setActiveStep(4); }} icon={<Store size={20} />} title="Pouzećem" description="Plaćanje prilikom preuzimanja pošiljke" />
                </div>
              </section>
            </aside>
          </div>
        )}
      </Container>
    </>
  );
}

function validateCheckout(checkout: ReturnType<typeof useCheckoutStore.getState>, itemCount: number, stockProblem: boolean) {
  if (!itemCount) return "Korpa je prazna.";
  if (stockProblem) return "Ispravi količine proizvoda pre poručivanja.";
  if (!checkout.firstName.trim() || !checkout.lastName.trim()) return "Unesi ime i prezime.";
  if (!/^\S+@\S+\.\S+$/.test(checkout.email.trim())) return "Unesi ispravnu email adresu.";
  if (!checkout.phone.trim()) return "Unesi broj telefona.";
  if (checkout.shippingMethod === "courier" && (!checkout.address.trim() || !checkout.city.trim() || !checkout.postalCode.trim())) return "Za dostavu su potrebni adresa, grad i poštanski broj.";
  if (!checkout.termsAccepted) return "Potrebno je prihvatiti uslove online kupovine.";
  return null;
}
