"use client";

import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { SquaresFour } from "@phosphor-icons/react/dist/csr/SquaresFour";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

import { useAccess } from "@/features/access/access-provider";
import {
  addService, addServiceCategory, assignStaffToService, listServiceCategories, listServiceStaff,
  listServices, listStaff, readService, saveService, saveServiceCategory, unassignStaffFromService,
} from "@/features/service-catalog/service-catalog-adapter";
import type { OperationalPageInfo, ServiceCategoryDTO, ServiceDTO, ServicePageDTO, StaffServiceDTO, StaffSummaryDTO } from "@/lib/api/contracts";
import { CollectionState, FormField, SectionCard, SectionIntro, actionClass, inputClass } from "./section-ui";
import { WorkspaceDialog } from "./workspace-dialog";

const PAGE_SIZE = 25;
type CatalogStatus = "active" | "inactive" | "all";
type StaffMode = ServiceDTO["staffSelectionMode"] | "";

export function ServicesScreen() {
  const { snapshot } = useAccess();
  return <ServicesWorkspace key={`${snapshot?.user.id}:${snapshot?.activeOrganizationId}`} />;
}

function ServicesWorkspace() {
  const { snapshot, preflight } = useAccess();
  const organizationId = snapshot?.activeOrganizationId ?? null;
  const userId = snapshot?.user.id ?? null;
  const role = snapshot?.memberships.find((member) => member.organization.id === organizationId)?.role;
  const canManage = role === "OWNER" || role === "ADMIN";
  const contextRef = useRef<{ organizationId: string; userId: string } | null>(null);
  const preflightRef = useRef(preflight);
  const [page, setPage] = useState<ServicePageDTO | null>(null);
  const [categories, setCategories] = useState<ServiceCategoryDTO[]>([]);
  const [staffOptions, setStaffOptions] = useState<StaffSummaryDTO[]>([]);
  const [links, setLinks] = useState<StaffServiceDTO[]>([]);
  const [linksPage, setLinksPage] = useState<OperationalPageInfo | null>(null);
  const [staffPage, setStaffPage] = useState<OperationalPageInfo | null>(null);
  const [moreLoading, setMoreLoading] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const moreRequest = useRef<AbortController | null>(null);
  const [selected, setSelected] = useState<ServiceDTO | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [categoriesRequested, setCategoriesRequested] = useState(false);
  const [staffRequested, setStaffRequested] = useState(false);
  const [linksLoaded, setLinksLoaded] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [categoryRevision, setCategoryRevision] = useState(0);
  const [detailRevision, setDetailRevision] = useState(0);
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<CatalogStatus>("active");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [modeFilter, setModeFilter] = useState<ServiceDTO["staffSelectionMode"] | "">("");
  const [offset, setOffset] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("40");
  const [pricingType, setPricingType] = useState<ServiceDTO["pricingType"]>("ON_REQUEST");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [selectionMode, setSelectionMode] = useState<StaffMode>("");
  const [sortOrder, setSortOrder] = useState("0");
  const [editing, setEditing] = useState<ServiceDTO | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    contextRef.current = organizationId && userId ? { organizationId, userId } : null;
    preflightRef.current = preflight;
  }, [organizationId, userId, preflight]);

  useEffect(() => {
    if (queryInput.trim() === query) return;
    const timer = window.setTimeout(() => {
      setQuery(queryInput.trim()); setOffset(0); setLoading(true); setError(null);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [queryInput, query]);

  function isCurrent(context: { organizationId: string; userId: string }) {
    return contextRef.current?.organizationId === context.organizationId && contextRef.current.userId === context.userId;
  }

  function refresh() { setLoading(true); setError(null); setRevision((value) => value + 1); }

  useEffect(() => {
    const context = organizationId && userId ? { organizationId, userId } : null;
    const controller = new AbortController();
    let active = true;
    if (!context) return () => { active = false; controller.abort(); };
    void (async () => {
      try {
        await Promise.resolve();
        if (!active || !isCurrent(context)) return;
        const result = await listServices(context.organizationId, {
          limit: PAGE_SIZE, offset, status, ...(query ? { q: query } : {}),
          ...(categoryFilter ? { categoryId: categoryFilter } : {}), ...(modeFilter ? { staffSelectionMode: modeFilter } : {}),
        }, controller.signal);
        if (active && isCurrent(context)) setPage(result);
      } catch (reason) {
        if (active && !controller.signal.aborted && isCurrent(context)) setError(reason instanceof Error ? reason.message : "No se pudieron cargar los servicios.");
      } finally { if (active && isCurrent(context)) setLoading(false); }
    })();
    return () => { active = false; controller.abort(); };
  }, [organizationId, userId, offset, status, query, categoryFilter, modeFilter, revision]);

  useEffect(() => {
    const context = organizationId && userId ? { organizationId, userId } : null;
    const controller = new AbortController();
    let active = true;
    if (!context || !categoriesRequested) return () => { active = false; controller.abort(); };
    void (async () => {
      try {
        await Promise.resolve();
        if (!active || !isCurrent(context)) return;
        const result = await listServiceCategories(context.organizationId, { limit: 100, offset: 0, status: "all" }, controller.signal);
        if (active && isCurrent(context)) setCategories(result.items);
      } catch (reason) {
        if (active && !controller.signal.aborted && isCurrent(context)) setCategoryError(reason instanceof Error ? reason.message : "No se pudieron cargar las categorías.");
      } finally { if (active && isCurrent(context)) setCategoryLoading(false); }
    })();
    return () => { active = false; controller.abort(); };
  }, [organizationId, userId, categoryRevision, categoriesRequested]);

  useEffect(() => {
    const context = organizationId && userId ? { organizationId, userId } : null;
    const controller = new AbortController();
    let active = true;
    if (!context || !selectedId) return () => { active = false; controller.abort(); };
    void (async () => {
      try {
        await Promise.resolve();
        if (!active || !isCurrent(context)) return;
        await Promise.all([
          readService(context.organizationId, selectedId, controller.signal).then((service) => {
            if (active && isCurrent(context)) setSelected(service);
          }),
          listServiceStaff(context.organizationId, selectedId, { limit: 100, offset: 0, status: "all" }, controller.signal).then((linkPage) => {
            if (active && isCurrent(context)) { setLinks(linkPage.items); setLinksPage(linkPage.pageInfo); setLinksLoaded(true); }
          }),
        ]);
        if (!active || !isCurrent(context)) return;
        setDetailError(null);
      } catch (reason) {
        if (active && !controller.signal.aborted && isCurrent(context)) setDetailError(reason instanceof Error ? reason.message : "No se pudo cargar el detalle del servicio.");
      } finally { if (active && isCurrent(context)) setDetailLoading(false); }
    })();
    return () => { active = false; controller.abort(); };
  }, [organizationId, userId, selectedId, detailRevision]);

  useEffect(() => {
    if (!organizationId || !staffRequested) return;
    const controller = new AbortController();
    void listStaff(organizationId, { limit: 100, offset: 0, status: "active" }, controller.signal).then((result) => {
      if (!controller.signal.aborted) { setStaffOptions(result.items); setStaffPage(result.pageInfo); }
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setDetailError(reason instanceof Error ? reason.message : "No se pudieron cargar los profesionales.");
    });
    return () => controller.abort();
  }, [organizationId, staffRequested, detailRevision]);

  useEffect(() => () => { moreRequest.current?.abort(); }, []);

  function refreshDetail() {
    moreRequest.current?.abort(); setMoreLoading(false); setMoreError(null);
    setDetailRevision((value) => value + 1);
  }

  function requestCategories() {
    if (!categoriesRequested) { setCategoryLoading(true); setCategoriesRequested(true); }
  }

  function retryCategories() {
    setCategoryError(null); setCategoryLoading(true); setCategoryRevision((value) => value + 1);
  }

  async function loadMore(kind: "links" | "staff") {
    const offset = (kind === "links" ? linksPage : staffPage)?.nextOffset;
    if (!organizationId || !selectedId || offset == null || moreLoading || busy) return;
    const controller = new AbortController();
    moreRequest.current = controller; setMoreLoading(true); setMoreError(null);
    try {
      if (kind === "links") {
        const next = await listServiceStaff(organizationId, selectedId, { limit: 100, offset, status: "all" }, controller.signal);
        if (!controller.signal.aborted) { setLinks((current) => [...current, ...next.items]); setLinksPage(next.pageInfo); }
      } else {
        const next = await listStaff(organizationId, { limit: 100, offset, status: "active" }, controller.signal);
        if (!controller.signal.aborted) { setStaffOptions((current) => [...current, ...next.items]); setStaffPage(next.pageInfo); }
      }
    } catch (reason) {
      if (!controller.signal.aborted) setMoreError(reason instanceof Error ? reason.message : "No se pudieron cargar más resultados.");
    } finally { if (!controller.signal.aborted) setMoreLoading(false); }
  }

  function startEditing(service: ServiceDTO) {
    setEditing(service); setName(service.name); setDescription(service.description ?? ""); setDuration(String(service.durationMinutes));
    setPricingType(service.pricingType); setPrice(service.price ?? ""); setCategoryId(service.categoryId ?? "");
    setSelectionMode(service.staffSelectionMode); setSortOrder(String(service.sortOrder)); setFormError(null); setNotice(null);
    requestCategories(); setFormOpen(true);
  }

  function resetForm() {
    setFormOpen(false);
    setEditing(null); setName(""); setDescription(""); setDuration("40"); setPricingType("ON_REQUEST");
    setPrice(""); setCategoryId(""); setSelectionMode(""); setSortOrder("0"); setFormError(null);
  }

  async function submitService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const context = organizationId && userId ? { organizationId, userId } : null;
    if (!context || !canManage) return;
    setBusy(true); setFormError(null); setNotice(null);
    try {
      await preflightRef.current();
      if (!isCurrent(context)) return;
      const input = {
        name, description: description.trim() || null,
        durationMinutes: Number(duration), pricingType,
        price: pricingType === "ON_REQUEST" ? null : price,
        categoryId: categoryId || null,
        sortOrder: Number(sortOrder),
        ...(selectionMode ? { staffSelectionMode: selectionMode } : {}),
        modality: "IN_PERSON" as const,
      };
      const result = editing
        ? await saveService(context.organizationId, editing.id, input, editing.version)
        : selectionMode ? await addService(context.organizationId, { ...input, staffSelectionMode: selectionMode }) : null;
      if (!isCurrent(context)) return;
      if (!result) { setFormError("Elegí cómo se asignará el profesional para este servicio."); return; }
      resetForm(); setSelectedId(result.id); setSelected(result); setLinksLoaded(false); setDetailLoading(true); setDetailError(null);
      refreshDetail();
      setQueryInput(""); setQuery(""); setStatus("all"); setOffset(0); setLoading(true); setError(null);
      setNotice(editing ? "Cambios guardados" : "Servicio agregado"); setRevision((value) => value + 1);
    } catch (reason) {
      if (isCurrent(context)) setFormError(reason instanceof Error ? reason.message : "No se pudo guardar el servicio.");
    } finally { if (isCurrent(context)) setBusy(false); }
  }

  async function submitCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const context = organizationId && userId ? { organizationId, userId } : null;
    if (!context || !canManage) return;
    setCategoryBusy(true); setCategoryError(null);
    try {
      await preflightRef.current();
      if (!isCurrent(context)) return;
      await addServiceCategory(context.organizationId, { name: categoryName, sortOrder: 0 });
      if (!isCurrent(context)) return;
      setCategoryName(""); setCategoryRevision((value) => value + 1); setNotice("Categoría agregada");
    } catch (reason) {
      if (isCurrent(context)) setCategoryError(reason instanceof Error ? reason.message : "No se pudo guardar la categoría.");
    } finally { if (isCurrent(context)) setCategoryBusy(false); }
  }

  async function toggleCategory(category: ServiceCategoryDTO) {
    const context = organizationId && userId ? { organizationId, userId } : null;
    if (!context || !canManage) return;
    const name = window.prompt("Nombre de la categoría", category.name);
    if (name === null) return;
    setCategoryBusy(true); setCategoryError(null);
    try {
      await preflightRef.current();
      if (!isCurrent(context)) return;
      await saveServiceCategory(context.organizationId, category.id, { name: name.trim() || category.name, active: category.active }, category.version);
      if (!isCurrent(context)) return;
      setCategoryRevision((value) => value + 1); setNotice("Categoría actualizada");
    } catch (reason) {
      if (isCurrent(context)) setCategoryError(reason instanceof Error ? reason.message : "No se pudo actualizar la categoría.");
    } finally { if (isCurrent(context)) setCategoryBusy(false); }
  }

  async function archiveCategory(category: ServiceCategoryDTO) {
    const context = organizationId && userId ? { organizationId, userId } : null;
    if (!context || !canManage) return;
    setCategoryBusy(true); setCategoryError(null);
    try {
      await preflightRef.current();
      if (!isCurrent(context)) return;
      await saveServiceCategory(context.organizationId, category.id, { active: !category.active }, category.version);
      if (!isCurrent(context)) return;
      setCategoryRevision((value) => value + 1); setNotice(category.active ? "Categoría archivada" : "Categoría reactivada");
    } catch (reason) {
      if (isCurrent(context)) setCategoryError(reason instanceof Error ? reason.message : "No se pudo cambiar el estado.");
    } finally { if (isCurrent(context)) setCategoryBusy(false); }
  }

  async function toggleServiceActive() {
    const context = organizationId && userId ? { organizationId, userId } : null;
    if (!context || !canManage || !selected) return;
    setBusy(true); setDetailError(null);
    try {
      await preflightRef.current();
      if (!isCurrent(context)) return;
      const updated = await saveService(context.organizationId, selected.id, { active: !selected.active }, selected.version);
      if (!isCurrent(context)) return;
      setSelected(updated); setNotice(updated.active ? "Servicio reactivado" : "Servicio archivado");
      setLoading(true); setRevision((value) => value + 1); refreshDetail();
    } catch (reason) {
      if (isCurrent(context)) setDetailError(reason instanceof Error ? reason.message : "No se pudo cambiar el estado del servicio.");
    } finally { if (isCurrent(context)) setBusy(false); }
  }

  async function togglePublication() {
    const context = organizationId && userId ? { organizationId, userId } : null;
    if (!context || !canManage || !selected) return;
    setBusy(true); setDetailError(null); setNotice(null);
    try {
      await preflightRef.current();
      if (!isCurrent(context)) return;
      const updated = await saveService(context.organizationId, selected.id, { publicBookable: !selected.publicBookable }, selected.version);
      if (!isCurrent(context)) return;
      setSelected(updated); setNotice(updated.publicBookable ? "Servicio publicado para reservas" : "Servicio despublicado");
      setLoading(true); setRevision(value => value + 1); refreshDetail();
    } catch (reason) {
      if (isCurrent(context)) setDetailError(reason instanceof Error ? reason.message : "No se pudo cambiar la publicación.");
    } finally { if (isCurrent(context)) setBusy(false); }
  }

  async function changeAssociation(staffMemberId: string, add: boolean) {
    const context = organizationId && userId ? { organizationId, userId } : null;
    if (!context || !canManage || !selected) return;
    setBusy(true); setDetailError(null);
    try {
      await preflightRef.current();
      if (!isCurrent(context)) return;
      const result = add
        ? await assignStaffToService(context.organizationId, selected.id, staffMemberId, selected.version)
        : await unassignStaffFromService(context.organizationId, selected.id, staffMemberId, selected.version);
      if (!isCurrent(context)) return;
      setSelected((current) => current ? { ...current, version: result.serviceVersion } : current);
      setSelectedStaffId(""); refreshDetail();
      setNotice(add ? "Profesional habilitado para el servicio" : "Habilitación quitada");
    } catch (reason) {
      if (isCurrent(context)) setDetailError(reason instanceof Error ? reason.message : "No se pudo actualizar la habilitación.");
    } finally { if (isCurrent(context)) setBusy(false); }
  }

  const items = page?.items ?? [];
  const activeLinks = links.filter((link) => link.staff.active);
  const linkedStaffIds = new Set(links.map((link) => link.staffMemberId));
  const eligibleOptions = staffOptions.filter((staff) => !linkedStaffIds.has(staff.id));

  function closePanel() {
    if (busy || categoryBusy) return;
    moreRequest.current?.abort(); setMoreLoading(false); setMoreError(null); setLinksPage(null); setStaffPage(null);
    resetForm(); setSelectedId(null); setSelected(null); setLinks([]); setLinksLoaded(false);
    setStaffRequested(false); setStaffOptions([]); setCategoriesOpen(false); setDetailError(null); setSelectedStaffId("");
  }

  function openService(service: ServiceDTO) {
    setSelected(service); setSelectedId(service.id); setLinks([]); setLinksLoaded(false);
    setDetailLoading(true); setDetailError(null); setStaffRequested(false);
    if (service.categoryId) requestCategories();
  }

  function newService() {
    resetForm(); setSelectedId(null); setSelected(null); requestCategories(); setFormOpen(true);
  }

  return <div className="space-y-7 pb-12">
    <SectionIntro label="Servicios / Catálogo" title="Servicios" description="Administrá los servicios, sus precios y duraciones." icon={<SquaresFour size={15} weight="duotone" />} tone="mint" />
    {notice ? <p role="status" className="rounded-xl bg-[#EFFBF4] px-4 py-3 text-sm font-semibold text-[#35645D]">{notice}</p> : null}
    <SectionCard title="Catálogo de servicios">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-48 flex-1">
          <label htmlFor="service-search" className="sr-only">Buscar servicios</label>
          <MagnifyingGlass size={17} className="absolute left-3.5 top-3.5 text-[#9AA7A5]" />
          <input id="service-search" value={queryInput} onChange={(event) => setQueryInput(event.target.value)} placeholder="Buscar servicios" className={inputClass + " pl-10"} />
        </div>
        {canManage ? <button type="button" onClick={newService} className={actionClass}><Plus size={17} /> Nuevo servicio</button> : null}
      </div>
      <details onToggle={(event) => { setFiltersOpen(event.currentTarget.open); if (event.currentTarget.open) requestCategories(); }} className="mb-4 rounded-xl border border-[#E4E9E7] p-3">
        <summary className="cursor-pointer text-sm font-bold">Filtros y categorías</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <FormField label="Estado" htmlFor="service-status"><select id="service-status" value={status} onChange={(event) => { setStatus(event.target.value as CatalogStatus); setOffset(0); setLoading(true); setError(null); }} className={inputClass}><option value="active">Activos</option><option value="inactive">Archivados</option><option value="all">Todos</option></select></FormField>
          <FormField label="Categoría" htmlFor="service-category-filter"><select id="service-category-filter" value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setOffset(0); setLoading(true); setError(null); }} className={inputClass}><option value="">Todas las categorías</option>{categories.filter((category) => category.active).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></FormField>
          <FormField label="Asignación" htmlFor="service-mode-filter"><select id="service-mode-filter" value={modeFilter} onChange={(event) => { setModeFilter(event.target.value as typeof modeFilter); setOffset(0); setLoading(true); setError(null); }} className={inputClass}><option value="">Todos los modos</option><option value="CUSTOMER_CHOICE">A elección del cliente</option><option value="AUTO_ASSIGN">Asignación automática</option><option value="NO_ASSIGNMENT">Sin profesional</option></select></FormField>
        </div>
        {canManage ? <button type="button" onClick={() => setCategoriesOpen(true)} className="mt-3 text-sm font-bold text-[#35645D] underline">Gestionar categorías</button> : null}
        {categoryError && filtersOpen ? <div role="alert" className="mt-2 text-sm text-[#A04439]"><p>{categoryError}</p><button type="button" onClick={retryCategories} className="font-bold underline">Reintentar categorías</button></div> : null}
      </details>
      {categoryFilter || modeFilter || status !== "active" ? <button type="button" onClick={() => { setCategoryFilter(""); setModeFilter(""); setStatus("active"); setOffset(0); setLoading(true); setError(null); }} className="mb-3 text-sm font-semibold text-[#35645D] underline">Limpiar filtros</button> : null}
      {loading && page ? <p role="status" className="text-sm text-[#667078]">Actualizando catálogo…</p> : null}
      <CollectionState loading={loading && !page} error={error} empty={!loading && !error && items.length === 0} onRetry={refresh} />
      {!loading && !error && items.length ? <ul className="divide-y divide-[#EEF1EF]">{items.map((item) => <li key={item.id} className="py-3">
        <button type="button" onClick={() => openService(item)} className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-2 text-left hover:bg-[#FAFCFB]">
          <span><strong className="block text-sm">{item.name}</strong><span className="mt-1 block text-xs text-[#667078]">{item.durationMinutes} min · {item.pricingType === "ON_REQUEST" ? "Consultar" : item.price === "0.00" ? "Gratis" : (item.pricingType === "FROM" ? "Desde " : "") + (item.price ?? "") + " " + item.currency}</span></span>
          {!item.active ? <span className="text-xs text-[#667078]">Archivado</span> : null}
        </button>
      </li>)}</ul> : null}
      {page ? <nav aria-label="Páginas de servicios" className="mt-4 flex items-center justify-between">
        <button type="button" disabled={offset === 0 || loading} onClick={() => { setOffset(Math.max(0, offset - PAGE_SIZE)); setLoading(true); setError(null); }} className="px-3 py-2 text-sm font-semibold text-[#526B9B] disabled:opacity-40">Anterior</button>
        <span className="text-xs text-[#667078]">{Math.floor(offset / PAGE_SIZE) + 1}</span>
        <button type="button" disabled={!page.pageInfo.hasMore || loading} onClick={() => { setOffset(page.pageInfo.nextOffset ?? offset); setLoading(true); setError(null); }} className="px-3 py-2 text-sm font-semibold text-[#526B9B] disabled:opacity-40">Siguiente</button>
      </nav> : null}
      {page?.pageInfo.windowLimitReached ? <p className="mt-2 text-xs text-[#667078]">Acotá la búsqueda para ver más resultados.</p> : null}
    </SectionCard>
    {categoriesOpen ? <WorkspaceDialog title="Categorías" onClose={closePanel}>
      {categoryLoading ? <p role="status">Cargando categorías…</p> : categoryError ? <div role="alert" className="text-sm text-[#A04439]"><p>{categoryError}</p><button type="button" onClick={retryCategories} className="font-bold underline">Reintentar categorías</button></div> : <ul className="mb-4 space-y-2">{categories.map((category) => <li key={category.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAFCFB] p-3">
        <span className="text-sm font-semibold">{category.name}{!category.active ? " · Archivada" : ""}</span>
        <span className="flex gap-3"><button type="button" disabled={categoryBusy} onClick={() => void toggleCategory(category)} className="text-xs font-bold text-[#526B9B]">Renombrar</button><button type="button" disabled={categoryBusy} onClick={() => void archiveCategory(category)} className="text-xs font-bold text-[#526B9B]">{category.active ? "Archivar" : "Reactivar"}</button></span>
      </li>)}</ul>}
      <form onSubmit={submitCategory} className="flex gap-2"><label className="sr-only" htmlFor="category-name">Nombre de categoría</label><input id="category-name" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="Nueva categoría" required className={inputClass} /><button type="submit" disabled={categoryBusy} aria-label="Agregar categoría" className={actionClass}><Plus size={16} /></button></form>
    </WorkspaceDialog> : formOpen ? <WorkspaceDialog title={editing ? "Editar servicio" : "Nuevo servicio"} onClose={closePanel}>
      <form onSubmit={submitService} className="space-y-4">
        <FormField label="Nombre" htmlFor="service-name"><input id="service-name" value={name} onChange={(event) => setName(event.target.value)} required className={inputClass} /></FormField>
        <FormField label="Duración en minutos" htmlFor="service-duration"><input id="service-duration" type="number" min="5" max="720" step="1" value={duration} onChange={(event) => setDuration(event.target.value)} required className={inputClass} /></FormField>
        <FormField label="Descripción" htmlFor="service-description"><textarea id="service-description" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} placeholder="Opcional" className={inputClass + " h-auto py-3"} /></FormField>
        <FormField label="Precio" htmlFor="service-pricing-type"><select id="service-pricing-type" value={pricingType} onChange={(event) => setPricingType(event.target.value as ServiceDTO["pricingType"])} className={inputClass}><option value="ON_REQUEST">Consultar</option><option value="FIXED">Precio fijo</option><option value="FROM">Desde</option></select></FormField>
        {pricingType !== "ON_REQUEST" ? <FormField label="Importe decimal" htmlFor="service-price"><input id="service-price" type="text" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} required className={inputClass} /></FormField> : null}
        <FormField label="Categoría" htmlFor="service-category"><select id="service-category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className={inputClass}><option value="">Sin categoría</option>{categories.map((category) => <option key={category.id} value={category.id} disabled={!category.active && category.id !== editing?.categoryId}>{category.name}{!category.active ? " (archivada)" : ""}</option>)}</select></FormField>
        {categoryError ? <div role="alert" className="text-sm text-[#A04439]"><p>{categoryError}</p><button type="button" onClick={retryCategories} className="font-bold underline">Reintentar categorías</button></div> : null}
        <FormField label="Orden" htmlFor="service-sort-order"><input id="service-sort-order" type="number" min="0" max="1000000" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} className={inputClass} /></FormField>
        <FormField label="Asignación profesional" htmlFor="service-selection-mode"><select id="service-selection-mode" value={selectionMode} onChange={(event) => setSelectionMode(event.target.value as StaffMode)} required className={inputClass}><option value="">Elegí una opción</option><option value="CUSTOMER_CHOICE">A elección del cliente</option><option value="AUTO_ASSIGN">Asignación automática</option><option value="NO_ASSIGNMENT">No requiere profesional</option></select></FormField>
        {formError ? <p role="alert" className="text-sm text-[#A04439]">{formError}</p> : null}
        <button type="submit" disabled={busy} className={actionClass + " w-full"}>{busy ? "Guardando…" : editing ? "Guardar cambios" : "Agregar servicio"}</button>
      </form>
    </WorkspaceDialog> : selectedId && selected ? <WorkspaceDialog title="Detalle del servicio" onClose={closePanel}>
      <h3 className="mb-3 text-lg font-bold">{selected.name}</h3>
      <dl className="space-y-2 text-sm">
        <div><dt className="font-bold">Duración</dt><dd>{selected.durationMinutes} min</dd></div>
        <div><dt className="font-bold">Precio</dt><dd>{selected.pricingType === "ON_REQUEST" ? "Consultar" : selected.price === "0.00" ? "Gratis" : (selected.pricingType === "FROM" ? "Desde " : "") + (selected.price ?? "") + " " + selected.currency}</dd></div>
        <div><dt className="font-bold">Categoría</dt><dd>{categories.find((category) => category.id === selected.categoryId)?.name ?? (selected.categoryId ? "Categoría registrada" : "Sin categoría")}</dd></div>
        <div><dt className="font-bold">Profesional</dt><dd>{selected.staffSelectionMode === "CUSTOMER_CHOICE" ? "A elección del cliente" : selected.staffSelectionMode === "AUTO_ASSIGN" ? "Asignación automática" : "No requiere profesional"}</dd></div>
      </dl>
      <div className="mt-4"><h4 className="font-bold">Profesionales habilitados</h4>
        {!linksLoaded ? detailError ? null : <p role="status" className="text-sm text-[#667078]">Cargando habilitaciones…</p> : links.length ? <ul className="mt-2 space-y-2">{links.map((link) => <li key={link.staffMemberId} className="flex justify-between gap-2 text-sm"><span>{link.staff.name}{!link.staff.active ? " · Inactivo" : ""}</span>{canManage ? <button type="button" disabled={busy} onClick={() => void changeAssociation(link.staffMemberId, false)} className="font-bold text-[#526B9B]">Quitar</button> : null}</li>)}</ul> : <p className="mt-2 text-sm text-[#667078]">Todavía no hay habilitaciones.</p>}
        {linksLoaded && !linksPage?.hasMore && selected.staffSelectionMode !== "NO_ASSIGNMENT" && !activeLinks.length ? <p className="mt-2 text-sm text-[#805B35]">Habilitá un profesional activo antes de ofrecer el servicio en Agenda.</p> : null}
        {linksPage?.hasMore && linksPage.nextOffset != null ? <button type="button" disabled={moreLoading} onClick={() => void loadMore("links")} className="mt-2 text-sm font-bold text-[#35645D] underline">Ver más habilitaciones</button> : null}
        {linksPage?.windowLimitReached ? <p className="mt-2 text-sm text-[#667078]">Se alcanzó el límite de resultados.</p> : null}
      </div>
      {canManage ? <div className="mt-4 space-y-3">
        {staffRequested ? <div className="flex gap-2"><label className="sr-only" htmlFor="service-staff-select">Profesional para habilitar</label><select id="service-staff-select" value={selectedStaffId} onChange={(event) => setSelectedStaffId(event.target.value)} className={inputClass}><option value="">Elegir profesional</option>{eligibleOptions.map((staff) => <option key={staff.id} value={staff.id}>{staff.name}</option>)}</select><button type="button" disabled={!selectedStaffId || busy} onClick={() => void changeAssociation(selectedStaffId, true)} className={actionClass} aria-label="Habilitar profesional"><Plus size={16} /></button></div> : <button type="button" onClick={() => setStaffRequested(true)} className="text-sm font-bold text-[#35645D] underline">Gestionar habilitaciones</button>}
        {staffRequested && staffPage?.hasMore && staffPage.nextOffset != null ? <button type="button" disabled={moreLoading} onClick={() => void loadMore("staff")} className="text-sm font-bold text-[#35645D] underline">Cargar más profesionales</button> : null}
        {staffRequested && staffPage?.windowLimitReached ? <p className="text-sm text-[#667078]">Se alcanzó el límite de profesionales.</p> : null}
        <p className="text-sm font-semibold">Reservas públicas · {selected.publicBookable ? "Publicado" : "Privado"}</p>
        <p className="text-xs text-[#536068]">Configurá los <Link href="/app/agenda" className="underline">horarios en Agenda</Link> para publicar.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || (!selected.active && !selected.publicBookable)} onClick={() => void togglePublication()} className={actionClass}>{selected.publicBookable ? "Despublicar servicio" : "Publicar servicio"}</button>
          <button type="button" onClick={() => startEditing(selected)} className={actionClass}>Editar</button>
          <button type="button" disabled={busy} onClick={() => void toggleServiceActive()} className="min-h-11 rounded-xl border border-[#DDE5E2] px-4 text-sm font-bold">{selected.active ? "Archivar" : "Reactivar"}</button>
        </div>
      </div> : null}
      {moreError ? <p role="alert" className="mt-2 text-sm text-[#A04439]">{moreError}</p> : null}
      {detailLoading ? <p role="status" className="mt-2 text-xs text-[#667078]">Actualizando detalle…</p> : null}
      {detailError ? <div role="alert" className="mt-3 text-sm text-[#A04439]"><p>{detailError}</p><button type="button" onClick={refreshDetail} className="font-bold underline">Reintentar</button></div> : null}
    </WorkspaceDialog> : null}
  </div>;
}
