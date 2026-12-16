"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { canTrack, CONSENT_EVENT } from "@/lib/consent";

/**
 * Conta a página vista (sem cookies), só depois de a pessoa aceitar o aviso
 * de privacidade. Veja /privacidade.
 */
export function PageView() {
  const pathname = usePathname();
  const first = useRef(true);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const update = () => setAllowed(canTrack());
    update();
    window.addEventListener(CONSENT_EVENT, update);
    return () => window.removeEventListener(CONSENT_EVENT, update);
  }, []);

  useEffect(() => {
    if (!allowed) return;
    // Origem externa só na primeira página da visita.
    const ref = first.current ? document.referrer : "";
    first.current = false;
    fetch("/api/hit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: pathname, ref }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname, allowed]);

  return null;
}
