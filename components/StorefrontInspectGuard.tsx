"use client";

import { useEffect } from "react";

let consoleGreetingShown = false;

function isAdminRoute(): boolean {
  return (
    typeof window !== "undefined" &&
    window.location.pathname.startsWith("/ad-min")
  );
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return true;
  return target.isContentEditable;
}

export function StorefrontInspectGuard() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!consoleGreetingShown) {
      consoleGreetingShown = true;
      console.log(
        "%cWhoa — how did you get here?%c\n\n" +
          "LOL nice way around — you a developer or looking to contact the developer of this site?\n\n" +
          "%cGet in touch with the developer:%c\n" +
          "  Email:     contact@pujan-joshi.com.np\n" +
          "  Portfolio: https://pujan-joshi.com.np\n",
        "color:#f59e0b;font-size:16px;font-weight:700;padding:4px 0;",
        "color:#cbd5e1;font-size:13px;line-height:1.6;",
        "color:#38bdf8;font-size:13px;font-weight:600;",
        "color:#e2e8f0;font-size:13px;line-height:1.6;"
      );
    }

    const onContextMenu = (e: MouseEvent) => {
      if (isAdminRoute()) return;
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isAdminRoute()) return;

      const key = e.key.toLowerCase();
      const ctrlOrCmd = e.ctrlKey || e.metaKey;

      const isDevToolsShortcut =
        e.key === "F12" ||
        (ctrlOrCmd &&
          e.shiftKey &&
          (key === "i" || key === "j" || key === "c" || key === "k")) ||
        (e.metaKey &&
          e.altKey &&
          (key === "i" || key === "j" || key === "c" || key === "u")) ||
        (e.ctrlKey && !e.shiftKey && !e.altKey && key === "u");

      if (isDevToolsShortcut) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener("contextmenu", onContextMenu, true);
    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      document.removeEventListener("contextmenu", onContextMenu, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  return null;
}
