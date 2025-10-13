import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { isCapacitorNative, scanBarcodeNative } from "@/lib/native";

export interface QRScannerProps {
  onResult: (text: string) => void;
  onError?: (err: Error) => void;
  autoStart?: boolean;
}

const hasBarcodeSupport = async () => {
  try {
    // @ts-ignore
    if (typeof window === "undefined" || !window.BarcodeDetector) return false;
    // @ts-ignore
    const formats: string[] = await window.BarcodeDetector.getSupportedFormats?.();
    return formats?.includes("qr_code") ?? false;
  } catch {
    return false;
  }
};

export default function QRScanner({ onResult, onError, autoStart }: QRScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [active, setActive] = useState(false);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const detectorRef = useRef<any>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    (async () => setSupported(await hasBarcodeSupport()))();
  }, []);

  const stop = useCallback(() => {
    setActive(false);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const stream = videoRef.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const detect = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !detectorRef.current) return;
    const v = videoRef.current;
    const c = canvasRef.current;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    ctx.drawImage(v, 0, 0, c.width, c.height);
    try {
      // @ts-ignore
      const codes = await detectorRef.current.detect(c);
      if (codes && codes.length) {
        onResult(codes[0].rawValue || codes[0].rawValue || "");
        stop();
        return;
      }
    } catch (e) {
      // ignore single-frame errors
    }
    rafRef.current = requestAnimationFrame(detect);
  }, [onResult, stop]);

  const start = useCallback(async () => {
    try {
      setPermissionDenied(false);

      // if running inside Capacitor/native wrapper, try native barcode scanner plugin
      try {
        const native = await isCapacitorNative();
        if (native) {
          const scanned = await scanBarcodeNative();
          if (scanned) {
            onResult(scanned);
          } else {
            onError?.(new Error("No se detectó código QR en la lectura nativa"));
          }
          return;
        }
      } catch (e) {
        // continue to web flow if native fails
      }

      // web flow using BarcodeDetector + getUserMedia
      // @ts-ignore
      const Detector = window.BarcodeDetector;
      if (!Detector) throw new Error("BarcodeDetector no soportado");
      detectorRef.current = new Detector({ formats: ["qr_code"] });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setActive(true);
      rafRef.current = requestAnimationFrame(detect);
    } catch (e: any) {
      if (e?.name === "NotAllowedError") setPermissionDenied(true);
      onError?.(e instanceof Error ? e : new Error(String(e)));
      stop();
    }
  }, [detect, onError, stop, onResult]);

  useEffect(() => {
    if (autoStart && supported) start();
    return stop;
  }, [autoStart, start, stop, supported]);

  const onPickImage = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    try {
      if (!ev.target.files?.[0]) return;
      // @ts-ignore
      const Detector = window.BarcodeDetector;
      if (!Detector) throw new Error("BarcodeDetector no soportado");
      const bmp = await createImageBitmap(ev.target.files[0]);
      const detector = new Detector({ formats: ["qr_code"] });
      const codes = await detector.detect(bmp as any);
      if (codes && codes.length) onResult(codes[0].rawValue || "");
    } catch (e: any) {
      onError?.(e instanceof Error ? e : new Error(String(e)));
    } finally {
      ev.target.value = "";
    }
  };

  if (supported === false) {
    return (
      <div className="rounded-lg border p-4">
        <p className="text-sm text-muted-foreground">
          Este navegador no soporta escaneo de QR nativo. Puedes ingresar el código manualmente
          o subir una imagen.
        </p>
        <div className="mt-3 flex gap-2">
          <label className="inline-flex items-center justify-center rounded-md border px-3 py-2 text-sm cursor-pointer hover:bg-accent/20">
            Subir imagen
            <input type="file" accept="image/*" className="hidden" onChange={onPickImage} />
          </label>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <p className="text-sm font-medium">Escáner QR</p>
        {!active ? (
          <div className="flex gap-2">
            <label className="inline-flex items-center justify-center rounded-md border px-3 py-2 text-sm cursor-pointer hover:bg-accent/20">
              Subir imagen
              <input type="file" accept="image/*" className="hidden" onChange={onPickImage} />
            </label>
            <Button size="sm" onClick={start}>Iniciar cámara</Button>
          </div>
        ) : (
          <Button size="sm" variant="secondary" onClick={stop}>Detener</Button>
        )}
      </div>
      <div className="relative aspect-video bg-black">
        {permissionDenied && (
          <div className="absolute inset-0 grid place-items-center text-center p-6">
            <p className="text-sm text-muted-foreground">
              Permiso de cámara denegado. Habilítalo en tu navegador.
            </p>
          </div>
        )}
        <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
        <canvas ref={canvasRef} className="hidden" />
        {active && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="h-44 w-44 rounded-lg border-2 border-primary/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
        )}
      </div>
    </div>
  );
}
