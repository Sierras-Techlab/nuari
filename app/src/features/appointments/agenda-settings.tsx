"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAccess } from "@/features/access/access-provider";
import { publicBusinessPath } from "@/features/onboarding/slug";
import { Button } from "@/components/ui/button";
import { createStaffCalendar, getBookingCalendars, getSchedulingSettings, replaceDayOverride, replaceWeeklyWindows, updateSchedulingSettings } from "@/lib/api/browser";
import type { BookingCalendarDTO } from "@/lib/api/contracts";
import { ApiError } from "@/lib/api/errors";
import type { AgendaSetup } from "./agenda-data";

type Window = BookingCalendarDTO["weeklyWindows"][number];
const weekdays = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export function AgendaSettings({ organizationId, setup, onChanged }: {
  organizationId: string; setup: AgendaSetup; onChanged(): void;
}) {
  const { preflight } = useAccess();
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [calendars, setCalendars] = useState(setup.calendars);
  const business = setup.calendars.find(calendar => calendar.kind === "BUSINESS");
  const [selectedId, setSelectedId] = useState(business?.id ?? "");
  const [windows, setWindows] = useState<Window[]>(business?.weeklyWindows.map(({ weekday, startMinute, endMinute }) => ({ weekday, startMinute, endMinute })) ?? []);
  const [exceptionDate, setExceptionDate] = useState("");
  const [exceptionWindows, setExceptionWindows] = useState<Array<{ startMinute: number; endMinute: number }>>([]);
  const [staffId, setStaffId] = useState("");
  const [publication, setPublication] = useState({ enabled: setup.publicBookingEnabled, version: setup.settingsVersion });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState<"calendar" | "settings" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const selected = calendars.find(calendar => calendar.id === selectedId);
  const availableStaff = setup.staff.filter(person => !calendars.some(calendar => calendar.staffMemberId === person.id));

  function selectCalendar(id: string, list = calendars) {
    const calendar = list.find(item => item.id === id);
    setSelectedId(id);
    setWindows(calendar?.weeklyWindows.map(({ weekday, startMinute, endMinute }) => ({ weekday, startMinute, endMinute })) ?? []);
    setError(null); setStale(null); setMessage(null);
  }
  function selectExceptionDate(date: string, calendar = selected) {
    setExceptionDate(date);
    setExceptionWindows(calendar?.dayOverrides.find(item => item.localDate === date)?.windows.map(item => ({ ...item })) ?? []);
  }
  function changeWindow(index: number, field: "startMinute" | "endMinute", value: string) {
    if (!value) return;
    const [hour, minute] = value.split(":").map(Number);
    const total = hour! * 60 + minute!;
    setWindows(current => current.map((window, i) => i === index ? { ...window, [field]: field === "endMinute" && total === 0 ? 1440 : total } : window));
  }
  async function run(action: () => Promise<void>, kind: "calendar" | "settings") {
    if (busy) return;
    setBusy(true); setError(null); setMessage(null); setStale(null);
    try { await preflight(); if (mounted.current) await action(); }
    catch (reason) {
      if (!mounted.current) return;
      setError(reason instanceof Error ? reason.message : "No pudimos guardar la configuración.");
      if (reason instanceof ApiError && reason.status === 412) setStale(kind);
    } finally { if (mounted.current) setBusy(false); }
  }
  async function saveWindows() {
    if (!selected) return;
    await run(async () => {
      const result = await replaceWeeklyWindows(organizationId, selected.id, windows, selected.version);
      if (!mounted.current) return;
      setCalendars(current => current.map(calendar => calendar.id === selected.id ? { ...calendar, version: result.version, weeklyWindows: windows } : calendar));
      setMessage("Horarios semanales guardados."); onChanged();
    }, "calendar");
  }
  async function saveException() {
    if (!selected || selected.kind !== "BUSINESS" || !exceptionDate) return;
    await run(async () => {
      const result = await replaceDayOverride(organizationId, selected.id, exceptionDate, exceptionWindows, selected.version);
      if (!mounted.current) return;
      const override = { localDate: exceptionDate, windows: exceptionWindows };
      setCalendars(current => current.map(calendar => calendar.id === selected.id ? {
        ...calendar, version: result.version,
        dayOverrides: [...calendar.dayOverrides.filter(item => item.localDate !== exceptionDate), override].sort((a, b) => a.localDate.localeCompare(b.localDate)),
      } : calendar));
      setMessage(exceptionWindows.length ? "Excepción guardada." : "Cierre especial guardado."); onChanged();
    }, "calendar");
  }
  async function addStaffCalendar() {
    if (!staffId) return;
    await run(async () => {
      const created = await createStaffCalendar(organizationId, staffId);
      const list = await getBookingCalendars(organizationId);
      if (!mounted.current) return;
      setCalendars(list); selectCalendar(created.id, list); setStaffId(""); setMessage("Calendario del profesional creado."); onChanged();
    }, "calendar");
  }
  async function togglePublication() {
    await run(async () => {
      const result = await updateSchedulingSettings(organizationId, { publicBookingEnabled: !publication.enabled }, publication.version);
      if (!mounted.current) return;
      setPublication({ enabled: result.publicBookingEnabled, version: result.version });
      setMessage(result.publicBookingEnabled ? "Turnero público habilitado." : "Turnero público deshabilitado."); onChanged();
    }, "settings");
  }
  async function reloadVersion() {
    const kind = stale;
    if (!kind) return;
    await run(async () => {
      if (kind === "calendar") {
        const list = await getBookingCalendars(organizationId);
        if (!mounted.current) return;
        setCalendars(list);
      } else {
        const result = await getSchedulingSettings(organizationId);
        if (!mounted.current) return;
        setPublication({ enabled: result.publicBookingEnabled, version: result.version });
      }
      setMessage("Versión actualizada. Revisá el borrador antes de guardar.");
    }, kind);
  }

  return <section aria-label="Configuración de agenda" className="space-y-5 rounded-2xl border border-[#E4E9E7] bg-white p-4 shadow-sm md:p-6">
    <div><h2 className="text-lg font-bold">Configuración de agenda</h2><p className="mt-1 text-sm text-[#536068]">Horarios semanales en la zona {setup.timeZone}. Las excepciones y ausencias existentes se conservan.</p></div>
    <div className="flex flex-wrap gap-4 text-sm font-semibold">
      <Link href="/app/servicios" className="underline">Gestionar servicios y habilitaciones</Link>
      <Link href="/app/profesionales" className="underline">Gestionar profesionales</Link>
    </div>
    <label className="block text-sm font-semibold">Calendario
      <select className={fieldClass} value={selectedId} onChange={event => selectCalendar(event.target.value)} disabled={busy}>
        {calendars.map(calendar => <option key={calendar.id} value={calendar.id}>{calendar.kind === "BUSINESS" ? "Negocio" : setup.staff.find(person => person.id === calendar.staffMemberId)?.name ?? "Profesional archivado"}</option>)}
      </select>
    </label>
    {availableStaff.length ? <div className="flex flex-wrap items-end gap-2">
      <label className="text-sm font-semibold">Profesional sin calendario
        <select className={fieldClass} value={staffId} onChange={event => setStaffId(event.target.value)} disabled={busy}>
          <option value="">Elegir profesional</option>{availableStaff.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select>
      </label>
      <Button variant="outline" disabled={!staffId || busy} onClick={() => void addStaffCalendar()}>Crear calendario</Button>
    </div> : null}
    {selected ? <form className="space-y-3" onSubmit={event => { event.preventDefault(); void saveWindows(); }}>
      <h3 className="font-bold">Ventanas semanales</h3>
      {weekdays.map((day, index) => <div key={day} className="flex flex-wrap items-center gap-2 border-b border-[#E4E9E7] pb-2">
        <span className="w-24 text-sm font-semibold">{day}</span>
        {windows.map((window, i) => window.weekday === index + 1 ? <div key={i} className="flex items-center gap-2">
          <input type="time" aria-label={`Inicio ${day} ${i + 1}`} value={timeValue(window.startMinute)} onChange={event => changeWindow(i, "startMinute", event.target.value)} required className={timeClass} disabled={busy} />
          <span>–</span><input type="time" aria-label={`Fin ${day} ${i + 1}`} value={timeValue(window.endMinute)} onChange={event => changeWindow(i, "endMinute", event.target.value)} required className={timeClass} disabled={busy} />
          <button type="button" aria-label={`Quitar horario ${day} ${i + 1}`} disabled={busy} onClick={() => setWindows(current => current.filter((_, n) => n !== i))} className="text-sm underline">Quitar</button>
        </div> : null)}
        <button type="button" disabled={busy || windows.length >= 28} onClick={() => setWindows(current => [...current, { weekday: index + 1, startMinute: 540, endMinute: 1020 }])} className="text-sm font-semibold underline disabled:opacity-50">Agregar horario {day}</button>
      </div>)}
      <p className="text-xs text-[#536068]">00:00 como hora de fin indica el cierre del día.</p>
      <Button type="submit" disabled={busy}>Guardar horarios</Button>
    </form> : null}
    {selected?.kind === "BUSINESS" ? <form className="space-y-3 border-t border-[#E4E9E7] pt-4" onSubmit={event => { event.preventDefault(); void saveException(); }}>
      <h3 className="font-bold">Excepción de atención</h3>
      <label className="block text-sm font-semibold">Fecha local<input type="date" required value={exceptionDate} onChange={event => selectExceptionDate(event.target.value)} className={fieldClass} disabled={busy} /></label>
      <p className="text-xs text-[#536068]">Sin franjas, la fecha queda cerrada. Con franjas, reemplazan el horario semanal sólo ese día.</p>
      {exceptionWindows.map((window, index) => <div key={index} className="flex items-center gap-2">
        <input type="time" aria-label={`Inicio excepción ${index + 1}`} value={timeValue(window.startMinute)} onChange={event => { const [h, m] = event.target.value.split(":").map(Number); setExceptionWindows(current => current.map((item, i) => i === index ? { ...item, startMinute: h! * 60 + m! } : item)); }} required className={timeClass} disabled={busy} />–
        <input type="time" aria-label={`Fin excepción ${index + 1}`} value={timeValue(window.endMinute)} onChange={event => { const [h, m] = event.target.value.split(":").map(Number); const total = h! * 60 + m!; setExceptionWindows(current => current.map((item, i) => i === index ? { ...item, endMinute: total === 0 ? 1440 : total } : item)); }} required className={timeClass} disabled={busy} />
        <button type="button" disabled={busy} onClick={() => setExceptionWindows(current => current.filter((_, i) => i !== index))} className="text-sm underline">Quitar</button>
      </div>)}
      <div className="flex gap-2"><Button type="button" variant="outline" disabled={busy || !exceptionDate || exceptionWindows.length >= 28} onClick={() => setExceptionWindows(current => [...current, { startMinute: 540, endMinute: 1020 }])}>Agregar franja</Button><Button type="submit" disabled={busy || !exceptionDate}>Guardar excepción</Button></div>
    </form> : null}
    <div className="space-y-2 border-t border-[#E4E9E7] pt-4">
      <h3 className="font-bold">Turnero público</h3>
      <p className="text-sm text-[#536068]">Publicá primero un servicio activo desde Servicios y configurá sus horarios y profesionales cuando correspondan.</p>
      <Button variant="outline" disabled={busy} onClick={() => void togglePublication()}>{publication.enabled ? "Deshabilitar turnero" : "Habilitar turnero"}</Button>
      {publication.enabled ? <Link href={publicBusinessPath(setup.slug)} target="_blank" rel="noreferrer" className="ml-3 text-sm font-bold underline">Abrir turnero público</Link> : null}
    </div>
    {error ? <p role="alert" className="text-sm text-[#9B3F37]">{error}{stale ? " Conservamos tu borrador." : ""}</p> : null}
    {stale ? <Button variant="outline" disabled={busy} onClick={() => void reloadVersion()}>Consultar versión actual</Button> : null}
    {message ? <p role="status" className="text-sm font-semibold text-[#356B4A]">{message}</p> : null}
  </section>;
}

function timeValue(minutes: number) {
  const value = minutes % 1440;
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}
const fieldClass = "mt-1 block w-full rounded-lg border border-[#DDE5E2] bg-white px-3 py-2 text-sm";
const timeClass = "rounded-lg border border-[#DDE5E2] bg-white px-2 py-1.5 text-sm";
