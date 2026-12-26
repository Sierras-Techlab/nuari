"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "@phosphor-icons/react/dist/csr/X";

export function WorkspaceDialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const element = dialog.current;
    element?.focus();
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close.current();
      }
      if (event.key !== "Tab" || !element) return;
      const controls = Array.from(element.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex='0']"));
      if (!controls.length) { event.preventDefault(); return; }
      const first = controls[0]!;
      const last = controls[controls.length - 1]!;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === element)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", handleKey);
    return () => { document.removeEventListener("keydown", handleKey); if (previous?.isConnected) previous.focus(); };
  }, []);
  useEffect(() => { dialog.current?.focus(); }, [title]);

  return <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#182026]/45 sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="workspace-dialog-title" tabIndex={-1} className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl outline-none sm:max-w-xl sm:rounded-3xl sm:p-7">
      <header className="mb-5 flex items-center justify-between gap-3"><h2 id="workspace-dialog-title" className="text-xl font-bold tracking-tight">{title}</h2><button type="button" aria-label="Cerrar panel" onClick={onClose} className="flex size-11 items-center justify-center rounded-xl border border-[#DDE5E2] hover:bg-[#F8FAF9]"><X size={20} /></button></header>
      {children}
    </div>
  </div>;
}
