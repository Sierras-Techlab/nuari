"use client";

import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { User } from "@phosphor-icons/react/dist/csr/User";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { useAccess } from "@/features/access/access-provider";
import { addStaff, listStaff, listStaffServices, readStaff, saveStaff } from "@/features/staff/staff-adapter";
import type { StaffDTO, StaffPageDTO, StaffServicePageDTO, StaffSummaryDTO } from "@/lib/api/contracts";
import { CollectionState, FormField, SectionCard, SectionIntro, actionClass, inputClass } from "@/features/workspace/section-ui";
import { WorkspaceDialog } from "@/features/workspace/workspace-dialog";

type CapturedContext = { organizationId: string; userId: string };
const PAGE_SIZE = 25;

export function ProfessionalsScreen() {
  const { snapshot } = useAccess();
  const contextKey = snapshot ? `${snapshot.user.id}:${snapshot.activeOrganizationId ?? "none"}` : "no-context";
  return <ProfessionalsWorkspace key={contextKey} />;
}

function ProfessionalsWorkspace() {
  const { snapshot, preflight } = useAccess();
  const organizationId = snapshot?.activeOrganizationId ?? null;
  const userId = snapshot?.user.id ?? null;
  const role = snapshot?.memberships.find((member) => member.organization.id === organizationId)?.role;
  const canManage = role === "OWNER" || role === "ADMIN";
  const contextRef = useRef<CapturedContext | null>(null);
  const preflightRef = useRef(preflight);
  const [page, setPage] = useState<StaffPageDTO | null>(null);
  const [services, setServices] = useState<StaffServicePageDTO | null>(null);
  const [moreLoading, setMoreLoading] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const moreRequest = useRef<AbortController | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"active" | "inactive" | "all">("active");
  const [offset, setOffset] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<StaffDTO | null>(null);
  const [editing, setEditing] = useState<StaffDTO | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    contextRef.current = organizationId && userId ? { organizationId, userId } : null;
    preflightRef.current = preflight;
  }, [organizationId, userId, preflight]);

  useEffect(() => {
    if (queryInput.trim() === query) return;
    const timer = window.setTimeout(() => { setQuery(queryInput.trim()); setOffset(0); setLoading(true); setError(null); }, 250);
    return () => window.clearTimeout(timer);
  }, [queryInput, query]);

  const refresh = useCallback(() => { setLoading(true); setError(null); if (selectedId && canManage) setDetailLoading(true); setRevision((value) => value + 1); }, [selectedId, canManage]);
  const isCurrent = (captured: CapturedContext) => contextRef.current?.organizationId === captured.organizationId && contextRef.current.userId === captured.userId;

  useEffect(() => {
    const captured = organizationId && userId ? { organizationId, userId } : null;
    const controller = new AbortController();
    let active = true;
    if (!captured) return () => { active = false; controller.abort(); };
    void (async () => {
      try {
        await Promise.resolve();
        if (!active || !isCurrent(captured)) return;
        const result = await listStaff(captured.organizationId, { limit: PAGE_SIZE, offset, status, ...(query ? { q: query } : {}) }, controller.signal);
        if (!active || !isCurrent(captured)) return;
        setPage(result);
      } catch (reason) {
        if (!active || controller.signal.aborted || !isCurrent(captured)) return;
        setError(reason instanceof Error ? reason.message : "No se pudieron cargar los profesionales.");
      } finally { if (active && isCurrent(captured)) setLoading(false); }
    })();
    return () => { active = false; controller.abort(); };
  }, [organizationId, userId, offset, status, query, revision]);

  useEffect(() => {
    const captured = organizationId && userId ? { organizationId, userId } : null;
    const controller = new AbortController();
    let active = true;
    if (!captured || !selectedId) {
      return () => { active = false; controller.abort(); };
    }
    void (async () => {
      try {
        await Promise.resolve();
        if (!active || !isCurrent(captured)) return;
        await Promise.all([
          canManage ? readStaff(captured.organizationId, selectedId, controller.signal).then((staff) => {
            if (active && isCurrent(captured)) setSelected(staff);
          }) : Promise.resolve(),
          listStaffServices(captured.organizationId, selectedId, { limit: PAGE_SIZE, offset: 0, status: "all" }, controller.signal).then((result) => {
            if (active && isCurrent(captured)) setServices(result);
          }),
        ]);
      } catch (reason) {
        if (!active || controller.signal.aborted || !isCurrent(captured)) return;
        setDetailError(reason instanceof Error ? reason.message : "No se pudo cargar la ficha profesional.");
      } finally { if (active && isCurrent(captured)) setDetailLoading(false); }
    })();
    return () => { active = false; controller.abort(); };
  }, [organizationId, userId, selectedId, canManage, revision]);

  useEffect(() => () => { moreRequest.current?.abort(); }, [organizationId, userId, selectedId]);

  async function loadMoreServices() {
    const offset = services?.pageInfo.nextOffset;
    if (!organizationId || !selectedId || offset == null || moreLoading) return;
    const controller = new AbortController();
    moreRequest.current = controller; setMoreLoading(true); setMoreError(null);
    try {
      const next = await listStaffServices(organizationId, selectedId, { limit: PAGE_SIZE, offset, status: "all" }, controller.signal);
      if (!controller.signal.aborted) setServices((current) => current ? { items: [...current.items, ...next.items], pageInfo: next.pageInfo } : current);
    } catch (reason) {
      if (!controller.signal.aborted) setMoreError(reason instanceof Error ? reason.message : "No se pudieron cargar más servicios.");
    } finally {
      if (!controller.signal.aborted) setMoreLoading(false);
    }
  }

  function clearForm() { setFormOpen(false); setEditing(null); setName(""); setEmail(""); setPhone(""); setFormError(null); }
  function startEditing(staff: StaffDTO) { setEditing(staff); setName(staff.name); setEmail(staff.email ?? ""); setPhone(staff.phone ?? ""); setFormError(null); setFormOpen(true); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const captured = organizationId && userId ? { organizationId, userId } : null;
    if (!captured || !canManage || busy) return;
    setBusy(true); setFormError(null); setNotice(null);
    try {
      await preflightRef.current();
      if (!isCurrent(captured)) return;
      const input = { name: name.trim(), email: email.trim() || null, phone: phone.trim() || null };
      if (editing) {
        const updated = await saveStaff(captured.organizationId, editing.id, input, editing.version);
        if (!isCurrent(captured)) return;
        setSelected(updated); setNotice("Cambios guardados");
      } else {
        const created = await addStaff(captured.organizationId, input);
        if (!isCurrent(captured)) return;
        setNotice("Profesional agregado"); setSelected(created); setSelectedId(created.id); setOffset(0); setStatus("active");
      }
      clearForm(); setLoading(true); setRevision((value) => value + 1);
    } catch (reason) {
      if (isCurrent(captured)) setFormError(reason instanceof Error ? reason.message : "No se pudo guardar el profesional.");
    } finally { setBusy(false); }
  }

  async function toggleActive(staff: StaffDTO) {
    const captured = organizationId && userId ? { organizationId, userId } : null;
    if (!captured || !canManage || busy) return;
    setBusy(true); setFormError(null); setNotice(null);
    try {
      await preflightRef.current();
      if (!isCurrent(captured)) return;
      const updated = await saveStaff(captured.organizationId, staff.id, { active: !staff.active }, staff.version);
      if (!isCurrent(captured)) return;
      setSelected(updated); setNotice(updated.active ? "Profesional reactivado" : "Profesional archivado");
      if (editing?.id === staff.id) clearForm();
      setLoading(true); setRevision((value) => value + 1);
    } catch (reason) { if (isCurrent(captured)) setDetailError(reason instanceof Error ? reason.message : "No se pudo actualizar el estado."); }
    finally { setBusy(false); }
  }

  const summary = page?.items.find((item) => item.id === selectedId);
  const detail = selected?.id === selectedId ? selected : summary;

  function closePanel() {
    if (busy) return;
    moreRequest.current?.abort(); setMoreLoading(false); setMoreError(null);
    clearForm(); setSelectedId(null); setSelected(null); setServices(null); setDetailError(null);
  }

  function openProfile(staff: StaffSummaryDTO) {
    setSelectedId(staff.id); setSelected(null); setServices(null);
    setDetailLoading(true); setDetailError(null); setFormOpen(false);
  }

  return <div className="space-y-7 pb-12">
    <SectionIntro label="Servicios / Profesionales" title="Profesionales" description="Consultá las fichas de quienes atienden los turnos." icon={<User size={15} />} tone="lavender" />
    {notice ? <p role="status" className="rounded-xl bg-[#EFFBF4] px-4 py-3 text-sm font-semibold text-[#35645D]">{notice}</p> : null}
    <SectionCard title="Directorio de profesionales">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-48 flex-1">
          <label htmlFor="staff-search" className="sr-only">Buscar profesionales</label>
          <MagnifyingGlass size={17} className="absolute left-3.5 top-3.5 text-[#9AA7A5]" />
          <input id="staff-search" value={queryInput} onChange={(event) => setQueryInput(event.target.value)} placeholder="Buscar profesionales" className={inputClass + " pl-10"} />
        </div>
        {canManage ? <button type="button" className={actionClass} onClick={() => { clearForm(); setSelectedId(null); setFormOpen(true); }}><Plus size={17} /> Nuevo profesional</button> : null}
        <label htmlFor="staff-status" className="sr-only">Estado</label>
        <select id="staff-status" value={status} onChange={(event) => { setStatus(event.target.value as typeof status); setOffset(0); setLoading(true); setError(null); }} className={inputClass + " sm:w-auto"}>
          <option value="active">Activos</option><option value="inactive">Archivados</option><option value="all">Todos</option>
        </select>
      </div>
      {loading && page ? <p role="status" className="mb-3 text-sm text-[#667078]">Actualizando directorio…</p> : null}
      <CollectionState loading={loading && !page} error={error} empty={!loading && !error && !page?.items.length} onRetry={refresh} />
      {!loading && !error && !!page?.items.length ? <ul className="space-y-2">{page.items.map((staff) => <li key={staff.id}>
        <button type="button" onClick={() => openProfile(staff)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E4E9E7] bg-[#FAFCFB] px-4 py-3 text-left hover:border-[#D6C8EB]">
          <strong className="text-sm">{staff.name}</strong><span className="text-xs text-[#667078]">{staff.active ? "Activo" : "Archivado"}</span>
        </button>
      </li>)}</ul> : null}
      {page ? <nav aria-label="Páginas de profesionales" className="mt-4 flex items-center justify-between">
        <button type="button" disabled={offset === 0 || loading} onClick={() => { setOffset(Math.max(0, offset - PAGE_SIZE)); setLoading(true); setError(null); }} className="px-3 py-2 text-sm font-semibold text-[#7564AF] disabled:opacity-40">Anterior</button>
        <span className="text-xs text-[#667078]">{Math.floor(offset / PAGE_SIZE) + 1}</span>
        <button type="button" disabled={!page.pageInfo.hasMore || loading} onClick={() => { setOffset(page.pageInfo.nextOffset ?? offset); setLoading(true); setError(null); }} className="px-3 py-2 text-sm font-semibold text-[#7564AF] disabled:opacity-40">Siguiente</button>
      </nav> : null}
      {page?.pageInfo.windowLimitReached ? <p className="mt-2 text-xs text-[#667078]">Acotá la búsqueda para ver más resultados.</p> : null}
    </SectionCard>
    {formOpen ? <WorkspaceDialog title={editing ? "Editar profesional" : "Nuevo profesional"} onClose={closePanel}>
      <form onSubmit={submit} className="space-y-4">
        <FormField label="Nombre" htmlFor="staff-name"><input id="staff-name" value={name} onChange={(event) => setName(event.target.value)} required className={inputClass} /></FormField>
        <FormField label="Correo" htmlFor="staff-email"><input id="staff-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} /></FormField>
        <FormField label="Teléfono" htmlFor="staff-phone"><input id="staff-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className={inputClass} /></FormField>
        <p className="text-xs text-[#667078]">Los contactos son opcionales. Las cuentas de acceso se administran en Equipo.</p>
        {formError ? <p role="alert" className="text-sm text-[#A04439]">{formError}</p> : null}
        <button type="submit" disabled={busy} className={actionClass + " w-full"}>{busy ? "Guardando…" : editing ? "Guardar cambios" : "Agregar profesional"}</button>
      </form>
    </WorkspaceDialog> : selectedId ? <WorkspaceDialog title="Ficha profesional" onClose={closePanel}>
      {detail ? <div className="space-y-4">
        <h3 className="text-lg font-bold">{detail.name}</h3>
        <p className="text-sm text-[#667078]">{detail.active ? "Activo" : "Archivado"}</p>
        {canManage && selected?.id === selectedId ? <dl className="space-y-2 text-sm">
          <div><dt className="font-bold">Teléfono</dt><dd>{selected.phone || "Sin registrar"}</dd></div>
          <div><dt className="font-bold">Correo</dt><dd>{selected.email || "Sin registrar"}</dd></div>
        </dl> : null}
        <div><h4 className="font-bold">Servicios habilitados</h4>
          {services ? services.items.length ? <ul className="mt-2 space-y-1 text-sm">{services.items.map((link) => <li key={link.serviceId}>{link.service.name} · {link.service.active ? "Activo" : "Inactivo"}</li>)}</ul> : <p className="mt-2 text-sm text-[#667078]">No tiene servicios habilitados.</p> : detailError ? null : <p role="status" className="mt-2 text-sm text-[#667078]">Cargando servicios…</p>}
          {services?.pageInfo.hasMore && services.pageInfo.nextOffset != null ? <button type="button" disabled={moreLoading} onClick={() => void loadMoreServices()} className="mt-2 text-sm font-bold text-[#35645D] underline">{moreLoading ? "Cargando…" : "Ver más servicios"}</button> : null}
          {moreError ? <p role="alert" className="mt-2 text-sm text-[#A04439]">{moreError}</p> : null}
          {services?.pageInfo.windowLimitReached ? <p className="mt-2 text-sm text-[#667078]">Consultá el catálogo para ver más servicios.</p> : null}
        </div>
        {canManage && selected?.id === selectedId ? <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => startEditing(selected)} className={actionClass}>Editar</button>
          <button type="button" disabled={busy} onClick={() => void toggleActive(selected)} className="min-h-11 rounded-xl border border-[#DDE5E2] px-4 text-sm font-bold">{selected.active ? "Archivar" : "Reactivar"}</button>
        </div> : null}
      </div> : null}
      {detailLoading && !detail ? <p role="status">Cargando ficha…</p> : null}
      {detailError ? <div role="alert" className="mt-3 text-sm text-[#A04439]"><p>{detailError}</p><button type="button" onClick={refresh} className="font-bold underline">Reintentar</button></div> : null}
    </WorkspaceDialog> : null}
  </div>;
}
