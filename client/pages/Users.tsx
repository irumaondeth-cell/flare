import { useEffect, useState } from "react";
import {
  createUser,
  listUsers,
  ensureDefaultAdmin,
  currentUser,
} from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

export default function Users() {
  const nav = useNavigate();
  const [users, setUsers] = useState<any[]>([]);
  const [form, setForm] = useState({
    username: "",
    password: "",
    name: "",
    unidad: "",
    cargo: "",
    role: "registrar",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ensureDefaultAdmin();
    const u = currentUser();
    if (!u || u.role !== "admin") nav("/login");
    setUsers(listUsers());
  }, []);

  const reload = () => setUsers(listUsers());

  const submit = (e: any) => {
    e.preventDefault();
    try {
      createUser({
        username: form.username.trim(),
        password: form.password || "",
        role: form.role as any,
        name: form.name,
        unidadOrganica: form.unidad,
        cargo: form.cargo,
      });
      setForm({
        username: "",
        password: "",
        name: "",
        unidad: "",
        cargo: "",
        role: "registrar",
      });
      reload();
      setError(null);
    } catch (err: any) {
      setError(err.message || "Error");
    }
  };

  return (
    <div className="max-w-3xl mx-auto grid gap-6">
      <div>
        <h2 className="text-2xl font-bold">Gestión de usuarios</h2>
        <p className="text-sm text-muted-foreground">
          Crea usuarios que podrán registrar artículos. Solo administradores.
        </p>
      </div>

      <div className="rounded-lg border bg-card p-4">
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
          <Input
            placeholder="Usuario"
            value={form.username}
            onChange={(e) =>
              setForm((s) => ({ ...s, username: e.target.value }))
            }
          />
          <Input
            placeholder="Contraseña"
            type="password"
            value={form.password}
            onChange={(e) =>
              setForm((s) => ({ ...s, password: e.target.value }))
            }
          />
          <Input
            placeholder="Nombre"
            value={form.name}
            onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
          />
          <Input
            placeholder="Unidad orgánica"
            value={form.unidad}
            onChange={(e) => setForm((s) => ({ ...s, unidad: e.target.value }))}
          />
          <Input
            placeholder="Cargo"
            value={form.cargo}
            onChange={(e) => setForm((s) => ({ ...s, cargo: e.target.value }))}
          />

          <select
            value={form.role}
            onChange={(e) => setForm((s) => ({ ...s, role: e.target.value }))}
            className="border rounded-md px-2 py-1"
          >
            <option value="registrar">
              Registrador (puede registrar artículos)
            </option>
            <option value="user">Usuario</option>
            <option value="admin">Administrador</option>
          </select>

          <div className="md:col-span-2 flex gap-2">
            <Button type="submit">Crear usuario</Button>
            <Button
              variant="outline"
              onClick={() => {
                setForm({
                  username: "",
                  password: "",
                  name: "",
                  unidad: "",
                  cargo: "",
                  role: "registrar",
                });
                setError(null);
              }}
            >
              Limpiar
            </Button>
          </div>
          {error && <div className="text-destructive">{error}</div>}
        </form>
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h3 className="text-lg font-semibold mb-2">Usuarios registrados</h3>
        <ul className="divide-y">
          {users.map((u) => (
            <li
              key={u.username}
              className="py-2 flex justify-between items-center"
            >
              <div>
                <div className="font-semibold">
                  {u.name || u.username}{" "}
                  <span className="text-sm text-muted-foreground">
                    ({u.username})
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {u.unidadOrganica || "-"} • {u.cargo || "-"} • {u.role}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
