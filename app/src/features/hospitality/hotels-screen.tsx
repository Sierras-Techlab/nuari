"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft } from "@phosphor-icons/react/dist/csr/ArrowLeft";
import { Bed } from "@phosphor-icons/react/dist/csr/Bed";
import { Buildings } from "@phosphor-icons/react/dist/csr/Buildings";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { Clock } from "@phosphor-icons/react/dist/csr/Clock";
import { Eye } from "@phosphor-icons/react/dist/csr/Eye";
import { EyeSlash } from "@phosphor-icons/react/dist/csr/EyeSlash";
import { Globe } from "@phosphor-icons/react/dist/csr/Globe";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { Archive } from "@phosphor-icons/react/dist/csr/Archive";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { Tag } from "@phosphor-icons/react/dist/csr/Tag";
import { Users } from "@phosphor-icons/react/dist/csr/Users";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { useAccess } from "@/features/access/access-provider";
import { ApiError } from "@/lib/api/errors";
import { createHotel, createRoom, createRoomType, getHotels, updateHotel, updateRoom, updateRoomType } from "@/lib/api/browser";
import type { CreateHotelInput, CreateRoomInput, CreateRoomTypeInput, HotelDTO, RoomDTO, RoomOperationalStatus, RoomTypeDTO } from "@/lib/api/contracts";

type Section = "rooms" | "types";
type Panel = { kind: "hotel"; hotel?: HotelDTO } | { kind: "room"; room?: RoomDTO; roomTypeId?: string } | { kind: "type"; roomType?: RoomTypeDTO };
type Archivable = { kind: "hotel" | "room" | "type"; id: string; hotelId: string; name: string; version: number };
const buttonPrimary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#365E59] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2B4D49] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#438C78] disabled:cursor-not-allowed disabled:opacity-50";
const buttonSecondary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#DCE5E2] bg-white px-3.5 py-2 text-sm font-medium text-[#24312F] transition hover:bg-[#F3F7F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#438C78] disabled:opacity-50";
const buttonCompact = "inline-flex h-9 min-h-0 items-center justify-center gap-1.5 rounded-xl border border-[#DCE5E2] bg-white px-2.5 py-1 text-xs font-medium text-[#24312F] transition hover:bg-[#F3F7F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#438C78] disabled:opacity-50";
const fieldClass = "mt-1.5 h-11 w-full rounded-xl border border-[#DCE5E2] bg-white px-3.5 text-sm text-[#182026] outline-none transition focus:border-[#438C78] focus:ring-2 focus:ring-[#438C78]/15";
const timezones = ["America/Argentina/Buenos_Aires", "America/Argentina/Cordoba", "America/Argentina/Mendoza", "America/Montevideo", "America/Santiago", "America/Sao_Paulo", "America/Bogota", "America/Lima", "Europe/Madrid"];
const EMPTY_ROOM_TYPES: RoomTypeDTO[] = [];

function message(error: unknown) { return error instanceof ApiError ? error.message : "No pudimos completar la acción. Reintentá."; }
function rateLabel(rate: string | null, currency: string) {
  if (rate === null) return "Tarifa pendiente";
  try { return new Intl.NumberFormat("es-AR", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(rate)); }
  catch { return `${currency} ${rate}`; }
}

export function HotelsScreen() {
  const { snapshot, preflight } = useAccess();
  const member = snapshot?.memberships.find(item => item.organization.id === snapshot.activeOrganizationId);
  const organization = member?.organization;
  const organizationId = organization?.id;
  const canManage = member?.role === "OWNER" || member?.role === "ADMIN";
  const [hotelResult, setHotelResult] = useState<{ organizationId: string; hotels: HotelDTO[] } | null>(null);
  const [hotelFailure, setHotelFailure] = useState<{ organizationId: string; message: string } | null>(null);
  const preserveHotelViewRef = useRef<{ organizationId: string | undefined; preserve: boolean } | null>(null);
  const [retry, setRetry] = useState(0);
  const [selectedHotelId, setSelectedHotelId] = useState("");
  const [showHotelList, setShowHotelList] = useState(true);
  const [section, setSection] = useState<Section>("rooms");
  const [query, setQuery] = useState("");
  const [roomStatus, setRoomStatus] = useState<"all" | RoomOperationalStatus>("all");
  const [roomTypeFilter, setRoomTypeFilter] = useState("all");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [archive, setArchive] = useState<Archivable | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!organizationId) return;
    const controller = new AbortController();
    getHotels(organizationId, "all", controller.signal)
      .then(rows => { if (!controller.signal.aborted) { const preserveView = preserveHotelViewRef.current?.organizationId === organizationId && preserveHotelViewRef.current.preserve; preserveHotelViewRef.current = null; setHotelResult({ organizationId, hotels: rows }); setHotelFailure(null); setSelectedHotelId(current => rows.some(row => row.id === current) ? current : rows.find(row => !row.archived)?.id ?? rows[0]?.id ?? ""); if (!preserveView) setShowHotelList(rows.filter(row => !row.archived).length > 1); } })
      .catch(reason => { if (!controller.signal.aborted) setHotelFailure({ organizationId, message: message(reason) }); });
    return () => controller.abort();
  }, [organizationId, retry]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const hotels = hotelResult?.organizationId === organizationId ? hotelResult?.hotels ?? null : null;
  const loadingError = hotelFailure?.organizationId === organizationId ? hotelFailure?.message ?? "" : "";
  const activeHotels = useMemo(() => (hotels ?? []).filter(hotel => !hotel.archived), [hotels]);
  const selectedHotel = showHotelList ? null : (hotels ?? []).find(hotel => hotel.id === selectedHotelId) ?? null;
  const roomTypes = selectedHotel?.roomTypes ?? EMPTY_ROOM_TYPES;
  const visibleRoomTypes = roomTypes.filter(type => !type.archived);
  const rooms = visibleRoomTypes.flatMap(type => type.rooms.filter(room => !room.archived).map(room => ({ ...room, roomType: type })));
  const normalizedQuery = query.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const visibleRooms = rooms.filter(({ name, note, roomType, status }) => (!normalizedQuery || `${name} ${roomType.name} ${note ?? ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(normalizedQuery)) && (roomStatus === "all" || status === roomStatus) && (roomTypeFilter === "all" || roomType.id === roomTypeFilter));

  function refresh(noticeText?: string) {
    setHotelFailure(null);
    setRetry(value => value + 1);
    if (noticeText) setNotice(noticeText);
  }

  async function perform(action: () => Promise<unknown>, done: string) {
    setBusy(true); setError("");
    try { await preflight(); await action(); setPanel(null); setArchive(null); preserveHotelViewRef.current = { organizationId, preserve: !showHotelList }; await refresh(done); }
    catch (reason) { setError(message(reason)); }
    finally { setBusy(false); }
  }

  if (!organization || !organizationId) return null;

  return <section aria-label="Gestión de hoteles y habitaciones" className="min-w-0 pb-12 text-[#182026]">
    {!selectedHotel ? <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#EBF5F2] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#365E59]"><Buildings size={13} weight="bold" /> GESTIÓN / ALOJAMIENTO</div>
        <h1 className="text-2xl font-semibold tracking-tight">Habitaciones</h1>
        <p className="mt-1 text-sm text-[#5A6772]">Elegí una propiedad para organizar sus habitaciones y tipos, o agregá un nuevo hotel.</p>
      </div>
      {canManage && <button type="button" className={buttonPrimary} onClick={() => { setError(""); setPanel({ kind: "hotel" }); }}><Plus size={17} weight="bold" />Agregar hotel</button>}
    </header> : null}

    {loadingError ? <div className="rounded-2xl border border-[#F1D5D2] bg-white p-6" role="alert"><p className="font-semibold">No pudimos cargar los hoteles</p><p className="mt-1 text-sm text-[#667078]">{loadingError}</p><button className={`${buttonSecondary} mt-4`} onClick={() => setRetry(value => value + 1)}>Reintentar</button></div> : null}
    {!hotels && !loadingError ? <div role="status" className="rounded-2xl border border-[#E4E9E7] bg-white p-8 text-sm text-[#667078]">Cargando hoteles…</div> : null}
    {hotels && !activeHotels.length ? <div className="rounded-[24px] border border-[#E4E9E7] bg-white px-6 py-12 text-center shadow-[0_20px_50px_-38px_rgba(24,32,38,.24)]"><span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[#EBF5F2] text-[#365E59]"><Buildings size={24} /></span><h2 className="mt-4 text-lg font-semibold">Todavía no agregaste un hotel</h2><p className="mx-auto mt-1 max-w-md text-sm text-[#667078]">Creá tu primera propiedad para organizar tipos y habitaciones en un solo lugar.</p>{canManage && <button type="button" className={`${buttonPrimary} mt-5`} onClick={() => setPanel({ kind: "hotel" })}><Plus size={17} />Agregar hotel</button>}</div> : null}

    {hotels && activeHotels.length > 0 && !selectedHotel ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-2">{activeHotels.map(hotel => <HotelCard key={hotel.id} hotel={hotel} selected={false} onOpen={() => { setSelectedHotelId(hotel.id); setShowHotelList(false); }} onEdit={() => setPanel({ kind: "hotel", hotel })} onArchive={() => setArchive({ kind: "hotel", id: hotel.id, hotelId: hotel.id, name: hotel.name, version: hotel.version })} onTogglePublish={() => perform(() => updateHotel(organizationId, hotel.id, { published: !hotel.published }, hotel.version), hotel.published ? "Hotel despublicado" : "Hotel publicado")} canManage={canManage} />)}</div> : null}

    {selectedHotel && !selectedHotel.archived ? <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => { setShowHotelList(true); setQuery(""); setRoomTypeFilter("all"); }} className={`${buttonSecondary} min-h-9 rounded-full px-3 text-xs`}><ArrowLeft size={14} />Hoteles ({activeHotels.length})</button>
        <label className="sr-only" htmlFor="hotel-picker">Elegir hotel</label>
        <select id="hotel-picker" value={selectedHotel.id} onChange={event => { setSelectedHotelId(event.target.value); setShowHotelList(false); setQuery(""); setRoomStatus("all"); setRoomTypeFilter("all"); }} className="h-9 max-w-full rounded-full border border-[#DCE5E2] bg-white px-3 text-xs font-medium text-[#24312F] outline-none focus:border-[#438C78] focus:ring-2 focus:ring-[#438C78]/15">{activeHotels.map(hotel => <option key={hotel.id} value={hotel.id}>{hotel.name}</option>)}</select>
        {canManage && <button type="button" className={`${buttonSecondary} min-h-9 rounded-full border-dashed px-3 text-xs`} onClick={() => setPanel({ kind: "hotel" })}><Plus size={14} />Agregar hotel</button>}
        {canManage && <button type="button" className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#52635E] hover:bg-white" onClick={() => setPanel({ kind: "hotel", hotel: selectedHotel })}><PencilSimple size={13} />Editar hotel</button>}
      </div>

      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-2xl font-semibold tracking-tight">{selectedHotel.name}</h2><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${selectedHotel.published ? "bg-[#DDF4EA] text-[#276856]" : "bg-[#F1F4F3] text-[#5A6772]"}`}>{selectedHotel.published ? "Publicado" : "Sin publicar"}</span></div><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#667078]"><span className="inline-flex items-center gap-1.5"><Clock size={14} />Entrada {selectedHotel.checkInTime} · salida {selectedHotel.checkOutTime}</span><span className="inline-flex items-center gap-1.5"><Globe size={14} />{selectedHotel.timezone}</span></div></div>
        {canManage && <div className="flex flex-wrap gap-2"><button type="button" className={buttonSecondary} onClick={() => setSection("types")}><Users size={15} />Administrar tipos</button><button type="button" className={buttonPrimary} onClick={() => { setSection("rooms"); setPanel({ kind: "room" }); }}><Plus size={16} />Agregar habitación</button></div>}
      </div>

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard label="Habitaciones" value={String(rooms.length)} detail={`${rooms.filter(room => room.status === "AVAILABLE").length} disponibles`} icon={<Bed size={17} />} />
        <SummaryCard label="Tipos de habitación" value={String(visibleRoomTypes.length)} detail={`${visibleRoomTypes.filter(type => type.published).length} publicados`} icon={<Users size={17} />} />
        <SummaryCard label="Fuera de servicio" value={String(rooms.filter(room => room.status === "OUT_OF_SERVICE").length)} detail={`${rooms.filter(room => room.status === "OUT_OF_SERVICE").length} ${rooms.filter(room => room.status === "OUT_OF_SERVICE").length === 1 ? "unidad en pausa" : "unidades en pausa"}`} icon={<WarningCircle size={17} />} />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit rounded-xl border border-[#E4E9E7] bg-white p-1" role="tablist" aria-label="Contenido del hotel">
          <button type="button" role="tab" aria-selected={section === "rooms"} onClick={() => { setSection("rooms"); setQuery(""); setRoomTypeFilter("all"); }} className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium ${section === "rooms" ? "bg-[#365E59] text-white" : "text-[#596660] hover:bg-[#F3F7F5]"}`}><Bed size={15} />Habitaciones <span className={`rounded-full px-1.5 text-[10px] ${section === "rooms" ? "bg-white/20" : "bg-[#EEF3F1]"}`}>{rooms.length}</span></button>
          <button type="button" role="tab" aria-selected={section === "types"} onClick={() => { setSection("types"); setQuery(""); setRoomTypeFilter("all"); }} className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium ${section === "types" ? "bg-[#365E59] text-white" : "text-[#596660] hover:bg-[#F3F7F5]"}`}><Users size={15} />Tipos de habitación <span className={`rounded-full px-1.5 text-[10px] ${section === "types" ? "bg-white/20" : "bg-[#EEF3F1]"}`}>{visibleRoomTypes.length}</span></button>
        </div>
        {canManage && <button type="button" className={buttonPrimary} onClick={() => setPanel(section === "rooms" ? { kind: "room" } : { kind: "type" })}><Plus size={17} weight="bold" />{section === "rooms" ? "Agregar habitación" : "Agregar tipo"}</button>}
      </div>

      {section === "rooms" ? <>
        <div className="mb-4 rounded-2xl border border-[#E4E9E7] bg-white p-3 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <label className="relative min-w-0 flex-1"><span className="sr-only">Buscar por número, nombre o nota</span><MagnifyingGlass size={17} className="absolute top-3 left-3.5 text-[#84918C]" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por número, nombre o nota…" className="h-10 w-full max-w-xl rounded-xl border border-[#DCE5E2] bg-[#FAFCFB] pr-3 pl-10 text-sm outline-none focus:border-[#438C78] focus:ring-2 focus:ring-[#438C78]/15" /></label>
            <div className="flex flex-wrap gap-1.5" aria-label="Filtrar habitaciones por estado">
              {([{ value: "all", label: "Todas" }, { value: "AVAILABLE", label: "Disponibles" }, { value: "OUT_OF_SERVICE", label: "Fuera de servicio" }] as const).map(option => <button key={option.value} type="button" aria-pressed={roomStatus === option.value} onClick={() => setRoomStatus(option.value)} className={`min-h-8 rounded-full px-3 text-xs font-medium transition ${roomStatus === option.value ? "bg-[#365E59] text-white" : "bg-[#F3F7F5] text-[#52635E] hover:bg-[#E8F0ED]"}`}>{option.label}</button>)}
            </div>
          </div>
          {visibleRoomTypes.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#EEF1EF] pt-3"><span className="mr-1 text-xs text-[#667078]">Tipo:</span><button type="button" aria-pressed={roomTypeFilter === "all"} onClick={() => setRoomTypeFilter("all")} className={`rounded-full border px-3 py-1 text-xs ${roomTypeFilter === "all" ? "border-[#9EC9B8] bg-[#EAF6F1] text-[#276856]" : "border-[#E4E9E7] text-[#52635E] hover:bg-[#F7F9F8]"}`}>Todos</button>{visibleRoomTypes.map(type => <button key={type.id} type="button" aria-pressed={roomTypeFilter === type.id} onClick={() => setRoomTypeFilter(type.id)} className={`rounded-full border px-3 py-1 text-xs ${roomTypeFilter === type.id ? "border-[#9EC9B8] bg-[#EAF6F1] text-[#276856]" : "border-[#E4E9E7] text-[#52635E] hover:bg-[#F7F9F8]"}`}>{type.name}</button>)}</div>}
        </div>
        {visibleRooms.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{visibleRooms.map(({ roomType, ...room }) => <RoomCard key={room.id} room={room} roomType={roomType} canManage={canManage} onEdit={() => setPanel({ kind: "room", room })} onToggle={() => perform(() => updateRoom(organizationId, selectedHotel.id, room.id, { status: room.status === "AVAILABLE" ? "OUT_OF_SERVICE" : "AVAILABLE" }, room.version), room.status === "AVAILABLE" ? "Habitación marcada fuera de servicio" : "Habitación disponible")} onArchive={() => setArchive({ kind: "room", id: room.id, hotelId: room.hotelId, name: room.name, version: room.version })} />)}</div> : <EmptyState title={query || roomStatus !== "all" ? "No hay coincidencias" : "Todavía no hay habitaciones"} text={query || roomStatus !== "all" ? "Probá cambiar la búsqueda o el filtro." : "Agregá las habitaciones físicas para tenerlas organizadas por tipo."} action={canManage && !query && roomStatus === "all" ? <button className={buttonSecondary} onClick={() => setPanel({ kind: "room" })}><Plus size={16} />Agregar habitación</button> : undefined} />}
      </> : roomTypes.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{roomTypes.map(type => <RoomTypeCard key={type.id} roomType={type} canManage={canManage} onEdit={() => setPanel({ kind: "type", roomType: type })} onToggle={() => perform(() => updateRoomType(organizationId, selectedHotel.id, type.id, { published: !type.published }, type.version), type.published ? "Tipo despublicado" : "Tipo publicado")} onAddRoom={() => setPanel({ kind: "room", roomTypeId: type.id })} onArchive={() => setArchive({ kind: "type", id: type.id, hotelId: selectedHotel.id, name: type.name, version: type.version })} />)}</div> : <EmptyState title="Todavía no hay tipos de habitación" text="Creá un tipo para definir capacidad, características y tarifa base." action={canManage ? <button className={buttonSecondary} onClick={() => setPanel({ kind: "type" })}><Plus size={16} />Agregar tipo</button> : undefined} />}
    </> : null}

    {selectedHotel?.archived ? <div className="rounded-2xl border border-[#E4E9E7] bg-white p-6"><h2 className="text-lg font-semibold">{selectedHotel.name} está archivado</h2><p className="mt-1 text-sm text-[#667078]">Podés reactivarlo para volver a administrar sus habitaciones.</p>{canManage && <button className={`${buttonSecondary} mt-4`} onClick={() => perform(() => updateHotel(organizationId, selectedHotel.id, { archived: false }, selectedHotel.version), "Hotel reactivado")}>Reactivar hotel</button>}</div> : null}

    {hotels && hotels.some(hotel => hotel.archived) ? <details className="mt-7 rounded-2xl border border-[#E4E9E7] bg-white p-4"><summary className="cursor-pointer text-sm font-semibold text-[#46534F]">Hoteles archivados ({hotels.filter(hotel => hotel.archived).length})</summary><div className="mt-3 grid gap-3 sm:grid-cols-2">{hotels.filter(hotel => hotel.archived).map(hotel => <HotelCard key={hotel.id} hotel={hotel} selected={hotel.id === selectedHotelId} onOpen={() => { setSelectedHotelId(hotel.id); setShowHotelList(false); }} onEdit={() => setPanel({ kind: "hotel", hotel })} onArchive={() => setArchive({ kind: "hotel", id: hotel.id, hotelId: hotel.id, name: hotel.name, version: hotel.version })} canManage={canManage} />)}</div></details> : null}

    {error && !panel && !archive ? <div role="alert" className="mt-4 rounded-xl border border-[#F1D5D2] bg-[#FDF2F2] p-3 text-sm text-[#9E2D24]">{error}</div> : null}
    {notice ? <p role="status" className="fixed inset-x-4 bottom-20 z-30 mx-auto flex w-fit items-center gap-2 rounded-xl bg-[#182026] px-4 py-2.5 text-xs font-medium text-white shadow-lg md:bottom-6"><Check className="text-[#65BFA5]" />{notice}</p> : null}

    {panel ? <EntityDialog panel={panel} hotel={selectedHotel} currency={organization.currency} busy={busy} error={error} close={() => { if (!busy) { setPanel(null); setError(""); } }} save={async input => {
      if (!organizationId) return;
      if (panel.kind === "hotel") {
        const value = input as CreateHotelInput;
        await perform(() => panel.hotel ? updateHotel(organizationId, panel.hotel.id, value, panel.hotel.version) : createHotel(organizationId, value), panel.hotel ? "Hotel actualizado" : "Hotel creado");
      } else if (panel.kind === "type" && selectedHotel) {
        const value = input as CreateRoomTypeInput;
        await perform(() => panel.roomType ? updateRoomType(organizationId, selectedHotel.id, panel.roomType.id, value, panel.roomType.version) : createRoomType(organizationId, selectedHotel.id, value), panel.roomType ? "Tipo actualizado" : "Tipo creado");
      } else if (panel.kind === "room" && selectedHotel) {
        const value = input as CreateRoomInput;
        await perform(() => panel.room ? updateRoom(organizationId, selectedHotel.id, panel.room.id, value, panel.room.version) : createRoom(organizationId, selectedHotel.id, value), panel.room ? "Habitación actualizada" : "Habitación creada");
      }
    }} /> : null}
    {archive ? <ConfirmArchive item={archive} busy={busy} error={error} close={() => { if (!busy) { setArchive(null); setError(""); } }} confirm={() => {
      if (!organizationId) return;
      if (archive.kind === "hotel") return perform(() => updateHotel(organizationId, archive.id, { archived: true }, archive.version), "Hotel archivado");
      if (archive.kind === "type") return perform(() => updateRoomType(organizationId, archive.hotelId, archive.id, { archived: true }, archive.version), "Tipo archivado");
      return perform(() => updateRoom(organizationId, archive.hotelId, archive.id, { archived: true }, archive.version), "Habitación archivada");
    }} /> : null}
  </section>;
}

function HotelCard({ hotel, selected, onOpen, onEdit, onArchive, onTogglePublish, canManage }: { hotel: HotelDTO; selected: boolean; onOpen(): void; onEdit(): void; onArchive(): void; onTogglePublish?: () => void; canManage: boolean }) {
  const roomCount = hotel.roomTypes.filter(type => !type.archived).reduce((count, type) => count + type.rooms.filter(room => !room.archived).length, 0);
  const typeCount = hotel.roomTypes.filter(type => !type.archived).length;
  return <article className={`rounded-[18px] border bg-white p-4 shadow-[0_12px_32px_-28px_rgba(24,32,38,.35)] sm:p-5 ${selected ? "border-[#438C78] ring-2 ring-[#438C78]/15" : "border-[#E4E9E7]"}`}>
    <div className="flex items-start gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#DDF4EA] text-[#365E59]"><Buildings size={20} weight="duotone" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><h3 className="truncate text-base font-semibold"><button type="button" onClick={onOpen} className="max-w-full truncate text-left text-[#182026] hover:text-[#365E59] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#438C78]">{hotel.name}</button></h3><p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#667078]"><Globe size={13} />{hotel.timezone}</p></div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${hotel.archived ? "bg-[#F1F4F3] text-[#667078]" : hotel.published ? "bg-[#DDF4EA] text-[#276856]" : "bg-[#F1F4F3] text-[#667078]"}`}>{hotel.archived ? "Archivado" : hotel.published ? "Publicado" : "Sin publicar"}</span>
        </div>
      </div>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#F5F8F7] px-3 py-3.5">
      <div className="flex min-w-0 items-start gap-2"><Clock size={15} className="mt-0.5 shrink-0 text-[#58746D]" /><div><p className="text-[10px] text-[#667078]">Entrada / salida</p><p className="mt-0.5 text-xs font-medium text-[#24312F]">{hotel.checkInTime} hs · {hotel.checkOutTime} hs</p></div></div>
      <div className="flex min-w-0 items-start gap-2"><Bed size={15} className="mt-0.5 shrink-0 text-[#58746D]" /><div><p className="text-[10px] text-[#667078]">Espacios configurados</p><p className="mt-0.5 text-xs font-medium text-[#24312F]">{roomCount} habitaciones · {typeCount} tipos</p></div></div>
    </div>
    {canManage && <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EEF1EF] pt-3">
      {!hotel.archived ? <button type="button" onClick={onOpen} className={`${buttonPrimary} min-h-9 flex-1 justify-center px-3 text-xs`}><span>Gestionar habitaciones</span><ArrowRight size={15} /></button> : <button type="button" onClick={onOpen} className={`${buttonPrimary} min-h-9 flex-1 justify-center px-3 text-xs`}>Ver hotel archivado</button>}
      {!hotel.archived && onTogglePublish && <button type="button" onClick={onTogglePublish} className={`${buttonSecondary} min-h-9 px-2.5 text-xs`}><span aria-hidden="true">{hotel.published ? <EyeSlash size={14} /> : <Eye size={14} />}</span><span className="hidden sm:inline">{hotel.published ? "Despublicar" : "Publicar"}</span><span className="sr-only sm:hidden">{hotel.published ? "Despublicar" : "Publicar"}</span></button>}
      <button type="button" onClick={onEdit} className={`${buttonSecondary} min-h-9 px-2.5 text-xs`}><PencilSimple size={14} /><span className="hidden sm:inline">Editar</span><span className="sr-only sm:hidden">Editar {hotel.name}</span></button>
      {!hotel.archived && <button type="button" onClick={onArchive} className={`${buttonSecondary} min-h-9 px-2.5 text-xs`}><Archive size={14} /><span className="hidden sm:inline">Archivar</span><span className="sr-only sm:hidden">Archivar {hotel.name}</span></button>}
    </div>}
  </article>;
}

function SummaryCard({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: React.ReactNode }) { return <div className="rounded-2xl border border-[#E4E9E7] bg-white px-4 py-3.5"><div className="flex items-center justify-between gap-2 text-[#6C7B75]"><span className="text-xs font-medium">{label}</span><span className="flex size-9 items-center justify-center rounded-xl bg-[#EAF6F1] text-[#365E59]">{icon}</span></div><div className="mt-1 flex items-end justify-between gap-2"><p className="text-2xl font-semibold tracking-tight">{value}</p><p className="pb-1 text-[11px] text-[#667078]">{detail}</p></div></div>; }

function RoomCard({ room, roomType, canManage, onEdit, onToggle, onArchive }: { room: RoomDTO; roomType: RoomTypeDTO; canManage: boolean; onEdit(): void; onToggle(): void; onArchive(): void }) {
  return <article className="flex min-h-[190px] flex-col rounded-[18px] border border-[#E4E9E7] bg-white p-4 shadow-[0_12px_32px_-28px_rgba(24,32,38,.35)]"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-base font-semibold">{room.name}</h3><p className="mt-1 text-sm text-[#52635E]">{roomType.name}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${room.status === "AVAILABLE" ? "bg-[#DDF4EA] text-[#276856]" : "bg-[#FFF2E3] text-[#9A5B13]"}`}><span aria-hidden="true">● </span>{room.status === "AVAILABLE" ? "Disponible" : "Fuera de servicio"}</span></div><div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#52635E]"><span className="inline-flex items-center gap-1.5"><Users size={14} />Hasta {roomType.maxCapacity} {roomType.maxCapacity === 1 ? "persona" : "personas"}</span><span className="inline-flex items-center gap-1.5"><Tag size={14} />{rateLabel(roomType.baseRate, roomType.currency)} / noche</span></div>{room.note && <p className="mt-3 rounded-xl bg-[#F5F8F7] px-3 py-2 text-xs leading-5 text-[#52635E]">{room.note}</p>}<div className="mt-auto pt-4">{canManage && <div className="flex gap-1.5 border-t border-[#EEF1EF] pt-3"><button type="button" aria-label={room.status === "AVAILABLE" ? `Marcar ${room.name} fuera de servicio` : `Marcar ${room.name} disponible`} className={`${buttonCompact} min-w-0 flex-1 whitespace-nowrap`} onClick={onToggle}>{room.status === "AVAILABLE" ? "Fuera de servicio" : "Disponible"}</button><button type="button" className={`${buttonCompact} px-2`} onClick={onEdit}><PencilSimple size={13} />Editar</button><button type="button" aria-label={`Archivar habitación ${room.name}`} className={`${buttonCompact} size-9 shrink-0 px-0`} onClick={onArchive}><Archive size={14} /></button></div>}</div></article>;
}

function RoomTypeCard({ roomType, canManage, onEdit, onToggle, onAddRoom, onArchive }: { roomType: RoomTypeDTO; canManage: boolean; onEdit(): void; onToggle(): void; onAddRoom(): void; onArchive(): void }) {
  return <article className="rounded-2xl border border-[#E4E9E7] bg-white p-4 shadow-[0_12px_32px_-28px_rgba(24,32,38,.35)]"><div className="flex items-start justify-between gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-[#EBF5F2] text-[#365E59]"><Users size={20} /></span><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${roomType.published ? "bg-[#EBF5F2] text-[#365E59]" : "bg-[#F1F4F3] text-[#5A6778]"}`}>{roomType.published ? "Publicado" : "Sin publicar"}</span></div><h3 className="mt-4 text-base font-semibold">{roomType.name}</h3>{roomType.description && <p className="mt-1 line-clamp-2 text-sm text-[#667078]">{roomType.description}</p>}<div className="mt-3 flex flex-wrap gap-1.5">{roomType.amenities.map(item => <span key={item} className="rounded-full bg-[#F3F7F5] px-2.5 py-1 text-[11px] text-[#52635E]">{item}</span>)}</div><div className="mt-4 flex items-end justify-between border-t border-[#EEF1EF] pt-3"><div><p className="text-xs text-[#667078]">Hasta {roomType.maxCapacity} personas</p><p className="mt-1 text-sm font-semibold">{rateLabel(roomType.baseRate, roomType.currency)} <span className="text-xs font-normal text-[#667078]">/ noche</span></p></div><span className="text-xs text-[#667078]">{roomType.rooms.length} {roomType.rooms.length === 1 ? "habitación" : "habitaciones"}</span></div>{canManage && <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 border-t border-[#EEF1EF] pt-3"><button className="text-xs font-semibold text-[#365E59] hover:underline" onClick={onEdit}>Editar</button><button className="text-xs font-semibold text-[#365E59] hover:underline" onClick={onAddRoom}>Agregar habitación</button><button className="text-xs font-semibold text-[#365E59] hover:underline" onClick={onToggle}>{roomType.published ? "Despublicar" : "Publicar"}</button><button className="text-xs font-semibold text-[#667078] hover:underline" onClick={onArchive}>Archivar</button></div>}</article>;
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) { return <div className="rounded-2xl border border-dashed border-[#D7E1DD] bg-white px-5 py-10 text-center"><h3 className="font-semibold">{title}</h3><p className="mx-auto mt-1 max-w-md text-sm text-[#667078]">{text}</p>{action && <div className="mt-4">{action}</div>}</div>; }

function EntityDialog({ panel, hotel, currency, busy, error, close, save }: { panel: Panel; hotel: HotelDTO | null; currency: string; busy: boolean; error: string; close(): void; save(value: CreateHotelInput | CreateRoomInput | CreateRoomTypeInput): Promise<void> }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const title = panel.kind === "hotel" ? panel.hotel ? "Editar hotel" : "Agregar hotel" : panel.kind === "room" ? panel.room ? "Editar habitación" : "Agregar habitación" : panel.roomType ? "Editar tipo" : "Agregar tipo de habitación";
  const [name, setName] = useState(panel.kind === "hotel" ? panel.hotel?.name ?? "" : panel.kind === "room" ? panel.room?.name ?? "" : panel.roomType?.name ?? "");
  const [timezone, setTimezone] = useState(panel.kind === "hotel" ? panel.hotel?.timezone ?? "America/Argentina/Buenos_Aires" : "America/Argentina/Buenos_Aires");
  const [checkInTime, setCheckInTime] = useState(panel.kind === "hotel" ? panel.hotel?.checkInTime ?? "15:00" : "15:00");
  const [checkOutTime, setCheckOutTime] = useState(panel.kind === "hotel" ? panel.hotel?.checkOutTime ?? "10:00" : "10:00");
  const [published, setPublished] = useState(panel.kind === "hotel" ? panel.hotel?.published ?? false : panel.kind === "type" ? panel.roomType?.published ?? false : false);
  const [roomTypeId, setRoomTypeId] = useState(panel.kind === "room" ? panel.room?.roomTypeId ?? panel.roomTypeId ?? hotel?.roomTypes[0]?.id ?? "" : "");
  const [status, setStatus] = useState<RoomOperationalStatus>(panel.kind === "room" ? panel.room?.status ?? "AVAILABLE" : "AVAILABLE");
  const [note, setNote] = useState(panel.kind === "room" ? panel.room?.note ?? "" : "");
  const [description, setDescription] = useState(panel.kind === "type" ? panel.roomType?.description ?? "" : "");
  const [capacity, setCapacity] = useState(panel.kind === "type" ? String(panel.roomType?.maxCapacity ?? 2) : "2");
  const [amenities, setAmenities] = useState(panel.kind === "type" ? panel.roomType?.amenities.join(", ") ?? "" : "");
  const [baseRate, setBaseRate] = useState(panel.kind === "type" ? panel.roomType?.baseRate ?? "" : "");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previous = document.activeElement;
    if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
    dialog.querySelector<HTMLElement>("input:not([type=checkbox]), select, textarea, button")?.focus();
    return () => {
      if (dialog.open && typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (panel.kind === "hotel") await save({ name, timezone, checkInTime, checkOutTime, published });
    else if (panel.kind === "room") await save({ name, roomTypeId, status, note: note.trim() || null });
    else await save({ name, description: description.trim() || null, maxCapacity: Number(capacity), amenities: amenities.split(",").map(item => item.trim()).filter(Boolean), baseRate: baseRate.trim() || null, published });
  }

  return <dialog ref={dialogRef} className="fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-end justify-center border-0 bg-[#182026]/40 p-0 backdrop:backdrop-blur-[2px] sm:items-center sm:p-4" aria-labelledby="hotel-dialog-title" onCancel={event => { event.preventDefault(); close(); }} onKeyDown={event => { if (event.key === "Escape") close(); }}><form onSubmit={submit} className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[24px] bg-white p-5 shadow-2xl sm:rounded-[24px] sm:p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#668079]">{panel.kind === "hotel" ? "Propiedad" : hotel?.name}</p><h2 id="hotel-dialog-title" className="mt-1 text-xl font-semibold">{title}</h2></div><button type="button" aria-label="Cerrar" className="rounded-lg p-2 text-[#667078] hover:bg-[#F3F7F5]" onClick={close}><X size={18} /></button></div>
    {panel.kind === "hotel" ? <div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="sm:col-span-2 text-sm font-medium">Nombre<input required maxLength={100} autoFocus className={fieldClass} value={name} onChange={event => setName(event.target.value)} placeholder="Ej.: Hotel Centro" /></label><label className="sm:col-span-2 text-sm font-medium">Zona horaria<input required list="hotel-timezone-options" className={fieldClass} value={timezone} onChange={event => setTimezone(event.target.value)} placeholder="Ej.: America/Argentina/Buenos_Aires" /><datalist id="hotel-timezone-options">{timezones.map(value => <option key={value} value={value} />)}</datalist><span className="mt-1 block text-xs text-[#667078]">Usá una zona IANA para la ubicación del hotel.</span></label><label className="text-sm font-medium">Entrada<input required type="time" className={fieldClass} value={checkInTime} onChange={event => setCheckInTime(event.target.value)} /></label><label className="text-sm font-medium">Salida<input required type="time" className={fieldClass} value={checkOutTime} onChange={event => setCheckOutTime(event.target.value)} /></label><label className="sm:col-span-2 flex items-center justify-between rounded-xl border border-[#E4E9E7] p-3 text-sm"><span><span className="block font-medium">Publicar hotel</span><span className="mt-0.5 block text-xs text-[#667078]">Habilita su presencia en la oferta pública futura.</span></span><input type="checkbox" className="size-4 accent-[#365E59]" checked={published} onChange={event => setPublished(event.target.checked)} /></label></div> : null}
    {panel.kind === "room" ? <div className="mt-5 grid gap-4"><label className="text-sm font-medium">Número o nombre<input required maxLength={50} autoFocus className={fieldClass} value={name} onChange={event => setName(event.target.value)} placeholder="Ej.: 101" /></label><label className="text-sm font-medium">Tipo de habitación<select required className={fieldClass} value={roomTypeId} onChange={event => setRoomTypeId(event.target.value)}><option value="">Elegí un tipo</option>{(hotel?.roomTypes ?? []).filter(item => !item.archived).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="text-sm font-medium">Estado<select className={fieldClass} value={status} onChange={event => setStatus(event.target.value as RoomOperationalStatus)}><option value="AVAILABLE">Disponible</option><option value="OUT_OF_SERVICE">Fuera de servicio</option></select></label><label className="text-sm font-medium">Nota <span className="font-normal text-[#77827E]">(opcional)</span><textarea maxLength={1000} rows={3} className={`${fieldClass} h-auto py-3`} value={note} onChange={event => setNote(event.target.value)} placeholder="Un detalle útil para el equipo" /></label>{!hotel?.roomTypes.length && <p className="rounded-xl bg-[#FFF8E8] p-3 text-sm text-[#765315]">Primero agregá un tipo de habitación.</p>}</div> : null}
    {panel.kind === "type" ? <div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="sm:col-span-2 text-sm font-medium">Nombre<input required maxLength={100} autoFocus className={fieldClass} value={name} onChange={event => setName(event.target.value)} placeholder="Ej.: Doble" /></label><label className="sm:col-span-2 text-sm font-medium">Descripción <span className="font-normal text-[#77827E]">(opcional)</span><textarea maxLength={1000} rows={2} className={`${fieldClass} h-auto py-3`} value={description} onChange={event => setDescription(event.target.value)} /></label><label className="text-sm font-medium">Capacidad máxima<input required type="number" min={1} max={30} className={fieldClass} value={capacity} onChange={event => setCapacity(event.target.value)} /></label><label className="text-sm font-medium">Tarifa base por noche<input type="number" min={0} step="0.01" className={fieldClass} value={baseRate} onChange={event => setBaseRate(event.target.value)} placeholder="Dejar vacía si falta definirla" /><span className="mt-1 block text-xs text-[#667078]">Moneda de la organización: {currency}</span></label><label className="sm:col-span-2 text-sm font-medium">Características <span className="font-normal text-[#77827E]">(separadas por coma)</span><input className={fieldClass} value={amenities} onChange={event => setAmenities(event.target.value)} placeholder="Wi-Fi, baño privado, desayuno" /></label><label className="sm:col-span-2 flex items-center justify-between rounded-xl border border-[#E4E9E7] p-3 text-sm"><span><span className="block font-medium">Publicar tipo</span><span className="mt-0.5 block text-xs text-[#667078]">Puede mostrarse en una oferta pública futura.</span></span><input type="checkbox" className="size-4 accent-[#365E59]" checked={published} onChange={event => setPublished(event.target.checked)} /></label></div> : null}
    {error && <p role="alert" className="mt-4 rounded-xl bg-[#FDF2F2] p-3 text-sm text-[#9E2D24]">{error}</p>}<div className="mt-6 flex justify-end gap-2 border-t border-[#EEF1EF] pt-4"><button type="button" className={buttonSecondary} onClick={close} disabled={busy}>Cancelar</button><button type="submit" className={buttonPrimary} disabled={busy || panel.kind === "room" && !hotel?.roomTypes.length}>{busy ? "Guardando…" : "Guardar"}</button></div>
  </form></dialog>;
}

function ConfirmArchive({ item, busy, error, close, confirm }: { item: Archivable; busy: boolean; error: string; close(): void; confirm(): void }) { const dialogRef = useRef<HTMLDialogElement>(null); useEffect(() => { const dialog = dialogRef.current; if (!dialog) return; const previous = document.activeElement; if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", ""); dialog.querySelector<HTMLElement>("button")?.focus(); return () => { if (dialog.open && typeof dialog.close === "function") dialog.close(); else dialog.removeAttribute("open"); if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); }; }, []); return <dialog ref={dialogRef} className="fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-[#182026]/40 p-4 backdrop:backdrop-blur-[2px]" aria-labelledby="archive-title" onCancel={event => { event.preventDefault(); close(); }} onKeyDown={event => { if (event.key === "Escape") close(); }}><div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"><h2 id="archive-title" className="text-lg font-semibold">Archivar {item.kind === "hotel" ? "hotel" : item.kind === "type" ? "tipo" : "habitación"}?</h2><p className="mt-2 text-sm leading-6 text-[#667078]">“{item.name}” dejará de aparecer en la gestión activa. Se conservan sus datos.</p>{error && <p role="alert" className="mt-3 rounded-xl bg-[#FDF2F2] p-3 text-sm text-[#9E2D24]">{error}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" className={buttonSecondary} onClick={close} disabled={busy}>Cancelar</button><button type="button" className="inline-flex min-h-10 items-center rounded-xl bg-[#9E3D35] px-4 py-2 text-sm font-semibold text-white hover:bg-[#84332D] disabled:opacity-50" onClick={confirm} disabled={busy}>{busy ? "Archivando…" : "Archivar"}</button></div></div></dialog>; }
