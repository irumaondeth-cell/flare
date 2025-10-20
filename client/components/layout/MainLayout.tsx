import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { currentUser, logout, ensureDefaultAdmin } from "@/lib/auth";
import { useEffect, useState } from "react";

function Brand() {
  return (
    <Link to="/" className="inline-flex items-center gap-2">
      <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-accent shadow-inner" />
      <span className="font-extrabold tracking-tight text-lg">QR Inventario</span>
    </Link>
  );
}

function NavItem({ to, children }: { to: string; children: React.ReactNode }) {
  const location = useLocation();
  const active = location.pathname === to;
  return (
    <NavLink
      to={to}
      className={cn(
        "px-3 py-2 rounded-md text-sm font-medium transition-colors",
        active
          ? "bg-primary/10 text-primary"
          : "text-foreground/70 hover:text-foreground hover:bg-foreground/5",
      )}
    >
      {children}
    </NavLink>
  );
}

export default function MainLayout() {
  return (
    <div className="min-h-dvh grid grid-rows-[auto_1fr_auto] bg-background text-foreground">
      <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center justify-between">
          <Brand />
          <nav className="flex items-center gap-1">
            <NavItem to="/">Inicio</NavItem>
            <NavItem to="/reportes">Reportes</NavItem>
          </nav>
        </div>
      </header>

      <main className="relative">
        <div className="absolute inset-0 -z-10 [mask-image:radial-gradient(60%_60%_at_50%_0%,black,transparent)]">
          <div className="h-64 bg-gradient-to-b from-primary/15 to-transparent" />
        </div>
        <div className="container mx-auto py-8">
          <Outlet />
        </div>
      </main>

      <footer className="border-t bg-background/60">
        <div className="container mx-auto py-6 text-sm text-muted-foreground flex flex-col md:flex-row items-center justify-between gap-2">
          <p>
            © {new Date().getFullYear()} QR Inventario. Optimizado para lectura de códigos QR.
          </p>
          <p className="text-xs">Hecho con React + Tailwind</p>
        </div>
      </footer>
    </div>
  );
}
