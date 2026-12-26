"use client";

import { Archive } from "@phosphor-icons/react/dist/csr/Archive";
import { ArrowCounterClockwise } from "@phosphor-icons/react/dist/csr/ArrowCounterClockwise";
import { ArrowsClockwise } from "@phosphor-icons/react/dist/csr/ArrowsClockwise";
import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { Copy } from "@phosphor-icons/react/dist/csr/Copy";
import { EnvelopeSimple } from "@phosphor-icons/react/dist/csr/EnvelopeSimple";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { Note } from "@phosphor-icons/react/dist/csr/Note";
import { PencilSimple } from "@phosphor-icons/react/dist/csr/PencilSimple";
import { Phone } from "@phosphor-icons/react/dist/csr/Phone";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { User } from "@phosphor-icons/react/dist/csr/User";
import { Users } from "@phosphor-icons/react/dist/csr/Users";
import { Warning } from "@phosphor-icons/react/dist/csr/Warning";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { useAccess } from "@/features/access/access-provider";
import { addCustomer, findCustomerCandidates, listCustomers, readCustomer, saveCustomer } from "@/features/customers/customer-adapter";
import type { BusinessType, CreateCustomerInput, CustomerDTO, CustomerPageDTO, CustomerSummaryDTO } from "@/lib/api/contracts";

const PAGE_SIZE = 25;
const filters = { active: "Activos", inactive: "Archivados", all: "Todos" } as const;
type Status = keyof typeof filters;
type Panel = { kind: "create" } | { kind: "detail"; id: string };
const primary = "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#365E59] px-4 py-2 text-sm! font-medium text-white shadow-xs transition hover:bg-[#2B4D49] disabled:opacity-50";
const secondary = "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#DCE5E2] bg-white px-3 py-2 text-sm! font-medium hover:bg-[#F3F7F5] disabled:opacity-40";
const input = "h-11 w-full rounded-xl border border-[#DCE5E2] bg-white pr-3.5 pl-10 text-sm! placeholder:text-[#86939D] focus:border-[#438C78] focus:outline-none focus:ring-2 focus:ring-[#438C78]/15";
const heading = "mb-2.5 text-xs font-semibold tracking-wider text-[#64717C] uppercase";
const warning = "rounded-xl border border-[#EDD39C] bg-[#FEF9EE] p-3.5 text-sm text-[#5C4108]";
const failure = "rounded-xl bg-[#FDF2F2] p-3 text-sm text-[#B42318] [overflow-wrap:anywhere]";

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
}

function StatusBadge({ active }: { active: boolean }) {
  return <span className={"inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset " +
    (active ? "bg-[#EBF5F2] text-[#365E59] ring-[#365E59]/15" : "bg-[#F1F4F3] text-[#5A6772] ring-[#182026]/10")}>
    <span className={"size-1.5 rounded-full " + (active ? "bg-[#438C78]" : "bg-[#8A96A0]")} />
    {active ? "Activo" : "Archivado"}
  </span>;
}

function DirectoryRow({ client, open }: { client: CustomerSummaryDTO; open(): void }) {
  return <li>
    <button type="button" onClick={open} aria-haspopup="dialog" aria-label={`Ver ficha de ${client.name}, ${client.active ? "activo" : "archivado"}`}
      className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-4 py-3.5 text-left transition hover:bg-[#F5FAF8] focus-visible:bg-[#EEF6F3] focus-visible:-outline-offset-2 @3xl:grid-cols-[30%_24%_30%_12%_4%] @3xl:items-center @3xl:gap-0 @3xl:px-0">
      <span className="min-w-0 @3xl:flex @3xl:items-center @3xl:gap-3 @3xl:pr-3 @3xl:pl-5">
        <span aria-hidden="true" className="hidden size-8 shrink-0 items-center justify-center rounded-full bg-[#EBF5F2] text-xs font-semibold text-[#365E59] @3xl:flex">{initials(client.name)}</span>
        <span className="flex min-w-0 items-center justify-between gap-2">
          <span className="truncate text-[15px] font-medium @3xl:text-sm">{client.name}</span>
          <span className="@3xl:hidden"><StatusBadge active={client.active} /></span>
        </span>
        <span className="mt-1.5 block space-y-1 text-xs text-[#5A6772] @3xl:hidden">
          <span className="flex items-center gap-1.5"><Phone size={14} className="shrink-0" /><span className="truncate">{client.phone || "Sin teléfono"}</span></span>
          <span className="flex items-center gap-1.5"><EnvelopeSimple size={14} className="shrink-0" /><span className="truncate">{client.email || "Sin correo"}</span></span>
        </span>
      </span>
      <span className="hidden truncate px-3 text-sm text-[#43505B] tabular-nums @3xl:block">{client.phone || "—"}</span>
      <span className="hidden truncate px-3 text-sm text-[#43505B] @3xl:block">{client.email || "—"}</span>
      <span className="hidden px-3 @3xl:block"><StatusBadge active={client.active} /></span>
      <CaretRight size={16} className="mt-1 text-[#8A97A1] group-hover:text-[#365E59] @3xl:mt-0 @3xl:justify-self-center" />
    </button>
  </li>;
}

export function ClientsScreen() {
  const { snapshot, preflight } = useAccess();
  const member = snapshot?.memberships.find(item => item.organization.id === snapshot.activeOrganizationId);
  if (!snapshot || !member) return null;
  return <Directory key={`${snapshot.user.id}:${member.organization.id}:${member.role}`}
    organizationId={member.organization.id} businessType={member.organization.businessType}
    canManage={member.role === "OWNER" || member.role === "ADMIN"} preflight={preflight} />;
}

type DirectoryProps = {
  organizationId: string;
  businessType: BusinessType;
  canManage: boolean;
  preflight(): Promise<void>;
};

function Directory({ organizationId, businessType, canManage, preflight }: DirectoryProps) {
  const [page, setPage] = useState<CustomerPageDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("active");
  const [offset, setOffset] = useState(0);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [notice, setNotice] = useState("");
  const newButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const guest = businessType === "HOSPITALITY";
  const subject = guest ? "huéspedes" : businessType === "COMMERCE" ? "compradores" : "clientes";

  function refresh(nextOffset = 0) {
    setOffset(nextOffset);
    setPage(null);
    setError(null);
    setRevision(value => value + 1);
  }

  useEffect(() => {
    if (search.trim() === query) return;
    const timer = window.setTimeout(() => {
      setQuery(search.trim());
      refresh();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search, query]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    listCustomers(organizationId, { limit: PAGE_SIZE, offset, status, ...(query ? { q: query } : {}) }, signal)
      .then(result => { if (!signal.aborted) setPage(result); })
      .catch(reason => {
        if (!signal.aborted) setError(reason instanceof Error ? reason.message : "No se pudieron cargar los clientes.");
      });
    return () => controller.abort();
  }, [organizationId, offset, status, query, revision]);

  useEffect(() => {
    if (!notice) return;
    newButton.current?.focus();
    const timer = window.setTimeout(() => setNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function open(next: Panel) {
    setNotice("");
    setPanel(next);
  }

  function clearSearch() {
    setSearch("");
    setQuery("");
    refresh();
    searchInput.current?.focus();
  }

  function saved(message: string) {
    setPanel(null);
    setNotice(message);
    setSearch("");
    setQuery("");
    setStatus("all");
    refresh();
  }

  const empty = !query && status !== "inactive" && !offset;
  const add = () => open({ kind: "create" });
  return <section aria-label="Directorio de clientes" className="@container min-w-0 pb-12 text-[#182026]">
    <header className="mb-5 flex flex-col gap-3 @xl:flex-row @xl:items-end @xl:justify-between">
      <div>
        <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#EBF5F2] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#365E59]">
          <Users size={12} weight="bold" /> GESTIÓN / CLIENTES
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Clientes</h1>
        <p className="mt-0.5 text-sm text-[#5A6772]">Consultá y actualizá los contactos de tus {subject}.</p>
      </div>
      <button type="button" ref={newButton} aria-haspopup="dialog" onClick={add} className={primary}>
        <Plus size={16} weight="bold" /> Nuevo cliente
      </button>
    </header>
    <div className="overflow-hidden rounded-2xl border border-[#E2EAE7] bg-white shadow-[0_1px_3px_rgba(24,32,38,0.04)]">
      <div className="flex flex-col gap-3 border-b border-[#EDF2F0] p-4 @2xl:flex-row @2xl:items-center @2xl:px-5">
        <div className="relative min-w-0 flex-1">
          <MagnifyingGlass size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#788590]" />
          <input ref={searchInput} type="search" aria-label="Buscar clientes" maxLength={100} value={search}
            onChange={event => setSearch(event.target.value)} placeholder="Buscar por nombre o contacto"
            className={input + " bg-[#FAFDFC] pr-10 [&::-webkit-search-cancel-button]:hidden"} />
          {search && <button type="button" aria-label="Borrar texto de búsqueda" onClick={clearSearch}
            className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-[#6C7983] hover:bg-[#EDF2F0]">
            <X size={16} />
          </button>}
        </div>
        <div role="group" aria-label="Filtrar por estado" className="grid grid-cols-3 rounded-xl border border-[#E2EAE7] bg-[#F4F8F6] p-1">
          {(Object.keys(filters) as Status[]).map(value => <button key={value} type="button" aria-pressed={value === status}
            onClick={() => { if (value !== status) { setStatus(value); refresh(); } }}
            className="min-h-[34px] rounded-lg px-1 py-1.5 text-xs! font-medium text-[#5A6772] hover:text-[#182026] aria-pressed:bg-white aria-pressed:text-[#365E59] aria-pressed:shadow-xs @sm:px-3">
            {filters[value]}
          </button>)}
        </div>
      </div>
      {error ? <div role="alert" className="flex flex-col items-center px-6 py-14 text-center">
        <Warning size={48} className="mb-3 rounded-2xl bg-[#FDF2F2] p-3 text-[#B42318]" />
        <h2 className="font-semibold">No pudimos cargar los clientes</h2>
        <p className="mt-1 text-sm text-[#5A6772] [overflow-wrap:anywhere]">{error}</p>
        <button type="button" onClick={() => refresh(offset)} className={secondary + " mt-5"}><ArrowsClockwise size={16} /> Reintentar</button>
      </div> : !page ? <div role="status" className="space-y-3 p-4">
        <span className="sr-only">Cargando clientes…</span>
        {[1, 2, 3, 4].map(row => <div key={row} className="flex items-center gap-3 rounded-xl border border-[#EEF3F1] p-3 motion-safe:animate-pulse">
          <span className="size-9 shrink-0 rounded-full bg-[#E8EFED]" />
          <span className="h-4 w-36 rounded bg-[#E8EFED]" />
          <span className="ml-auto h-5 w-16 rounded-full bg-[#E8EFED]" />
        </div>)}
      </div> : page.items.length === 0 ? <div className="flex flex-col items-center px-6 py-14 text-center">
        {empty ? <Users size={48} className="mb-3 rounded-2xl bg-[#EBF5F2] p-3 text-[#365E59]" /> :
          <MagnifyingGlass size={48} className="mb-3 rounded-2xl bg-[#F2F6F5] p-3 text-[#5A6772]" />}
        <h2 className="font-semibold">{empty ? `Todavía no tenés ${guest ? "huéspedes" : "clientes"} registrados` :
          query ? "No encontramos coincidencias" : status === "inactive" ? "No hay clientes archivados" : "No hay clientes en esta página"}</h2>
        <p className="mt-1 max-w-sm text-sm text-[#5A6772]">{empty ? "Cuando agregues tu primer contacto, vas a poder buscarlo y actualizar sus datos desde acá." :
          "Probá con otro nombre, teléfono o correo, o cambiá el filtro de estado."}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {empty && <button type="button" onClick={add} className={primary}><Plus size={16} /> Agregar primer cliente</button>}
          {query && <button type="button" onClick={clearSearch} className={secondary}>Limpiar búsqueda</button>}
          {status === "inactive" && <button type="button" onClick={() => { setStatus("all"); refresh(); }} className={secondary}>Ver todos</button>}
        </div>
      </div> : <>
        <div aria-hidden="true" className="hidden grid-cols-[30%_24%_30%_12%_4%] border-b border-[#EDF2F0] bg-[#FAFDFC] py-3 text-[11px] font-semibold tracking-wider text-[#64717C] uppercase @3xl:grid">
          <span className="pl-5">Nombre</span><span className="px-3">Teléfono</span><span className="px-3">Correo</span><span className="px-3">Estado</span>
        </div>
        <ul className="divide-y divide-[#F0F4F2]">
          {page.items.map(client => <DirectoryRow key={client.id} client={client} open={() => open({ kind: "detail", id: client.id })} />)}
        </ul>
      </>}
      {page && (page.items.length > 0 || offset > 0) && <nav aria-label="Páginas de clientes" className="flex items-center justify-between gap-1 border-t border-[#EDF2F0] bg-[#FAFDFC] px-2 py-3 @sm:px-5">
        <button type="button" aria-label="Anterior" disabled={!offset} onClick={() => refresh(Math.max(0, offset - PAGE_SIZE))} className={secondary}>
          <CaretLeft size={14} /><span className="hidden @sm:inline">Anterior</span>
        </button>
        <p className="text-center text-xs text-[#5A6772]"><strong className="font-semibold text-[#182026]">Página {Math.floor(offset / PAGE_SIZE) + 1}</strong>
          <span className="block @sm:inline"><span className="hidden @sm:inline"> · </span>{page.items.length} en esta página</span>
        </p>
        <button type="button" aria-label="Siguiente" disabled={!page.pageInfo.hasMore || page.pageInfo.nextOffset === null}
          onClick={() => { if (page.pageInfo.nextOffset !== null) refresh(page.pageInfo.nextOffset); }} className={secondary}>
          <span className="hidden @sm:inline">Siguiente</span><CaretRight size={14} />
        </button>
      </nav>}
      {page?.pageInfo.windowLimitReached && <p className="p-3 text-center text-xs text-[#5A6772]">Acotá la búsqueda para ver más resultados.</p>}
    </div>
    {notice && <p role="status" className="fixed inset-x-4 bottom-20 z-30 mx-auto flex w-fit items-center gap-2 rounded-xl bg-[#182026] px-4 py-2.5 text-xs font-medium text-white shadow-lg md:bottom-6">
      <Check weight="bold" className="text-[#65BFA5]" /> {notice}
    </p>}
    {panel && <CustomerPanel {...{ organizationId, businessType, canManage, preflight, panel, saved }}
      close={() => setPanel(null)} fallbackFocus={newButton} />}
  </section>;
}

type PanelProps = DirectoryProps & {
  panel: Panel;
  saved(message: string): void;
  close(): void;
  fallbackFocus: React.RefObject<HTMLButtonElement | null>;
};

function CustomerPanel({ organizationId, businessType, canManage, preflight, panel, saved, close, fallbackFocus }: PanelProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const mounted = useRef(false);
  const [editing, setEditing] = useState<CustomerDTO | null>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [customer, setCustomer] = useState<CustomerDTO | null>(null);
  const [readError, setReadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hasForm = panel.kind === "create" || editing !== null;
  const showForm = hasForm && !reviewId;
  const detailId = reviewId ?? (panel.kind === "detail" ? panel.id : null);

  useLayoutEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement;
    const fallback = fallbackFocus.current;
    mounted.current = true;
    element.showModal();
    return () => {
      mounted.current = false;
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
      else fallback?.focus();
    };
  }, [fallbackFocus]);

  useLayoutEffect(() => {
    const focus = showForm ? "#client-name" : "#client-edit";
    const element = dialog.current;
    (element?.querySelector<HTMLElement>(focus) ?? element?.querySelector<HTMLElement>("#client-close"))?.focus();
  }, [showForm]);

  useEffect(() => {
    if (!detailId) return;
    const controller = new AbortController();
    const { signal } = controller;
    readCustomer(organizationId, detailId, signal)
      .then(result => { if (!signal.aborted) setCustomer(result); })
      .catch(reason => {
        if (!signal.aborted) setReadError(reason instanceof Error ? reason.message : "No se pudo cargar la ficha.");
      });
    return () => controller.abort();
  }, [organizationId, detailId, retry]);

  function back() {
    if (busy) return;
    setError("");
    if (reviewId) {
      setReviewId(null);
      setReadError("");
      setCustomer(editing);
    } else if (editing) {
      setEditing(null);
    } else close();
  }

  async function mutate(input: CreateCustomerInput | { active: boolean }) {
    if (busy) return;
    const changingStatus = "active" in input;
    const target = changingStatus ? customer : editing;
    if (changingStatus && (!canManage || !target)) return;
    setBusy(true);
    setError("");
    try {
      await preflight();
      if (!mounted.current) return;
      if (target) await saveCustomer(organizationId, target.id, input, target.version);
      else if ("name" in input) await addCustomer(organizationId, input);
      if (!mounted.current) return;
      saved(changingStatus ? (input.active ? "Cliente reactivado" : "Cliente archivado") :
        editing ? "Cambios guardados" : "Cliente agregado");
    } catch (reason) {
      if (mounted.current) setError(reason instanceof Error ? reason.message : "No se pudo guardar el cliente.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  return <dialog ref={dialog} aria-labelledby="client-title" onCancel={event => { event.preventDefault(); back(); }}
    onClick={event => { if (event.target === event.currentTarget) back(); }}
    className={"fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-none bg-white p-0 text-[#182026] shadow-2xl backdrop:bg-[#182026]/35 backdrop:backdrop-blur-[1px] " +
      (showForm ? "sm:max-w-[440px]" : "sm:max-w-[420px]")}>
    <div className="flex h-full flex-col">
      <header className="flex max-h-[30dvh] shrink-0 items-start justify-between gap-3 overflow-y-auto border-b border-[#EDF2F0] px-5 py-4">
        {!showForm && customer && <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#EBF5F2] text-sm font-semibold text-[#365E59]">{initials(customer.name)}</span>}
        <div className="min-w-0 flex-1">
          <h2 id="client-title" className="text-lg font-semibold [overflow-wrap:anywhere]">
            {showForm ? editing ? "Editar cliente" : "Nuevo cliente" : customer?.name ?? "Ficha de cliente"}
          </h2>
          {showForm ? <p className="mt-0.5 text-xs text-[#5A6772]">El teléfono y el correo son opcionales.</p> :
            customer && <div className="mt-1"><StatusBadge active={customer.active} /></div>}
        </div>
        <button type="button" id="client-close" aria-label={showForm ? "Cerrar formulario" : reviewId ? "Volver al formulario" : "Volver al directorio"}
          disabled={busy} onClick={back} className="grid size-9 shrink-0 place-items-center rounded-xl text-[#5A6772] hover:bg-[#F2F6F5]">
          <X size={18} weight="bold" />
        </button>
      </header>
      {hasForm && <CustomerForm {...{ organizationId, businessType, canManage, editing, busy, error }}
        hidden={!showForm} cancel={back} submit={mutate} review={id => {
          setCustomer(null);
          setReadError("");
          setReviewId(id);
        }} />}
      {!showForm && (readError ? <div role="alert" className="m-5">
        <p className={failure}>{readError}</p>
        <button type="button" className={secondary + " mt-3"} onClick={() => { setReadError(""); setRetry(value => value + 1); }}>Reintentar</button>
      </div> : !customer ? <p role="status" className="p-5 text-sm text-[#5A6772]">Cargando ficha…</p> :
        <CustomerDetail {...{ customer, canManage, busy, error }} reviewing={!!reviewId}
          edit={() => { setError(""); setEditing(customer); }}
          toggle={() => mutate({ active: !customer.active })} />)}
    </div>
  </dialog>;
}

function Contact({ label, value, icon }: { label: string; value: string | null; icon: ReactNode }) {
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(""), 2000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  async function copy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setFeedback("Copiado");
    } catch {
      setFeedback("No se pudo copiar");
    }
  }

  return <div className="flex items-center gap-2.5 px-3.5 py-3">
    {icon}
    <div className="min-w-0 flex-1">
      <p className="text-[11px] font-medium text-[#6C7983]">{label}</p>
      <p className="text-sm font-medium [overflow-wrap:anywhere]">{value || "No registrado"}</p>
    </div>
    {value && <button type="button" aria-label={`Copiar ${label.toLowerCase()}`} onClick={copy}
      className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs! font-medium text-[#365E59] hover:bg-[#EBF5F2]">
      {feedback === "Copiado" ? <Check size={14} weight="bold" /> : <Copy size={14} />}
      <span aria-live="polite">{feedback || "Copiar"}</span>
    </button>}
  </div>;
}

function CustomerDetail({ customer, canManage, busy, error, reviewing, edit, toggle }: {
  customer: CustomerDTO;
  canManage: boolean;
  busy: boolean;
  error: string;
  reviewing: boolean;
  edit(): void;
  toggle(): void;
}) {
  const [confirming, setConfirming] = useState(false);
  const { active } = customer;
  const icon = "shrink-0 text-[#438C78]";
  return <>
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
      <section>
        <h3 className={heading}>Contacto</h3>
        <div className="divide-y divide-[#F0F4F2] rounded-xl border border-[#E6ECEA] bg-[#FAFDFC]">
          <Contact label="Teléfono" value={customer.phone} icon={<Phone size={17} weight="duotone" className={icon} />} />
          <Contact label="Correo" value={customer.email} icon={<EnvelopeSimple size={17} weight="duotone" className={icon} />} />
        </div>
      </section>
      {canManage && <section>
        <h3 className={heading}>Notas internas</h3>
        <div className="flex items-start gap-2.5 rounded-xl border border-[#E6ECEA] bg-[#FAFDFC] px-3.5 py-3 text-sm leading-relaxed text-[#2C3740]">
          <Note size={17} weight="duotone" className={icon + " mt-0.5"} />
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{customer.notes || "Sin notas"}</p>
        </div>
      </section>}
      {confirming && <div className={warning}>
        <p className="font-semibold">¿{active ? "Archivar" : "Reactivar"} este cliente?</p>
        <p className="mt-1 text-xs leading-relaxed text-[#7A5A16]">{active ?
          "Podrás consultarlo o reactivarlo desde «Archivados»." : "Volverá a figurar en «Activos»."}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={busy} className={primary} onClick={toggle}>
            {busy ? "Guardando…" : active ? "Sí, archivar" : "Sí, reactivar"}
          </button>
          <button type="button" disabled={busy} className={secondary} onClick={() => setConfirming(false)}>Cancelar</button>
        </div>
      </div>}
      {error && <p role="alert" className={failure}>{error}</p>}
    </div>
    {!reviewing && <footer className="flex shrink-0 flex-col gap-2 border-t border-[#EDF2F0] bg-[#FAFDFC] px-5 py-4 sm:flex-row">
      <button id="client-edit" type="button" disabled={busy} onClick={edit} className={primary + " flex-1"}>
        <PencilSimple size={16} weight="bold" /> Editar ficha
      </button>
      {canManage && <button type="button" disabled={busy} onClick={() => setConfirming(true)} className={secondary}>
        {active ? <Archive size={16} /> : <ArrowCounterClockwise size={16} />} {active ? "Archivar" : "Reactivar"}
      </button>}
    </footer>}
  </>;
}

function Field({ id, label, icon, children }: { id: string; label: string; icon?: ReactNode; children: ReactNode }) {
  return <div>
    <label htmlFor={id} className="mb-1.5 flex items-center gap-1 text-sm font-medium">
      {label}
      <span aria-hidden="true" className={id === "client-name" ? "text-[#438C78]" : "ml-auto text-xs font-normal text-[#6C7983]"}>
        {id === "client-name" ? "*" : "Opcional"}
      </span>
    </label>
    <div className="relative">
      {icon && <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#808E98]">{icon}</span>}
      {children}
    </div>
  </div>;
}

function CustomerForm({ organizationId, businessType, canManage, editing, busy, error, hidden, cancel, submit, review }: {
  organizationId: string;
  businessType: BusinessType;
  canManage: boolean;
  editing: CustomerDTO | null;
  busy: boolean;
  error: string;
  hidden: boolean;
  cancel(): void;
  submit(input: CreateCustomerInput): void;
  review(id: string): void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [phone, setPhone] = useState(editing?.phone ?? "");
  const [email, setEmail] = useState(editing?.email ?? "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [candidates, setCandidates] = useState<CustomerSummaryDTO[]>([]);
  const [nameError, setNameError] = useState(false);
  const [emailError, setEmailError] = useState(false);

  useEffect(() => {
    if (!phone.trim() && !email.trim()) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(() => {
      findCustomerCandidates(organizationId, {
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(editing ? { excludeId: editing.id } : {}),
      }, signal).then(result => { if (!signal.aborted) setCandidates(result.items); })
        .catch(() => { if (!signal.aborted) setCandidates([]); });
    }, 300);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [organizationId, phone, email, editing]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const emailField = event.currentTarget.querySelector<HTMLInputElement>("#client-email")!;
    setNameError(!name.trim());
    setEmailError(!emailField.validity.valid);
    if (!name.trim() || !emailField.validity.valid) {
      if (!name.trim()) event.currentTarget.querySelector<HTMLInputElement>("#client-name")?.focus();
      else emailField.focus();
      return;
    }
    submit({
      name: name.trim(), phone: phone.trim() || null, email: email.trim() || null,
      ...(canManage ? { notes: notes.trim() || null } : {}),
    });
  }

  return <form hidden={hidden} onSubmit={handleSubmit} noValidate className={"min-h-0 flex-1 flex-col " + (hidden ? "hidden" : "flex")}>
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
      <Field id="client-name" label="Nombre" icon={<User size={16} />}>
        <input id="client-name" aria-label="Nombre" required maxLength={150} value={name} disabled={busy} aria-invalid={nameError}
          onChange={event => { setName(event.target.value); setNameError(false); }}
          placeholder="Nombre y apellido" className={input + " aria-invalid:border-[#D92D20]"} />
      </Field>
      {nameError && <p role="alert" className="text-xs text-[#B42318]">Ingresá el nombre del cliente.</p>}
      <Field id="client-phone" label="Teléfono" icon={<Phone size={16} />}>
        <input id="client-phone" aria-label="Teléfono" type="tel" maxLength={30} value={phone} disabled={busy}
          onChange={event => { setPhone(event.target.value); setCandidates([]); }}
          placeholder="Teléfono de contacto" className={input} />
      </Field>
      <Field id="client-email" label="Correo" icon={<EnvelopeSimple size={16} />}>
        <input id="client-email" aria-label="Correo" type="email" maxLength={254} value={email} disabled={busy} aria-invalid={emailError}
          onChange={event => { setEmail(event.target.value); setEmailError(false); setCandidates([]); }}
          placeholder="Correo electrónico" className={input + " aria-invalid:border-[#D92D20]"} />
      </Field>
      {emailError && <p role="alert" className="text-xs text-[#B42318]">Ingresá un correo válido.</p>}
      {canManage && <Field id="client-notes" label="Notas internas">
        <textarea id="client-notes" aria-label="Notas internas" rows={3} maxLength={4000} value={notes} disabled={busy}
          onChange={event => setNotes(event.target.value)}
          placeholder={businessType === "HOSPITALITY" ? "Opcional. Ej.: prefiere habitación silenciosa." : "Opcional"}
          className={input + " h-auto resize-none pl-3.5! py-2.5"} />
      </Field>}
      {candidates.length > 0 && <div role="status" className={warning}>
        <p className="flex items-center gap-2 font-semibold"><Warning size={18} weight="fill" className="text-[#B97A00]" /> Posibles coincidencias</p>
        <p className="mt-1 text-xs leading-relaxed text-[#7A5A16]">Revisá si es la misma persona o guardá igualmente.</p>
        <ul className="mt-2 space-y-1.5">
          {candidates.map(candidate => <li key={candidate.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-2 text-xs">
            <div className="min-w-0">
              <p className="truncate font-semibold">{candidate.name}</p>
              <p className="truncate text-[#5A6772]">{candidate.phone || candidate.email}</p>
            </div>
            <button type="button" className="shrink-0 text-xs! font-semibold text-[#365E59] underline" disabled={busy} onClick={() => review(candidate.id)}>Ver ficha</button>
          </li>)}
        </ul>
      </div>}
      {error && <p role="alert" className={failure}>{error}</p>}
    </div>
    <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-[#EDF2F0] bg-[#FAFDFC] px-5 py-4">
      <button type="button" disabled={busy} onClick={cancel} className={secondary}>Cancelar</button>
      <button type="submit" disabled={busy} className={primary}>
        {busy ? "Guardando…" : candidates.length ? "Guardar igualmente" : editing ? "Guardar cambios" : "Agregar cliente"}
      </button>
    </footer>
  </form>;
}
