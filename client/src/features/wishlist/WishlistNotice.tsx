import { Heart, X } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useWishlistStore } from "./wishlist.store";

export function WishlistNotice() {
  const notice = useWishlistStore(state => state.notice);
  const dismiss = useWishlistStore(state => state.dismissNotice);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(dismiss, notice.error ? 8000 : 3500);
    return () => window.clearTimeout(timer);
  }, [notice, dismiss]);
  if (!notice) return null;
  return <div role={notice.error ? "alert" : "status"} className="fixed bottom-4 right-4 z-[120] w-[min(92vw,380px)] rounded-2xl border border-brand-500/35 bg-[var(--surface)] p-4 text-[var(--text)] shadow-2xl">
    <div className="flex items-start gap-3"><Heart className="mt-0.5 shrink-0 text-brand-500" size={21} /><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{notice.message}</p><Link to="/favoriti" onClick={dismiss} className="mt-2 inline-block text-sm font-bold text-brand-500">Pogledaj favorite</Link></div><button type="button" onClick={dismiss} aria-label="Zatvori obaveštenje o favoritima" className="grid h-8 w-8 shrink-0 place-items-center"><X size={18} /></button></div>
  </div>;
}
