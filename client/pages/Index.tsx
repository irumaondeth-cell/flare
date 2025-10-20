import { useEffect, useMemo, useState } from "react";
import QRScanner from "@/components/qr/QRScanner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { generateSku } from "@/lib/utils";
import { currentUser } from "@/lib/auth";

interface InventoryItem {
  id: string; // uuid
  name: string;
  sku: string; // from QR or manual
  quantity: number;
  location?: string;
  qr?: string; // raw QR content
  updatedAt: number;
  // registrador info
  registeredBy?: string;
  registeredName?: string;
  registeredUnidad?: string;
  registeredCargo?: string;
}

const STORAGE_KEY = "qr-inventory.items.v1";

function useInventory() {
  const [items, setItems] = useState<InventoryItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const add = (
    item: Omit<InventoryItem, "id" | "updatedAt"> & { id?: string },
  ) => {
    const id = item.id || crypto.randomUUID();
    const newItem: InventoryItem = {
      ...(item as any),
      id,
      updatedAt: Date.now(),
    };
    setItems((prev) => [newItem, ...prev]);
  };

  const update = (id: string, patch: Partial<InventoryItem>) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === id ? { ...it, ...patch, updatedAt: Date.now() } : it,
      ),
    );
  };

  const remove = (id: string) =>
    setItems((prev) => prev.filter((it) => it.id !== id));

  return { items, add, update, remove };
}

function parseQR(text: string): Partial<InventoryItem> {
  try {
    const data = JSON.parse(text);
    return {
      name: data.name || data.titulo || "",
      sku: data.sku || data.codigo || data.id || text,
      location: data.location || data.ubicacion || "",
      qr: text,
    };
  } catch {
    return { sku: text, qr: text };
  }
}

export default function Index() {
  const { items, add, update, remove } = useInventory();
  const [query, setQuery] = useState("");
  const [scanError, setScanError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<InventoryItem>>({ quantity: 1 });

  // Badge color for registrador info (teal or blue)
  const [badgeColor, setBadgeColor] = useState<"teal" | "blue">(
    () =>
      (localStorage.getItem("registradorBadgeColor") as "teal" | "blue") ||
      "teal",
  );
  useEffect(() => {
    try {
      localStorage.setItem("registradorBadgeColor", badgeColor);
    } catch {}
  }, [badgeColor]);

  // Filters
  const [filterUnidad, setFilterUnidad] = useState<string>("all");
  const [filterCargo, setFilterCargo] = useState<string>("all");
  const [filterUser, setFilterUser] = useState<string>("all");
  const [infoOpen, setInfoOpen] = useState(false);

  // Auto-generate SKU when opening manual add dialog and when name changes
  useEffect(() => {
    if (open) {
      setDraft((d) => ({ ...d, sku: generateSku(d.name || "") }));
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return items.filter((it) => {
      // text search
      const matchesQuery =
        !q ||
        it.name.toLowerCase().includes(q) ||
        it.sku.toLowerCase().includes(q) ||
        (it.location || "").toLowerCase().includes(q);
      if (!matchesQuery) return false;

      // unidad filter
      if (
        filterUnidad !== "all" &&
        (it.registeredUnidad || "") !== filterUnidad
      )
        return false;
      // cargo filter
      if (filterCargo !== "all" && (it.registeredCargo || "") !== filterCargo)
        return false;
      // user filter
      if (
        filterUser !== "all" &&
        (it.registeredBy || it.registeredName || "") !== filterUser
      )
        return false;

      return true;
    });
  }, [items, query, filterUnidad, filterCargo, filterUser]);

  const onScan = (text: string) => {
    setScanError(null);
    const suggestion = parseQR(text);
    // if SKU exists, quick increment; else open modal
    const existing = items.find((it) => it.sku === suggestion.sku);
    if (existing) {
      update(existing.id, {
        quantity: Math.max(0, existing.quantity + 1),
        qr: text,
      });
    } else {
      setDraft({ quantity: 1, ...suggestion });
      setOpen(true);
    }
  };

  const submitDraft = () => {
    const name = (draft.name || "").trim();
    let sku = (draft.sku || "").trim();
    const quantity = Number(draft.quantity || 0);
    if (!name) return;

    // Ensure SKU exists and is unique among current items (ignore self when editing)
    const baseSku = sku || generateSku(name);
    const existingSet = new Set(items.map((it) => it.sku));
    if (draft.id) {
      const self = items.find((it) => it.id === draft.id);
      if (self && self.sku) existingSet.delete(self.sku);
    }

    let unique = baseSku;
    let counter = 1;
    while (existingSet.has(unique)) {
      unique = `${baseSku}-${String(counter).padStart(2, "0")}`;
      counter += 1;
    }
    sku = unique;

    // If editing existing item
    if (draft.id) {
      const id = draft.id as string;
      const patch: Partial<InventoryItem> = {
        name,
        sku,
        quantity: isNaN(quantity) ? 0 : quantity,
        location: draft.location || "",
        photo: draft.photo || null,
        qr: draft.qr || `${window.location.origin}/item/${id}`,
      };
      update(id, patch);
      setOpen(false);
      setDraft({ quantity: 1 });
      return;
    }

    // registrador info from current user if available
    const id = crypto.randomUUID();
    const qr = draft.qr || `${window.location.origin}/item/${id}`;
    const registrador = currentUser();

    const newItem: InventoryItem = {
      id,
      name,
      sku,
      quantity: isNaN(quantity) ? 0 : quantity,
      location: draft.location || "",
      qr,
      photo: draft.photo || null,
      updatedAt: Date.now(),
      registeredBy: registrador?.username,
      registeredName: registrador?.name,
      registeredUnidad: registrador?.unidadOrganica,
      registeredCargo: registrador?.cargo,
    };
    add(newItem);
    setOpen(false);
    setDraft({ quantity: 1 });
  };

  return (
    <section className="space-y-8">
      <div className="grid gap-6 md:grid-cols-2 items-start">
        <div className="space-y-4">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
            Inventario con QR
          </h1>
          <p className="text-muted-foreground">
            Escanea códigos QR para agregar o actualizar artículos al instante.
            También puedes buscar y editar manualmente.
          </p>
          <div className="flex gap-2">
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button>Agregar manualmente</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>
                    {draft?.id ? "Editar artículo" : "Nuevo artículo"}
                  </DialogTitle>
                  <DialogDescription>
                    Completa los datos del artículo
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-2">
                  <div className="grid gap-2">
                    <Label htmlFor="sku">Código/SKU (automático)</Label>
                    <Input id="sku" value={draft.sku || ""} readOnly />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="name">Nombre</Label>
                    <Input
                      id="name"
                      value={draft.name || ""}
                      onChange={(e) =>
                        setDraft((d) => {
                          const name = e.target.value;
                          return { ...d, name, sku: generateSku(name) };
                        })
                      }
                    />
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    <div className="grid gap-2">
                      <Label htmlFor="qty">Cantidad</Label>
                      <Input
                        id="qty"
                        type="number"
                        min={0}
                        value={draft.quantity ?? 0}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            quantity: Number(e.target.value),
                          }))
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="loc">Ubicación</Label>
                      <Input
                        id="loc"
                        value={draft.location || ""}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, location: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label>Foto del objeto</Label>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center justify-center rounded-md border px-3 py-2 text-sm cursor-pointer hover:bg-accent/20">
                        Tomar foto (cámara)
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const reader = new FileReader();
                            reader.onload = () =>
                              setDraft((d) => ({
                                ...d,
                                photo: reader.result as string,
                              }));
                            reader.readAsDataURL(f);
                          }}
                        />
                      </label>

                      <label className="inline-flex items-center justify-center rounded-md border px-3 py-2 text-sm cursor-pointer hover:bg-accent/20">
                        Subir archivo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const reader = new FileReader();
                            reader.onload = () =>
                              setDraft((d) => ({
                                ...d,
                                photo: reader.result as string,
                              }));
                            reader.readAsDataURL(f);
                          }}
                        />
                      </label>

                      <div className="ml-auto">
                        {draft.photo ? (
                          <img
                            src={draft.photo}
                            alt="preview"
                            className="h-16 w-16 rounded-md object-cover border"
                          />
                        ) : (
                          <div className="h-16 w-16 rounded-md border grid place-items-center text-xs text-muted-foreground">
                            No hay foto
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button onClick={submitDraft}>Guardar</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-2">
          <div className="w-full md:w-80">
            <Input
              placeholder="Buscar por nombre, código o ubicación..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <select
            value={filterUnidad}
            onChange={(e) => setFilterUnidad(e.target.value)}
            className="border rounded-md px-2 py-1 bg-white"
          >
            <option value="all">Todas las Unidades</option>
            {Array.from(
              new Set(items.map((it) => it.registeredUnidad).filter(Boolean)),
            ).map((u) => (
              <option key={u} value={u as string}>
                {u}
              </option>
            ))}
          </select>

          <select
            value={filterCargo}
            onChange={(e) => setFilterCargo(e.target.value)}
            className="border rounded-md px-2 py-1 bg-white"
          >
            <option value="all">Todos los Cargos</option>
            {Array.from(
              new Set(items.map((it) => it.registeredCargo).filter(Boolean)),
            ).map((c) => (
              <option key={c} value={c as string}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={filterUser}
            onChange={(e) => setFilterUser(e.target.value)}
            className="border rounded-md px-2 py-1 bg-white"
          >
            <option value="all">Todos los Usuarios</option>
            {Array.from(
              new Set(
                items
                  .map((it) => it.registeredBy || it.registeredName)
                  .filter(Boolean),
              ),
            ).map((u) => (
              <option key={u} value={u as string}>
                {u}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  Info
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Ayuda - Filtros</DialogTitle>
                </DialogHeader>
                <div className="text-sm text-muted-foreground">
                  Usa los filtros para reducir la lista por Unidad orgánica,
                  Cargo o Usuario. El buscador permite buscar por nombre, SKU o
                  ubicación.
                </div>
                <DialogFooter>
                  <Button onClick={() => setInfoOpen(false)}>Cerrar</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFilterUnidad("all");
                setFilterCargo("all");
                setFilterUser("all");
                setQuery("");
              }}
            >
              Limpiar
            </Button>
          </div>
        </div>

        <div className="text-xs text-muted-foreground mt-1">
          Información: selecciona filtros para refinar resultados; pulsa "Info"
          para más detalles.
        </div>

        <div className="">
          <QRScanner
            onResult={onScan}
            onError={(e) => setScanError(e.message)}
          />
          {scanError && (
            <p className="mt-2 text-xs text-destructive">{scanError}</p>
          )}
        </div>
      </div>

      <Card>
        <CardHeader className="flex items-center justify-between gap-4 md:flex-row md:items-end">
          <div className="w-full">
            <CardTitle className="text-xl">Inventario</CardTitle>
          </div>
          <div className="w-full md:w-80">
            <div className="relative">
              <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={badgeColor === "teal"}
                  onClick={() => setBadgeColor("teal")}
                  className={`h-6 w-6 rounded-full flex items-center justify-center ${badgeColor === "teal" ? "ring-2 ring-offset-1 ring-teal-500" : ""} bg-teal-400`}
                  title="Teal"
                />
                <button
                  type="button"
                  aria-pressed={badgeColor === "blue"}
                  onClick={() => setBadgeColor("blue")}
                  className={`h-6 w-6 rounded-full flex items-center justify-center ${badgeColor === "blue" ? "ring-2 ring-offset-1 ring-blue-500" : ""} bg-blue-400`}
                  title="Blue"
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <div className="text-sm text-muted-foreground py-6">
              No hay artículos. Escanea un QR o agrega uno manualmente.
            </div>
          ) : (
            <ul className="divide-y">
              {filtered.map((it) => (
                <li
                  key={it.id}
                  className="py-3 grid grid-cols-1 md:grid-cols-[1fr_240px_auto] md:items-center gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">
                      <a
                        href={`/item/${it.id}`}
                        className="font-semibold hover:underline"
                      >
                        {it.name}
                      </a>
                      <span className="text-muted-foreground font-normal">
                        • {it.sku}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {it.location
                        ? `Ubicación: ${it.location}`
                        : "Sin ubicación"}
                    </p>
                  </div>

                  <div className="flex justify-center">
                    <div className="text-center">
                      <div
                        className={`inline-flex items-center justify-center gap-2 px-2 py-0.5 rounded-md text-xs font-semibold ${badgeColor === "teal" ? "bg-teal-100 text-teal-800" : "bg-blue-100 text-blue-800"}`}
                      >
                        <svg
                          className="h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                        <span>{it.registeredUnidad || "-"}</span>
                      </div>
                      <div className="mt-1 flex items-center justify-center gap-2">
                        <div
                          className={`inline-block px-2 py-0.5 rounded-md text-xs ${badgeColor === "teal" ? "bg-teal-50 text-teal-700" : "bg-blue-50 text-blue-700"}`}
                        >
                          {it.registeredName || it.registeredBy || "-"}
                        </div>
                        {it.registeredCargo ? (
                          <div
                            className={`inline-block px-2 py-0.5 rounded-md text-xs ${badgeColor === "teal" ? "bg-teal-50 text-teal-700" : "bg-blue-50 text-blue-700"}`}
                          >
                            {it.registeredCargo}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 justify-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDraft(it);
                        setOpen(true);
                      }}
                    >
                      Editar
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        update(it.id, {
                          quantity: Math.max(0, it.quantity - 1),
                        })
                      }
                    >
                      -1
                    </Button>
                    <span className="w-14 text-center text-sm font-semibold tabular-nums">
                      {it.quantity}
                    </span>
                    <Button
                      size="sm"
                      onClick={() =>
                        update(it.id, { quantity: it.quantity + 1 })
                      }
                    >
                      +1
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        navigator.clipboard.writeText(it.qr || it.sku)
                      }
                    >
                      Copiar QR
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => remove(it.id)}
                    >
                      Eliminar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
