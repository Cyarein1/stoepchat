"use client";

import { useEffect } from "react";

/** Tells widget.js to close the chat. Any website may be listening, so the
 * message says nothing else. */
export function CloseOnEscape() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") window.parent.postMessage("customer-bot:close", "*");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  return null;
}
