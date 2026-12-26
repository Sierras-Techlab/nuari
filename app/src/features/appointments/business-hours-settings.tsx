"use client";

import { useEffect, useState } from "react";
import { useAccess } from "@/features/access/access-provider";
import { getBookingCalendars, replaceDayOverride, replaceWeeklyWindows } from "@/lib/api/browser";
import type { BookingCalendarDTO } from "@/lib/api/contracts";
import { ApiError } from "@/lib/api/errors";
import { Button } from "@/components/ui/button";

const days = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
type Window = BookingCalendarDTO["weeklyWindows"][number];

export function BusinessHoursSettings({ organizationId, editable }: { organizationId: string; editable: boolean }) {
  const { preflight } = useAccess();
  const [calendar, setCalendar] = useState<BookingCalendarDTO | null>(null);
  const [windows, setWindows] = useState<Window[]>([]);
  const [date, setDate] = useState("");
  const [special, setSpecial] = useState<Array<{ startMinute: number; endMinute: number }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [stale, setStale] = useState(false);

  async function load(preserveDraft = false) {
    const business = (await getBookingCalendars(organizationId)).find(item => item.kind === "BUSINESS");
    if (!business) throw new Error("No encontramos el calendario del negocio.");
    setCalendar(business);
    if (!preserveDraft) setWindows(business.weeklyWindows.map(item => ({ weekday: item.weekday, startMinute: item.startMinute, endMinute: item.endMinute })));
  }
  useEffect(() => { let active = true; void getBookingCalendars(organizationId).then(items => { if (!active) return; const business = items.find(item => item.kind === "BUSINESS"); if (business) { setCalendar(business); setWindows(business.weeklyWindows); } }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "No pudimos cargar los horarios."); }); return () => { active = false; }; }, [organizationId]);

  async function save(action: () => Promise<{ version: number }>, apply: (version: number) => void) {
    if (!calendar || busy || !editable) return;
    setBusy(true); setError(null); setMessage(null); setStale(false);
    try { await preflight(); const result = await action(); apply(result.version); setMessage("Horarios guardados."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "No pudimos guardar los horarios."); if (reason instanceof ApiError && reason.status === 412) setStale(true); }
    finally { setBusy(false); }
  }
  function loadDate(value: string) { setDate(value); setSpecial(calendar?.dayOverrides.find(item => item.localDate === value)?.windows ?? []); }
  function addWindow(weekday: number) { setWindows(current => [...current, { weekday, startMinute: 540, endMinute: 1020 }]); }
  function addSpecial() { setSpecial(current => [...current, { startMinute: 540, endMinute: 1020 }]); }
  const timeValue = (minutes: number) => `${String(Math.floor((minutes % 1440) / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  const readMinute = (value: string) => { const [hour, minute] = value.split(":").map(Number); return hour! * 60 + minute!; };

  return <section aria-label="Horarios de atención" className="mt-8 rounded-[24px] border border-[#E4E9E7] bg-white p-5 shadow-sm sm:p-7">
    <h2 className="text-xl font-extrabold">Horarios de atención</h2><p className="mt-1 text-sm text-[#667078]">Horario local del negocio. Para Servicios, estas franjas también participan en la disponibilidad del Turnero.</p>
    {calendar ? <div className="mt-5 space-y-5">
      <div><h3 className="font-bold">Semana habitual</h3><div className="mt-2 space-y-2">{days.map((day, index) => <div key={day} className="flex flex-wrap items-center gap-2 border-b border-[#EEF1F0] pb-2"><span className="w-20 text-sm font-semibold">{day}</span>{windows.filter(item => item.weekday === index + 1).map(item => <div key={`${item.weekday}-${item.startMinute}`} className="flex items-center gap-1"><input type="time" aria-label={`Inicio ${day}`} disabled={!editable || busy} value={timeValue(item.startMinute)} onChange={event => setWindows(current => current.map(row => row === item ? { ...row, startMinute: readMinute(event.target.value) } : row))} className="rounded border px-2 py-1"/>–<input type="time" aria-label={`Fin ${day}`} disabled={!editable || busy} value={timeValue(item.endMinute)} onChange={event => { const endMinute = readMinute(event.target.value); setWindows(current => current.map(row => row === item ? { ...row, endMinute: endMinute === 0 ? 1440 : endMinute } : row)); }} className="rounded border px-2 py-1"/><button type="button" disabled={!editable || busy} onClick={() => setWindows(current => current.filter(row => row !== item))} className="text-xs underline">Quitar</button></div>)}{editable && <button type="button" disabled={busy} onClick={() => addWindow(index + 1)} className="text-xs font-semibold underline">Agregar franja</button>}</div>)}</div>
        {editable && <Button className="mt-3" disabled={busy} onClick={() => void save(() => replaceWeeklyWindows(organizationId, calendar.id, windows, calendar.version), version => setCalendar({ ...calendar, version, weeklyWindows: windows }))}>Guardar semana</Button>}
      </div>
      <div className="border-t border-[#E4E9E7] pt-4"><h3 className="font-bold">Excepciones de fecha</h3>{calendar.dayOverrides.length ? <ul className="mt-2 space-y-1 text-sm">{calendar.dayOverrides.map(item => <li key={item.localDate}>{new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${item.localDate}T12:00:00Z`))}: {item.windows.length ? item.windows.map(window => `${timeValue(window.startMinute)}–${timeValue(window.endMinute)}`).join(", ") : "Cerrado"}</li>)}</ul> : <p className="mt-1 text-sm text-[#667078]">Sin excepciones configuradas.</p>}<p className="mt-2 text-xs text-[#667078]">Sin franjas, el negocio queda cerrado ese día. Las franjas especiales reemplazan la semana habitual.</p><input aria-label="Fecha de excepción" type="date" value={date} onChange={event => loadDate(event.target.value)} disabled={!editable || busy} className="mt-3 rounded border px-3 py-2"/>
        {special.map((item, index) => <div key={index} className="mt-2 flex items-center gap-2"><input type="time" aria-label={`Inicio especial ${index + 1}`} value={timeValue(item.startMinute)} onChange={event => setSpecial(current => current.map((row, i) => i === index ? { ...row, startMinute: readMinute(event.target.value) } : row))} disabled={!editable || busy} className="rounded border px-2 py-1"/>–<input type="time" aria-label={`Fin especial ${index + 1}`} value={timeValue(item.endMinute)} onChange={event => { const endMinute = readMinute(event.target.value); setSpecial(current => current.map((row, i) => i === index ? { ...row, endMinute: endMinute === 0 ? 1440 : endMinute } : row)); }} disabled={!editable || busy} className="rounded border px-2 py-1"/><button type="button" disabled={!editable || busy} onClick={() => setSpecial(current => current.filter((_, i) => i !== index))} className="text-xs underline">Quitar</button></div>)}
        {editable && <div className="mt-3 flex gap-2"><Button variant="outline" type="button" disabled={!date || busy || special.length >= 28} onClick={addSpecial}>Agregar franja</Button><Button type="button" disabled={!date || busy} onClick={() => void save(() => replaceDayOverride(organizationId, calendar.id, date, special, calendar.version), version => setCalendar({ ...calendar, version, dayOverrides: [...calendar.dayOverrides.filter(item => item.localDate !== date), { localDate: date, windows: special }] }))}>Guardar excepción</Button></div>}
      </div>
      {!editable && <p className="text-sm text-[#667078]">Podés consultar el horario. Sólo OWNER y ADMIN pueden editarlo.</p>}
    </div> : <p className="mt-3 text-sm text-[#667078]">Cargando horarios…</p>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}{stale ? " Se conservó el borrador." : ""}</p>}{stale && <Button variant="outline" className="mt-2" disabled={busy} onClick={() => void load(true).then(() => setStale(false)).catch(reason => setError(reason instanceof Error ? reason.message : "No pudimos recargar."))}>Consultar versión actual</Button>}{message && <p role="status" className="mt-3 text-sm text-green-800">{message}</p>}
  </section>;
}
