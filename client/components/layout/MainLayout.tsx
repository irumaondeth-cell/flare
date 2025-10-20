import { useEffect, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { cn } from "@/lib/utils";
import { currentUser, logout, ensureDefaultAdmin } from "@/lib/auth";

function Brand() {
  return (
    <Link to="/" className="inline-flex items-center gap-2">
      <img
        src="https://cdn.builder.io/api/v1/image/assets%2Fbc935e2524ea4945a77bead3b9a7fa28%2F297f9ef5a3214dd7b29fe12be13c80d8?format=webp&width=800"
        alt="SBH Logo"
        className="h-8 w-8 rounded-md object-contain"
      />
      <span className="font-extrabold tracking-tight text-lg">
        QR Inventario
      </span>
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
  const nav = useNavigate();
  const [user, setUser] = useState<any | null>(null);

  useEffect(() => {
    ensureDefaultAdmin();
    setUser(currentUser());
  }, []);

  const onLogout = () => {
    logout();
    setUser(null);
    nav("/login");
  };

  return (
    <div className="min-h-dvh grid grid-rows-[auto_1fr_auto] bg-background text-foreground">
      <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center justify-between">
          <Brand />
          <nav className="flex items-center gap-1">
            <NavItem to="/">Inicio</NavItem>
            <NavItem to="/reportes">Reportes</NavItem>
            {user?.role === "admin" && <NavItem to="/users">Usuarios</NavItem>}
            {user ? (
              <button
                className="ml-3 text-sm px-3 py-1 rounded-md bg-destructive/10 text-destructive"
                onClick={onLogout}
              >
                Cerrar sesión
              </button>
            ) : (
              <NavLink
                to="/login"
                className="px-3 py-2 rounded-md text-sm font-medium text-foreground/70 hover:text-foreground hover:bg-foreground/5"
              >
                Iniciar sesión
              </NavLink>
            )}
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
            © {new Date().getFullYear()} QR Inventario. Optimizado para lectura
            de códigos QR.
          </p>
          <p className="text-xs">Hecho con React + Tailwind</p>
        </div>
      </footer>
    </div>
  );
}
