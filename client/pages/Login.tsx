import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ensureDefaultAdmin, login, currentUser } from "@/lib/auth";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const nav = useNavigate();

  useEffect(() => {
    ensureDefaultAdmin();
    const u = currentUser();
    if (u) nav("/");
  }, []);

  const onSubmit = async (e: any) => {
    e.preventDefault();
    try {
      login(username.trim(), password);
      nav("/");
    } catch (err: any) {
      setError(err.message || "Error");
    }
  };

  return (
    <div className="max-w-md mx-auto">
      <h2 className="text-2xl font-bold mb-4">Iniciar sesión</h2>
      <form onSubmit={onSubmit} className="grid gap-3">
        <Input
          placeholder="Usuario"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <Input
          placeholder="Contraseña"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <div className="text-destructive text-sm">{error}</div>}
        <div className="flex gap-2">
          <Button type="submit">Entrar</Button>
        </div>
      </form>
    </div>
  );
}
