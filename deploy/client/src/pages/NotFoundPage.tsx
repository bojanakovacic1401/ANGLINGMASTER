import { Link } from "react-router-dom";
import { Container } from "@/components/layout/Container";

export function NotFoundPage() {
  return <Container className="flex min-h-[60vh] flex-col items-center justify-center py-16 text-center"><p className="text-sm font-bold tracking-[0.3em] text-brand-500">404</p><h1 className="mt-3 font-brand text-5xl font-black italic">Stranica nije pronađena</h1><Link to="/" className="mt-7 rounded-xl bg-brand-500 px-5 py-3 font-semibold text-white">Nazad na početnu</Link></Container>;
}
