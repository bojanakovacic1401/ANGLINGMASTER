import { Banknote, CheckCircle2, LockKeyhole, PackageOpen, ShoppingBag, Trash2, Truck } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Container } from "@/components/layout/Container";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { useAuthStore } from "@/features/auth/auth.store";
import { productNameForVariant, variantLabel } from "@/features/products/products.data";
import { useTheme } from "@/hooks/useTheme";
import { formatPrice } from "@/utils/formatPrice";
import { submitCheckout } from "./checkoutSubmission";
import { useCartStore } from "./cart.store";
import { useCheckoutStore } from "./checkout.store";
import { checkoutErrorMessage, type CreatedOrder } from "./order.service";
import { useCartProducts } from "./useCartProducts";
import { CartItemRow } from "./components/CartItemRow";
import { CheckoutChoice } from "./components/CheckoutChoice";
import { CheckoutSteps } from "./components/CheckoutSteps";
import { OrderSummary } from "./components/OrderSummary";
import { calculatePostaCcCodShipping, POSTA_CC_FREE_SHIPPING_THRESHOLD_RSD, POSTA_CC_MAX_VALUE_RSD, POSTA_CC_MAX_WEIGHT_GRAMS } from "./postaCcShipping";
import checkoutHeroDark from "@/assets/lifestyle/cart-hero-dark.png";
import checkoutHeroLight from "@/assets/lifestyle/cart-hero-light.png";

import { WholesaleCartPacks } from "@/features/wholesale/WholesaleCartPacks";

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

export function CheckoutFlowPage({ initialStep = 1 }: { initialStep?: number }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isCheckoutRoute = location.pathname === "/porucivanje";
  const user = useAuthStore((state) => state.user);
  const isWholesale = user?.customerType === "wholesale" && Boolean(user.wholesale);
  const items = useCartStore((state) => state.items);
  const adjustQuantity = useCartStore((state) => state.adjustQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const clearCart = useCartStore((state) => state.clearCart);
  const { products: cartProducts, loading: cartLoading, error: cartError, missingItems, retry: retryCart } = useCartProducts(items);

  const checkout = useCheckoutStore();
  const bindCheckoutAccount = useCheckoutStore((state) => state.bindAccount);
  const updateCheckout = useCheckoutStore((state) => state.update);
  const resetCheckout = useCheckoutStore((state) => state.reset);
  const [activeStep, setActiveStep] = useState(initialStep);
  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<CreatedOrder | null>(null);
  const renderedAccountRef = useRef<number | null | undefined>(undefined);

  useLayoutEffect(() => {
    const nextAccountId = user?.id ?? null;
    const accountChanged = renderedAccountRef.current !== undefined && renderedAccountRef.current !== nextAccountId;

    // The checkout form belongs to one authenticated account (or the guest
    // scope). useLayoutEffect clears stale identity/address data before the
    // switched account is painted, while submit also verifies the scope.
    bindCheckoutAccount(
      nextAccountId,
      user ? { firstName: user.name, lastName: user.lastname, email: user.email } : undefined,
    );
    renderedAccountRef.current = nextAccountId;

    if (accountChanged) {
      setSubmitError(null);
      setCompletedOrder(null);
      setActiveStep(initialStep);
    }
  }, [bindCheckoutAccount, initialStep, user?.id, user?.name, user?.lastname, user?.email]);


  const itemCount = cartProducts.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartProducts.reduce((sum, item) => sum + item.lineTotal, 0);
  const totalWeightGrams = cartProducts.reduce(
    (sum, item) => sum + item.product.shippingWeightGrams * item.quantity,
    0,
  );
  const calculatedShipping = isWholesale ? Number(user!.wholesale!.shippingCost) : calculatePostaCcCodShipping(subtotal, totalWeightGrams);
  const shipping = calculatedShipping ?? 0;
  const shippingUnavailable = cartProducts.length > 0 && calculatedShipping === null;
  const hasPackProblem = cartProducts.some(line => isWholesale
    ? !line.pack || !line.product.wholesale?.enabled || line.pack.size !== line.product.wholesale.packSize || !line.product.wholesale.allowedVariantIds.includes(line.variantId) || (line.product.wholesale.mode !== "both" && line.pack.mode !== line.product.wholesale.mode)
    : Boolean(line.pack));
  const hasStockProblem = useMemo(() => hasPackProblem || cartProducts.some(item =>
    cartProducts.filter(line => line.productId === item.productId && line.variantId === item.variantId).reduce((sum, line) => sum + line.quantity, 0) > item.availableStock || item.availableStock <= 0
  ), [cartProducts, hasPackProblem]);

  useEffect(() => {
    if (!isCheckoutRoute || completedOrder || submitting || submittingRef.current || cartLoading || cartError || missingItems.length) return;
    const state = useCheckoutStore.getState();
    if (!state.scopeReady) return;

    const validationError = validateCheckout(state, items.length, hasStockProblem, subtotal, totalWeightGrams, isWholesale);
    if (validationError) {
      navigate("/korpa", { replace: true });
    }
  }, [cartError, cartLoading, completedOrder, submitting, hasStockProblem, isCheckoutRoute, items.length, missingItems.length, navigate, subtotal, totalWeightGrams, isWholesale]);

  const prepareCheckout = () => {
    setSubmitError(null);

    if (cartLoading || cartError || missingItems.length) {
      setSubmitError("Sačekaj da se sve stavke korpe uspešno učitaju.");
      return null;
    }

    const expectedAccountId = user?.id ?? null;
    const currentCheckout = useCheckoutStore.getState();
    if (!currentCheckout.scopeReady || currentCheckout.accountId !== expectedAccountId) {
      bindCheckoutAccount(
        expectedAccountId,
        user ? { firstName: user.name, lastName: user.lastname, email: user.email } : undefined,
      );
      setSubmitError("Nalog je promenjen u drugom tabu. Proveri podatke za dostavu pre poručivanja.");
      return null;
    }

    const validationError = validateCheckout(
      currentCheckout,
      items.length,
      hasStockProblem,
      subtotal,
      totalWeightGrams,
      isWholesale,
    );
    if (validationError) {
      setSubmitError(validationError);
      return null;
    }

    return { expectedAccountId, currentCheckout };
  };

  const handleReviewOrder = () => {
    if (submittingRef.current) return;
    const prepared = prepareCheckout();
    if (!prepared) return;

    // Ovaj korak NIKADA ne kreira porudžbinu. Samo otvara read-only pregled.
    setActiveStep(3);
    navigate("/porucivanje");
  };

  const handleConfirmOrder = async () => {
    if (submittingRef.current) return;
    const prepared = prepareCheckout();
    if (!prepared) return;

    const { expectedAccountId, currentCheckout } = prepared;
    const expectedCart = useCartStore.getState();
    submittingRef.current = true;
    setSubmitting(true);

    try {
      const payload = {
        items: items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          ...(item.pack ? { pack: item.pack } : {}),
          quantity: item.quantity,
        })),
        paymentMethod: "cash" as const,
        shippingMethod: "delivery" as const,
        customerName: `${currentCheckout.firstName.trim()} ${currentCheckout.lastName.trim()}`.trim(),
        customerEmail: currentCheckout.email.trim(),
        customerPhone: currentCheckout.phone.trim(),
        addressLine: currentCheckout.address.trim(),
        city: currentCheckout.city.trim(),
        postalCode: currentCheckout.postalCode.trim(),
        countryCode: "RS" as const,
        termsAccepted: true as const,
      };

      const created = await submitCheckout(payload, expectedAccountId, expectedCart);

      try {
        sessionStorage.setItem("angling-master-last-order-reference", created.order.orderNumber);
      } catch {
        /* Order is already complete. */
      }

      resetCheckout();
      setActiveStep(4);

      if (user) {
        navigate(`/nalog/porudzbine?created=${encodeURIComponent(created.order.orderNumber)}`);
      } else {
        setCompletedOrder(created);
      }
    } catch (error) {
      setSubmitError(checkoutErrorMessage(error));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const deliveryPanel = (
    <section className="checkout-panel p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <Truck size={21} className="text-brand-500" />
        <h2 className="text-lg font-black text-[var(--text)]">Dostava</h2>
      </div>
      <CheckoutChoice
        checked
        onChange={() => undefined}
        icon={<Truck size={20} />}
        title={isWholesale ? "Dogovorena B2B dostava" : "Pošta Srbije – CC / otkupni paket"}
        description={`Dostava na adresu · ukupna masa ${(totalWeightGrams / 1000).toFixed(2)} kg`}
        trailing={
          shippingUnavailable
            ? <strong className="text-sm text-rose-500">Nije dostupno</strong>
            : <strong className="text-sm text-[var(--text)]">{shipping === 0 && (isWholesale || subtotal >= POSTA_CC_FREE_SHIPPING_THRESHOLD_RSD) ? "Bez naplate" : `${shipping.toFixed(2)} RSD`}</strong>
        }
      />
      <p className="mt-3 text-xs leading-5 text-[var(--text-muted)]">
        {isWholesale ? "Za vašu firmu važi unapred dogovoren iznos dostave po porudžbini, prikazan iznad. Organizaciju prevoza potvrđujemo direktno sa vama." : "Za robu u vrednosti od 5.000 RSD i više dostava je besplatna. Ispod tog praga poštarina se obračunava prema masi korpe, vrednosti pošiljke i naknadi za pouzeće. Maksimum za ovu uslugu je 31,5 kg i 50.000 RSD označene vrednosti."}
      </p>
    </section>
  );

  const paymentPanel = (
    <section className="checkout-panel p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <Banknote size={21} className="text-brand-500" />
        <h2 className="text-lg font-black text-[var(--text)]">Način plaćanja</h2>
      </div>
      <CheckoutChoice
        checked
        onChange={() => undefined}
        icon={<Banknote size={20} />}
        title={isWholesale ? "Plaćanje pri preuzimanju" : "Pouzećem"}
        description={isWholesale ? "Plaćanje prilikom dogovorene isporuke / preuzimanja robe" : "Plaćanje kuriru / poštaru prilikom preuzimanja pošiljke"}
      />
      <p className="mt-3 text-xs leading-5 text-[var(--text-muted)]">Plaćanje se vrši prilikom preuzimanja pošiljke.</p>
    </section>
  );

  const cartSidebar = (
    <aside className="space-y-4 self-start lg:sticky lg:top-28">
      <OrderSummary
        subtotal={subtotal}
        shipping={shipping}
        onContinue={handleReviewOrder}
        actionLabel="Pregledaj porudžbinu"
        loading={false}
        disabled={hasStockProblem || shippingUnavailable}
        shippingUnavailable={shippingUnavailable}
      />
      {deliveryPanel}
      {paymentPanel}
    </aside>
  );

  const reviewSidebar = (
    <aside className="space-y-4 self-start lg:sticky lg:top-28">
      <section className="checkout-panel border-brand-500/35 p-5 sm:p-6">
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-500">Finalna potvrda</p>
        <h2 className="font-brand mt-1 text-2xl text-[var(--text)]">Sve je spremno</h2>
        <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
          Ovo je poslednji korak. Klik na dugme ispod sada stvarno kreira porudžbinu i rezerviše robu.
        </p>

        <div className="my-4 h-px bg-[var(--border)]" />
        <dl className="space-y-3 text-sm">
          <div className="flex items-center justify-between gap-4"><dt className="text-[var(--text-muted)]">Proizvodi</dt><dd className="font-bold text-[var(--text)]">{formatPrice(subtotal)}</dd></div>
          <div className="flex items-center justify-between gap-4"><dt className="text-[var(--text-muted)]">Dostava</dt><dd className="font-bold text-[var(--text)]">{shippingUnavailable ? "Nije dostupno" : shipping === 0 ? "Besplatno" : formatPrice(shipping)}</dd></div>
        </dl>
        <div className="my-5 h-px bg-[var(--border)]" />
        <div className="flex items-end justify-between gap-4">
          <span className="text-base font-black text-[var(--text)]">Za plaćanje</span>
          <span className="text-2xl font-black text-brand-500 sm:text-3xl">{formatPrice(subtotal + shipping)}</span>
        </div>

        {submitError ? <p className="mt-4 rounded-xl border border-rose-500/25 bg-rose-500/5 px-4 py-3 text-sm font-semibold leading-5 text-rose-500">{submitError}</p> : null}

        <button
          type="button"
          onClick={handleConfirmOrder}
          disabled={submitting || hasStockProblem || shippingUnavailable}
          className="mt-5 inline-flex h-[52px] w-full items-center justify-center rounded-xl bg-brand-500 px-5 text-sm font-black text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Kreiranje porudžbine..." : "Potvrdi i kreiraj porudžbinu"}
          {!submitting ? <span className="ml-2 text-xl">→</span> : null}
        </button>

        <button
          type="button"
          onClick={() => { setSubmitError(null); navigate("/korpa"); }}
          disabled={submitting}
          className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-xl border border-[var(--border)] px-4 text-xs font-black text-[var(--text)] transition hover:border-brand-500 hover:text-brand-500 disabled:opacity-50"
        >
          ← Vrati se i izmeni podatke
        </button>

        <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-[var(--text-muted)]">
          <LockKeyhole size={14} className="shrink-0 text-brand-500" /> Porudžbina se ne kreira pre ovog klika.
        </p>
      </section>
      {deliveryPanel}
      {paymentPanel}
    </aside>
  );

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
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-white/94 via-white/72 to-transparent dark:from-[var(--hero-bg)]/97 dark:via-[var(--hero-bg)]/78 dark:to-transparent" />
        <Container className="relative flex h-full min-h-[210px] flex-col justify-center py-6 sm:min-h-[230px] lg:min-h-[245px] lg:py-7">
          <Breadcrumbs items={[{ label: "Početna", href: "/" }, { label: "Korpa i poručivanje" }]} />
          <div className="mt-3 max-w-[760px] sm:mt-4">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.34em] text-brand-500 sm:text-xs">ANGLING MASTER</p>
            <h1 className="font-brand text-4xl leading-[0.95] text-[var(--text)] sm:text-5xl lg:text-[56px]">{isCheckoutRoute ? "Pregled porudžbine" : "Korpa i poručivanje"}</h1>
            <p className="mt-2 max-w-[650px] text-sm font-medium text-[var(--text-muted)] sm:mt-3 sm:text-base lg:text-lg">{isCheckoutRoute ? "Proveri sve podatke. Porudžbina se kreira tek kada klikneš finalnu potvrdu." : "Unesi podatke za dostavu, pa pre slanja proveri celu porudžbinu."}</p>
          </div>
        </Container>
      </section>

      <Container className="py-7 sm:py-9">
        <CheckoutSteps
          activeStep={activeStep}
          onChange={(step) => {
            if (isCheckoutRoute && step <= 2) {
              navigate("/korpa");
              return;
            }
            if (!isCheckoutRoute && step <= 2) setActiveStep(step);
          }}
        />
      </Container>

      <Container className="pb-12 lg:pb-16">
        {completedOrder ? (
          <section className="checkout-panel brand-pattern mx-auto max-w-3xl p-7 text-center sm:p-10">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-500"><CheckCircle2 size={34} /></span>
            <p className="mt-5 text-xs font-black uppercase tracking-[0.22em] text-brand-500">Porudžbina primljena</p>
            <h2 className="font-brand mt-2 text-3xl text-[var(--text)] sm:text-4xl">Hvala na porudžbini</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[var(--text-muted)]">Porudžbina je uspešno kreirana. Potvrda i dalje informacije biće poslati na <strong className="text-[var(--text)]">{completedOrder.order.customerEmail}</strong>.</p>
            <div className="mx-auto mt-6 grid max-w-md gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4 text-left sm:grid-cols-2">
              <div><p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--text-muted)]">Broj porudžbine</p><p className="mt-1 break-all text-sm font-bold text-[var(--text)]">{completedOrder.order.orderNumber}</p></div>
              <div className="sm:text-right"><p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--text-muted)]">Ukupno</p><p className="mt-1 text-lg font-black text-brand-500">{Number(completedOrder.order.totalAmount).toFixed(2)} RSD</p></div>
            </div>
            <Link to="/proizvodi" className="mt-7 inline-flex h-12 items-center gap-2 rounded-xl bg-brand-500 px-6 text-sm font-black text-white transition hover:bg-brand-600"><ShoppingBag size={18} /> Nastavi kupovinu</Link>
          </section>
        ) : cartLoading ? (
          <div className="grid min-h-[420px] place-items-center"><div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div>
        ) : cartError || missingItems.length > 0 ? (
          <section className="checkout-panel p-7" role="alert">
            <h2 className="font-brand text-2xl">Korpa je sačuvana</h2>
            <p className="mt-3">{cartError ?? "Neke stavke više nisu dostupne. Ukloni ih pre nastavka poručivanja."}</p>
            {missingItems.map(item => <div key={`${item.productId}:${item.variantId}:${item.pack?.id ?? "retail"}`} className="mt-3 flex items-center gap-4">
              <span>Proizvod #{item.productId}{item.variantId ? `, varijanta #${item.variantId}` : ""}</span>
              <button type="button" onClick={() => item.pack ? useCartStore.getState().removePack(item.pack.id) : removeItem(item.productId, item.variantId)} className="text-brand-500">Ukloni nedostupnu stavku</button>
            </div>)}
            <button type="button" onClick={retryCart} className="mt-5 rounded-lg bg-brand-500 px-5 py-3 font-bold">Pokušaj ponovo</button>
          </section>
        ) : cartProducts.length === 0 ? (
          <div className="checkout-panel brand-pattern grid min-h-[420px] place-items-center p-8 text-center">
            <div><PackageOpen size={44} className="mx-auto text-brand-500" /><h2 className="font-brand mt-4 text-3xl text-[var(--text)]">Tvoja korpa je prazna</h2><p className="mt-2 text-sm text-[var(--text-muted)]">Dodaj proizvode iz ponude i vrati se ovde da završiš kupovinu.</p><Link to="/proizvodi" className="mt-6 inline-flex h-12 items-center rounded-xl bg-brand-500 px-6 text-sm font-bold text-white hover:bg-brand-600">Pogledaj proizvode</Link></div>
          </div>
        ) : isCheckoutRoute ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.58fr)_minmax(310px,0.92fr)] xl:gap-7">
            <div className="min-w-0 space-y-6">
              <section className="checkout-panel overflow-hidden">
                <div className="border-b border-[var(--border)] px-5 py-5 sm:px-6">
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Pregled pre potvrde</p>
                  <h2 className="font-brand mt-1 text-2xl text-[var(--text)]">Proveri porudžbinu</h2>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                    Porudžbina još nije kreirana. Proveri proizvode i podatke, pa klikni <strong className="text-[var(--text)]">Potvrdi porudžbinu</strong>.
                  </p>
                </div>

                <div className="divide-y divide-[var(--border)] px-4 sm:px-5">
                  {cartProducts.map(({ product, variant, variantId, quantity, unitPrice, pack }) => {
                    const cover = theme === "dark"
                      ? product.coverDark ?? product.coverLight ?? product.images[0] ?? product.image
                      : product.coverLight ?? product.image ?? product.images[0] ?? product.coverDark;

                    return (
                      <article key={`${product.id}:${variantId ?? "base"}:${pack?.id ?? "retail"}`} className="flex items-center gap-4 py-4">
                        <div className="product-image-placeholder h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                          {cover
                            ? <img src={cover} alt="" className="h-full w-full object-cover object-center" />
                            : <span className="grid h-full w-full place-items-center text-xs font-black text-brand-500">AM</span>}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold leading-5 text-[var(--text)] sm:text-[15px]">{productNameForVariant(product.name, variant)}</p>
                          {variant ? <p className="mt-1 text-xs font-semibold text-brand-500">{variantLabel(variant)}</p> : null}
                          <p className="mt-1 text-xs text-[var(--text-muted)]">SKU: {variant?.sku ?? product.sku}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-semibold text-[var(--text-muted)]">{quantity} × {formatPrice(unitPrice)}{pack ? ` · ${pack.count} paketa (${quantity / pack.count} kom/paket)` : ""}</p>
                          <p className="mt-1 text-sm font-black text-brand-500">{formatPrice(unitPrice * quantity)}</p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>

              <section className="checkout-panel p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Podaci kupca</p>
                    <h2 className="font-brand mt-1 text-2xl text-[var(--text)]">Dostava na unetu adresu</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/korpa")}
                    className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-black text-[var(--text)] transition hover:border-brand-500 hover:text-brand-500"
                  >
                    ← Izmeni podatke
                  </button>
                </div>

                <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
                    <dt className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">Ime i prezime</dt>
                    <dd className="mt-1 text-sm font-bold text-[var(--text)]">{checkout.firstName.trim()} {checkout.lastName.trim()}</dd>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
                    <dt className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">Telefon</dt>
                    <dd className="mt-1 text-sm font-bold text-[var(--text)]">{checkout.phone.trim()}</dd>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
                    <dt className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">Email</dt>
                    <dd className="mt-1 break-all text-sm font-bold text-[var(--text)]">{checkout.email.trim()}</dd>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
                    <dt className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)]">Adresa</dt>
                    <dd className="mt-1 text-sm font-bold text-[var(--text)]">{checkout.address.trim()}, {checkout.postalCode.trim()} {checkout.city.trim()}</dd>
                  </div>
                </dl>

                <p className="mt-4 rounded-xl border border-brand-500/20 bg-brand-500/5 px-4 py-3 text-xs leading-5 text-[var(--text-muted)]">
                  {isWholesale ? "Prihvaćeni su Uslovi online kupovine i Politika privatnosti. Primenjuju se dogovorena B2B dostava i plaćanje pri preuzimanju." : "Prihvaćeni su Uslovi online kupovine i Politika privatnosti. Dostava je Poštom Srbije, a plaćanje pouzećem."}
                </p>
              </section>
            </div>

            {reviewSidebar}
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
                  <WholesaleCartPacks lines={cartProducts} />
                  {cartProducts.filter(line => !line.pack).map(({ product, variant, variantId, quantity, unitPrice, availableStock }) => (
                    <CartItemRow
                      key={`${product.id}:${variantId ?? "base"}`}
                      product={product}
                      variant={variant}
                      quantity={quantity}
                      unitPrice={unitPrice}
                      availableStock={availableStock}
                      onQuantityChange={(next) => adjustQuantity(product.id, variantId, next - quantity, availableStock)}
                      onRemove={() => removeItem(product.id, variantId)}
                    />
                  ))}
                </div>
                {cartError ? <p className="border-t border-[var(--border)] px-5 py-3 text-xs font-semibold text-rose-500">{cartError}</p> : null}
                {hasStockProblem ? <p className="border-t border-[var(--border)] px-5 py-3 text-xs font-semibold text-rose-500">{hasPackProblem ? "Korpa ne odgovara B2B pravilima vašeg naloga. Uklonite stare stavke i izaberite pakovanja na stranici proizvoda." : "Neki proizvod više nema dovoljnu količinu na stanju. Smanjite broj paketa ili uklonite proizvod."}</p> : null}
              </section>

              <section className="checkout-panel p-5 sm:p-6">
                <h2 className="font-brand text-2xl text-[var(--text)]">Vaši podaci</h2>
                {isWholesale && <div className="mt-4 rounded-xl border border-brand-500/25 p-4 text-sm"><strong>B2B · {user!.wholesale!.companyName}</strong><p>PIB {user!.wholesale!.pib} · MB {user!.wholesale!.registrationNumber}</p><p>{user!.wholesale!.address}, {user!.wholesale!.postalCode} {user!.wholesale!.city}</p><p className="mt-2 text-xs">Podaci firme su odobreni u adminu. Ispod možete uneti kontakt i adresu isporuke.</p></div>}
                {!user ? <div className="mt-4 rounded-xl border border-brand-500/25 bg-brand-500/8 p-4 text-sm text-[var(--text-muted)]">Možeš završiti porudžbinu bez kreiranja naloga. Potvrdu porudžbine dobićeš na uneti email.</div> : null}
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Input label="Ime" name="firstName" value={checkout.firstName} onChange={(e) => updateCheckout({ firstName: e.target.value })} placeholder="Unesite ime" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                  <Input label="Prezime" name="lastName" value={checkout.lastName} onChange={(e) => updateCheckout({ lastName: e.target.value })} placeholder="Unesite prezime" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                  <Input label="Email" name="email" type="email" value={checkout.email} onChange={(e) => updateCheckout({ email: e.target.value })} placeholder="vas@email.com" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                  <Input label="Telefon" name="phone" type="tel" value={checkout.phone} onChange={(e) => updateCheckout({ phone: e.target.value })} placeholder="+381 6X XXX XX XX" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                  <Input label="Adresa" name="address" value={checkout.address} onChange={(e) => updateCheckout({ address: e.target.value })} placeholder="Ulica i broj" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                  <Input label="Grad" name="city" list="serbia-cities" value={checkout.city} onChange={(e) => updateCheckout({ city: e.target.value })} placeholder="Unesite ili izaberite grad" required onFocus={() => setActiveStep((step) => Math.max(step, 2))} />
                  <Input label="Poštanski broj" name="postalCode" value={checkout.postalCode} onChange={(e) => updateCheckout({ postalCode: e.target.value })} placeholder="11000" required />
                </div>
                <datalist id="serbia-cities">{cities.map((city) => <option key={city} value={city} />)}</datalist>
                <div className="mt-5 border-t border-[var(--border)] pt-5">
                  <Checkbox checked={checkout.termsAccepted} onChange={(event) => updateCheckout({ termsAccepted: event.target.checked })} label={<span>Prihvatam <Link to="/pravila-i-obrasci/uslovi-online-kupovine" target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} className="font-bold text-brand-500">Uslove online kupovine</Link> i <Link to="/pravila-i-obrasci/politika-privatnosti" target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} className="font-bold text-brand-500">Politiku privatnosti</Link>.</span>} />
                </div>
                {submitError ? <p className="mt-4 rounded-xl border border-rose-500/25 bg-rose-500/5 px-4 py-3 text-sm font-semibold text-rose-500">{submitError}</p> : null}
              </section>
            </div>

            {cartSidebar}
          </div>
        )}
      </Container>
    </>
  );
}

function validateCheckout(
  checkout: ReturnType<typeof useCheckoutStore.getState>,
  itemCount: number,
  stockProblem: boolean,
  subtotal: number,
  totalWeightGrams: number,
  isWholesale = false,
) {
  if (!itemCount) return "Korpa je prazna.";
  if (stockProblem) return "Ispravi količine proizvoda pre poručivanja.";
  if (!isWholesale && subtotal > POSTA_CC_MAX_VALUE_RSD) return "CC / otkupni paket Pošte podržava označenu vrednost do 50.000 RSD.";
  if (!isWholesale && totalWeightGrams > POSTA_CC_MAX_WEIGHT_GRAMS) return "Pošiljka prelazi maksimalnih 31,5 kg za CC paket.";
  if (!checkout.firstName.trim() || !checkout.lastName.trim()) return "Unesi ime i prezime.";
  if (!/^\S+@\S+\.\S+$/.test(checkout.email.trim())) return "Unesi ispravnu email adresu.";
  if (!checkout.phone.trim()) return "Unesi broj telefona.";
  if (!checkout.address.trim() || !checkout.city.trim() || !checkout.postalCode.trim()) return "Za dostavu su potrebni adresa, grad i poštanski broj.";
  if (!checkout.termsAccepted) return "Potrebno je prihvatiti uslove online kupovine.";
  return null;
}
