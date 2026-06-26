"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearToken, getUser } from "@/lib/api";

const links = [
  { href: "/", label: "Home" },
  { href: "/nearby", label: "Nearby" },
  { href: "/routes", label: "Routes" },
  { href: "/chat", label: "AI Chat" },
  { href: "/crowdsource", label: "Contribute" },
  { href: "/profile", label: "Profile" },
];

export default function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const user = getUser();

  const logout = () => {
    clearToken();
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-brand-700">
          <span className="text-xl">🚌</span>
          <span className="hidden sm:inline">AI Smart Transport</span>
          <span className="sm:hidden">AST</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-lg px-2 py-1.5 sm:px-3 ${
                pathname === l.href ? "bg-brand-100 text-brand-800" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {l.label}
            </Link>
          ))}
          {user?.role === "admin" && (
            <Link href="/admin" className={`rounded-lg px-3 py-1.5 ${pathname === "/admin" ? "bg-brand-100 text-brand-800" : "text-slate-600 hover:bg-slate-100"}`}>
              Admin
            </Link>
          )}
        </nav>
        <div className="flex items-center gap-2 text-sm">
          {user ? (
            <>
              <span className="hidden text-slate-500 md:inline">{user.name}</span>
              <button onClick={logout} className="btn-secondary text-xs py-1.5">Logout</button>
            </>
          ) : (
            <Link href="/login" className="btn-primary text-xs py-1.5">Login</Link>
          )}
        </div>
      </div>
    </header>
  );
}
