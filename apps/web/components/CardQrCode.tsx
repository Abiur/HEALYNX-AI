"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function CardQrCode({ text, label }: { text: string; label: string }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    let live = true;
    QRCode.toDataURL(text, { width: 180, margin: 2, errorCorrectionLevel: "M" })
      .then((url) => live && setSrc(url))
      .catch(() => live && setSrc(""));
    return () => { live = false; };
  }, [text]);

  return src ? <img src={src} alt={label} width={180} height={180} className="mx-auto rounded-lg bg-white" /> : null;
}
