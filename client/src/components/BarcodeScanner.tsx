import { useEffect, useRef, useState } from "react";
import { usePrefs } from "../state/prefs";
import { Button, Modal } from "./ui";

type Status = "starting" | "scanning" | "denied";

export const BarcodeScanner = ({ open, onClose, onDetect }: { open: boolean; onClose: () => void; onDetect: (code: string) => void }) => {
  const { t } = usePrefs();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<Status>("starting");
  const detectRef = useRef(onDetect);
  detectRef.current = onDetect;

  useEffect(() => {
    if (!open) return;
    let stopped = false;
    let controls: { stop: () => void } | null = null;
    setStatus("starting");

    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const { BarcodeFormat, DecodeHintType } = await import("@zxing/library");
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128]);
        const reader = new BrowserMultiFormatReader(hints);
        const video = videoRef.current;
        if (!video || stopped) return;
        const c = await reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } } }, video, (result, _error, active) => {
          if (result && !stopped) {
            stopped = true;
            active.stop();
            detectRef.current(result.getText());
          }
        });
        controls = c;
        if (stopped) c.stop();
        else setStatus("scanning");
      } catch {
        if (!stopped) setStatus("denied");
      }
    };
    void start();

    return () => {
      stopped = true;
      controls?.stop();
    };
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title={t("pantry.scanTitle")}>
      <div className="space-y-3">
        <div className="relative overflow-hidden rounded-lg bg-black">
          <video ref={videoRef} className="aspect-[4/3] w-full object-cover" muted playsInline />
          {status === "scanning" && <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-rose-500/80" aria-hidden="true" />}
        </div>
        <p className="text-sm text-slate-500" role="status">
          {status === "starting" && t("pantry.scanStarting")}
          {status === "scanning" && t("pantry.scanHint")}
          {status === "denied" && t("pantry.scanDenied")}
        </p>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            {t("pantry.scanClose")}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
