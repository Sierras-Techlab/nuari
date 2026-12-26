"use client";

import { CaretDown, Check, Clock, Copy, Envelope, Globe, ImageSquare, MapPin, Phone, ShareNetwork } from "@phosphor-icons/react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { PublicBusinessDTO } from "@/lib/api/contracts";

const labels = { SERVICES: "Servicios", COMMERCE: "Comercio", HOSPITALITY: "Alojamiento" };
const weekdays = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const weekdayNumbers: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
const countryNames: Record<string, string> = {
  AR: "Argentina", UY: "Uruguay", CL: "Chile", BR: "Brasil", MX: "México", CO: "Colombia", PE: "Perú",
};

function luminance(hex: string): number {
  const channels = hex.slice(1).match(/.{2}/g)?.map((part) => parseInt(part, 16) / 255) ?? [];
  const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0);
}

function contrast(first: number, second: number): number {
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function timeLabel(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function localHours(hours: NonNullable<PublicBusinessDTO["hours"]>, now: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: hours.timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date(now));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value ?? "";
  const weekday = weekdayNumbers[part("weekday")] ?? 1;
  const date = `${part("year")}-${part("month")}-${part("day")}`;
  const minute = Number(part("hour")) * 60 + Number(part("minute"));
  const override = hours.exceptions.find(item => item.date === date);
  const intervals = override?.windows ?? hours.weekly.filter(item => item.weekday === weekday);
  return { weekday, date, intervals, isOpen: intervals.some(item => minute >= item.startMinute && minute < item.endMinute) };
}

export function PublicBusinessCard({ business, children }: { business: PublicBusinessDTO; children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const firstUpdate = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => { window.clearTimeout(firstUpdate); window.clearInterval(timer); };
  }, []);

  const appearance = business.appearance ?? {
    primaryColor: "#365E59", accentColor: "#365E59", background: "solid" as const,
    cover: "generated" as const, coverX: 50, coverY: 50,
  };
  const location = business.location;
  const address = location
    ? [location.address, location.city, location.state, location.zip, location.country ? countryNames[location.country] ?? location.country : undefined].filter(Boolean).join(", ")
    : "";
  const mapUrl = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : "";
  const initials = business.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toLocaleUpperCase();
  const primaryLuminance = luminance(appearance.primaryColor);
  const whiteContrast = contrast(primaryLuminance, 1);
  const darkContrast = contrast(primaryLuminance, luminance("#182026"));
  const linkColor = whiteContrast >= 4.5 ? appearance.primaryColor : "#182026";
  const onPrimary = whiteContrast >= darkContrast ? "#FFFFFF" : "#182026";
  const style = {
    "--public-primary": appearance.primaryColor,
    "--public-accent": appearance.accentColor,
    "--public-link": linkColor,
    "--public-on-primary": onPrimary,
  } as CSSProperties;

  async function copyLink() {
    const url = `${window.location.origin}/${encodeURIComponent(business.slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { /* Clipboard permission may be unavailable. */ }
  }

  async function share() {
    const url = `${window.location.origin}/${encodeURIComponent(business.slug)}`;
    if (navigator.share) {
      try { await navigator.share({ title: business.name, url }); return; }
      catch { /* The user may dismiss the native share sheet. */ }
    }
    await copyLink();
  }

  const coverClass = appearance.cover === "generated"
    ? "bg-[radial-gradient(ellipse_at_18%_0%,var(--public-accent),transparent_48%),linear-gradient(120deg,#6A145A,var(--public-primary)_55%,#24343D)]"
    : appearance.cover === "botanical"
      ? "bg-[radial-gradient(ellipse_at_80%_10%,#C3D8C4,transparent_40%),linear-gradient(120deg,#365E59,#AFC5B7)]"
      : appearance.cover === "architecture"
        ? "bg-[linear-gradient(145deg,#D3C4AD,#365E59_60%,#182026)]"
        : "bg-[linear-gradient(165deg,#BBD5D5,#628B8E_55%,#365E59)]";
  const pageClass = appearance.background === "gradient"
    ? "bg-[linear-gradient(145deg,#F8FAF9,#E8F1EE)]"
    : appearance.background === "image"
      ? "bg-[radial-gradient(ellipse_at_top_right,#DCE9E4,#F8FAF9_62%)]"
      : "bg-[#F8FAF9]";
  const today = business.hours && now !== null ? localHours(business.hours, now) : null;

  return (
    <main style={style} className={`min-h-screen px-4 pb-12 pt-4 text-[#182026] [font-family:Manrope,Arial,sans-serif] ${pageClass}`}>
      <div className="mx-auto max-w-[960px] sm:px-2">
        <article className="overflow-hidden rounded-[24px] border border-white/10 bg-white shadow-[0_24px_70px_rgba(0,0,0,0.28)]">
          <div aria-hidden="true" className={`h-[205px] sm:h-[300px] ${coverClass}`} style={{ backgroundPosition: `${appearance.coverX}% ${appearance.coverY}%` }} />
          <div className="px-5 pb-6 sm:px-8 sm:pb-7">
            <div className="-mt-9 flex min-h-[58px] items-start justify-between gap-3 sm:-mt-10">
              <div aria-label={business.name} className="grid size-[72px] shrink-0 place-items-center overflow-hidden rounded-[18px] border-4 border-white bg-[#29434E] text-white shadow-[0_8px_22px_rgba(24,32,38,0.2)] sm:size-[82px] sm:rounded-[20px]">
                <ImageSquare size={36} weight="light" aria-hidden="true" />
                <span className="sr-only">{initials}</span>
              </div>
              {today && <div className="mt-[52px] inline-flex min-h-7 max-w-[78%] flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-full border border-[#E5ECE8] bg-[#F6FAF8] px-3 py-1 text-[10px] leading-4 text-[#536068] shadow-sm sm:text-[11px]">
                <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${today.isOpen ? "bg-[#2F9A67]" : "bg-[#9AA4A0]"}`} />
                <strong className={`whitespace-nowrap ${today.isOpen ? "text-[#23764F]" : "text-[#536068]"}`}>{today.isOpen ? "Abierto ahora" : "Cerrado ahora"}</strong>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">Hoy {today.intervals.map(item => `${timeLabel(item.startMinute)}–${timeLabel(item.endMinute)}`).join(", ") || "Cerrado"}</span>
              </div>}
            </div>

            <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-6">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--public-link)]">{labels[business.businessType]}</p>
                <h1 className="mt-1 break-words text-[28px] font-extrabold leading-tight tracking-tight sm:text-[32px]">{business.name}</h1>
                {business.description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#536068]">{business.description}</p>}
              </div>
              <div className="grid grid-cols-2 gap-2 lg:flex lg:shrink-0 lg:items-center">
                {mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-[13px] bg-[#294653] px-4 text-sm font-bold text-white shadow-sm hover:bg-[#203944] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#294653] lg:col-span-1"><MapPin size={17} weight="bold" />Cómo llegar</a>}
                {business.phone && <a href={`tel:${business.phone}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[13px] border border-[#E2E7E5] bg-white px-4 text-sm font-semibold text-[#182026] hover:bg-[#F8FAF9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#294653]"><Phone size={16} />Llamar</a>}
                <button type="button" onClick={() => void share()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[13px] border border-[#E2E7E5] bg-white px-4 text-sm font-semibold text-[#182026] hover:bg-[#F8FAF9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#294653]"><ShareNetwork size={16} />Compartir</button>
              </div>
            </div>
          </div>
        </article>

        {(address || business.phone || business.email || business.website || business.hours) && <section aria-label="Información práctica" className="mt-4 grid gap-6 rounded-[22px] border border-[#E5E9E8] bg-white p-5 shadow-[0_16px_45px_rgba(0,0,0,0.16)] sm:mt-5 sm:p-6 lg:grid-cols-2 lg:gap-8">
          <div className="space-y-4">
            {address && <div className="flex items-start gap-3 border-b border-[#EEF1F0] pb-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#F2F6F4] text-[#294653]"><MapPin size={17} /></span><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wide text-[#718078]">Dirección</p><p className="mt-1 text-sm font-semibold leading-snug">{address}</p>{mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-semibold text-[#294653] hover:underline">Abrir en el mapa ↗</a>}</div></div>}
            {business.phone && <div className="flex items-start gap-3 border-b border-[#EEF1F0] pb-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#F2F6F4] text-[#294653]"><Phone size={17} /></span><div><p className="text-[10px] font-bold uppercase tracking-wide text-[#718078]">Teléfono</p><a href={`tel:${business.phone}`} className="mt-1 inline-block text-sm font-semibold">{business.phone}</a></div></div>}
            {business.email && <div className="flex items-start gap-3 border-b border-[#EEF1F0] pb-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#F2F6F4] text-[#294653]"><Envelope size={17} /></span><div><p className="text-[10px] font-bold uppercase tracking-wide text-[#718078]">Correo</p><a href={`mailto:${business.email}`} className="mt-1 inline-block break-all text-sm font-semibold">{business.email}</a></div></div>}
            {business.website && <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#F2F6F4] text-[#294653]"><Globe size={17} /></span><div><p className="text-[10px] font-bold uppercase tracking-wide text-[#718078]">Sitio web</p><a href={business.website} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block break-all text-sm font-semibold">{business.website}</a></div></div>}
            <button type="button" onClick={() => void copyLink()} className="inline-flex items-center gap-2 pt-1 text-sm font-semibold text-[#294653] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#294653]">{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Enlace copiado" : "Copiar enlace público"}</button>
          </div>

          {business.hours && <details className="group min-w-0 lg:border-l lg:border-[#EEF1F0] lg:pl-7">
            <summary className="flex cursor-pointer list-none items-start gap-2 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#294653] [&::-webkit-details-marker]:hidden">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#F2F6F4] text-[#294653]"><Clock size={17} /></span>
              <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="text-[11px] font-bold uppercase tracking-wide text-[#536068]">Horarios de atención</span>{today && <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${today.isOpen ? "bg-[#EAF6EF] text-[#287650]" : "bg-[#F1F3F2] text-[#65716D]"}`}><span className={`size-1.5 rounded-full ${today.isOpen ? "bg-[#2F9A67]" : "bg-[#9AA4A0]"}`} />{today.isOpen ? "Abierto ahora" : "Cerrado ahora"}</span>}</span>
                <span className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-[#E5ECE8] bg-[#F7FAF8] px-3 py-2.5"><span className="min-w-0"><span className="block text-[11px] text-[#697570]">{today ? `Hoy (${weekdays[today.weekday - 1]})` : "Horario local"}</span><span className="mt-0.5 block truncate text-sm font-bold text-[#182026]">{today ? today.intervals.map(item => `${timeLabel(item.startMinute)}–${timeLabel(item.endMinute)}`).join(", ") || "Cerrado" : business.hours.timeZone}</span></span><span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium text-[#536068]">Ver semana<CaretDown size={13} className="transition-transform group-open:rotate-180" /></span></span>
              </span>
            </summary>
            <div className="mt-3 border-t border-[#EEF1F0] pt-3">
            <ul className="rounded-xl border border-[#E8ECEB] px-3 py-1.5">{weekdays.map((day, index) => {
              const intervals = business.hours!.weekly.filter(item => item.weekday === index + 1);
              const isToday = today?.weekday === index + 1;
              return <li key={day} className={`flex min-h-8 items-center justify-between gap-3 rounded-md px-1.5 text-xs ${isToday ? "font-bold text-[#182026]" : "text-[#65716D]"}`}><span>{day}{isToday ? " · Hoy" : ""}</span><span className="text-right">{intervals.length ? intervals.map(item => `${timeLabel(item.startMinute)}–${timeLabel(item.endMinute)}`).join(", ") : "Cerrado"}</span></li>;
            })}</ul>
            {business.hours.exceptions.length > 0 && <div className="mt-2 rounded-xl border border-[#E8ECEB] px-3 py-2 text-xs"><p className="font-semibold">Fechas especiales</p><ul className="mt-2 space-y-1.5">{business.hours.exceptions.map(item => <li key={item.date} className="flex justify-between gap-3"><span>{new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${item.date}T12:00:00Z`))}</span><span>{item.windows.length ? item.windows.map(window => `${timeLabel(window.startMinute)}–${timeLabel(window.endMinute)}`).join(", ") : "Cerrado"}</span></li>)}</ul></div>}
            </div>
          </details>}
        </section>}

        {children && <section className="mt-4">{children}</section>}
        <footer className="mt-7 text-center text-[11px] font-semibold tracking-wide text-[#77817E]">nuari. · nuari.com/{business.slug}</footer>
      </div>
    </main>
  );
}
