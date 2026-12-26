"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ArrowsClockwise } from "@phosphor-icons/react/dist/csr/ArrowsClockwise";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretUp } from "@phosphor-icons/react/dist/csr/CaretUp";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { CheckCircle } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { Clock } from "@phosphor-icons/react/dist/csr/Clock";
import { CrownSimple } from "@phosphor-icons/react/dist/csr/CrownSimple";
import { EnvelopeSimple } from "@phosphor-icons/react/dist/csr/EnvelopeSimple";
import { Info } from "@phosphor-icons/react/dist/csr/Info";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { Prohibit } from "@phosphor-icons/react/dist/csr/Prohibit";
import { ShieldCheck } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import { User } from "@phosphor-icons/react/dist/csr/User";
import { UserMinus } from "@phosphor-icons/react/dist/csr/UserMinus";
import { UserPlus } from "@phosphor-icons/react/dist/csr/UserPlus";
import { UsersThree } from "@phosphor-icons/react/dist/csr/UsersThree";
import { Warning } from "@phosphor-icons/react/dist/csr/Warning";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { X } from "@phosphor-icons/react/dist/csr/X";

import { useAccess } from "@/features/access/access-provider";
import {
  createInvitation, getInvitations, getMembers, removeMember, revokeInvitation, updateMemberRole,
} from "@/lib/api/browser";
import type { InvitationDTO, MemberDetailDTO, OrganizationDTO, OrganizationRole } from "@/lib/api/contracts";
import { toApiError } from "@/lib/api/errors";

const roles = {
  OWNER: {
    label: "Propietario", icon: CrownSimple,
    color: "bg-[#F3EEFF] text-[#5B3FD1]", ring: "ring-[#DFD4FF]",
    description: "Control total sobre la organización, cuentas, roles y configuración.",
  },
  ADMIN: {
    label: "Administrador", icon: ShieldCheck,
    color: "bg-[#EDF4FF] text-[#1D56B8]", ring: "ring-[#CFE0FF]",
    description: "Puede gestionar la operación diaria, invitar empleados y administrar sus accesos.",
  },
  EMPLOYEE: {
    label: "Empleado", icon: User,
    color: "bg-[#EBF6F2] text-[#286655]", ring: "ring-[#C6E5DA]",
    description: "Accede a las herramientas operativas y consulta el equipo sin permisos de administración.",
  },
};

const states = {
  pending: { label: "Pendiente", icon: Clock, color: "bg-[#FEF6E6] text-[#8F5B07] ring-[#F3DCA8]" },
  expired: { label: "Vencida", icon: WarningCircle, color: "bg-[#FDF2F2] text-[#B42318] ring-[#F8D0CE]" },
  cancelled: { label: "Cancelada", icon: Prohibit, color: "bg-[#F2F5F4] text-[#5A6772] ring-[#DCE4E1]" },
};

const badge = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset";
const card = "overflow-hidden rounded-2xl border border-[#E2EAE7] bg-white shadow-[0_1px_3px_rgba(24,32,38,0.04)]";
const sectionHeader = "border-b border-[#EDF2F0] px-4 py-4 sm:px-6";
const columns = "hidden border-b border-[#F1F5F4] bg-[#FAFDFC] px-6 py-2.5 text-[11px] font-semibold tracking-wider text-[#6A7782] uppercase @min-[44rem]:grid";
const memberGrid = "gap-3 @min-[44rem]:grid-cols-[minmax(0,1fr)_150px_140px] @min-[44rem]:items-center @min-[44rem]:gap-4";
const inviteGrid = "gap-3 @min-[44rem]:grid-cols-[minmax(0,1fr)_140px_130px_165px] @min-[44rem]:items-center @min-[44rem]:gap-4";
const row = "px-4 py-3.5 transition hover:bg-[#FAFDFC] sm:px-6";
const button = "inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 font-medium! transition focus-visible:ring-2 focus-visible:ring-[#438C78] disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50";
const secondary = button + " min-h-[38px] border border-[#DCE5E2] bg-white text-xs! hover:bg-[#F4F8F6]";
const primary = button + " min-h-[42px] bg-[#182026] px-4 text-sm! text-white hover:bg-[#27333C]";
const danger = button + " min-h-[38px] border border-[#F0D2D0] bg-white text-xs! text-[#B42318] hover:bg-[#FDF2F2]";
const field = "min-w-0 rounded-xl border border-[#DCE5E2] text-sm! focus:border-[#438C78] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#438C78]/15";
const dateFormat = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric" });
const memberLimit = 5;

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function statusOf(invitation: InvitationDTO, now: number) {
  if (invitation.revokedAt) return "cancelled";
  return Date.parse(invitation.expiresAt) <= now ? "expired" : "pending";
}

function RoleBadge({ role }: { role: OrganizationRole }) {
  const { icon: Icon, label, color, ring } = roles[role];
  return <span className={`${badge} ${color} ${ring}`}>
    <Icon size={13} weight="duotone" aria-hidden />{label}
  </span>;
}

function Avatar({ member }: { member: MemberDetailDTO }) {
  const names = member.name.trim().split(/\s+/);
  const initials = names.length > 1 ? names[0][0] + names[names.length - 1][0] : names[0].slice(0, 2);
  return <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${roles[member.role].color}`}>
    {initials.toUpperCase() || "?"}
  </span>;
}

function RoleOptions({ value, options, onChange }: {
  value: OrganizationRole;
  options: OrganizationRole[];
  onChange(role: OrganizationRole): void;
}) {
  return <fieldset className="space-y-2.5">
    <legend className="mb-2 text-sm font-medium">{options.includes("OWNER") ? "Cambiar rol" : "Rol de acceso"}</legend>
    {options.map((role) => (
      <label key={role} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${value === role
        ? "border-[#438C78] bg-[#F5FBF8] ring-1 ring-[#438C78]/20"
        : "border-[#DCE5E2] hover:bg-[#FAFDFC]"}`}>
        <input type="radio" name="team-role" checked={value === role} onChange={() => onChange(role)}
          className="mt-0.5 size-4 accent-[#365E59]" />
        <span className="min-w-0 flex-1">
          <RoleBadge role={role} />
          <span className="mt-1.5 block text-xs leading-relaxed text-[#5A6772]">{roles[role].description}</span>
        </span>
      </label>
    ))}
  </fieldset>;
}

function TeamDrawer({ title, subtitle, avatar, close, children }: {
  title: string;
  subtitle: string;
  avatar?: ReactNode;
  close(): void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    element.querySelector<HTMLInputElement>('input[type="email"]')?.focus();
    return () => element.close();
  }, []);

  return <dialog ref={dialog} aria-labelledby="team-drawer-title" onCancel={close}
    onKeyDown={(event) => {
      if (event.key !== "Tab") return;
      const controls = event.currentTarget.querySelectorAll<HTMLElement>("button:enabled, input:enabled");
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.target === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }}
    onClick={(event) => { if (event.target === event.currentTarget) close(); }}
    className="fixed inset-0 m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-white text-[#182026] shadow-2xl backdrop:bg-[#182026]/35 backdrop:backdrop-blur-[1px] md:ml-auto md:h-full md:max-h-none md:w-[440px] md:rounded-none">
    <div className="flex max-h-[92dvh] flex-col md:h-full md:max-h-none">
      <div className="flex justify-center pt-2.5 md:hidden"><span className="h-1 w-10 rounded-full bg-[#D7E0DD]" /></div>
      <header className="flex max-h-[35dvh] shrink-0 items-start gap-3 overflow-y-auto border-b border-[#EDF2F0] px-5 py-4">
        {avatar}
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <h2 id="team-drawer-title" className="text-base font-semibold">{title}</h2>
          <p className="mt-0.5 text-xs text-[#5A6772]">{subtitle}</p>
        </div>
        <button type="button" aria-label="Cerrar panel" onClick={close}
          className="flex size-9 shrink-0 items-center justify-center rounded-xl text-[#5A6772] hover:bg-[#F2F6F5]">
          <X size={18} weight="bold" />
        </button>
      </header>
      {children}
    </div>
  </dialog>;
}

function Confirmation({ children, label, busy, cancel, confirm }: {
  children: ReactNode;
  label: string;
  busy: boolean;
  cancel(): void;
  confirm(): void;
}) {
  const cancelButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { cancelButton.current?.focus(); }, []);
  return <div className="mt-3 rounded-xl border border-[#F3D1CE] bg-[#FDF5F5] p-3.5 text-xs text-[#913022] [overflow-wrap:anywhere]">
    {children}
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={confirm}
        className={button + " min-h-9 bg-[#B42318] text-xs! text-white hover:bg-[#961D14]"}>{label}</button>
      <button ref={cancelButton} type="button" disabled={busy} onClick={cancel}
        className={secondary + " text-[#182026]"}>Cancelar</button>
    </div>
  </div>;
}

type TeamData = { members: MemberDetailDTO[]; invitations: InvitationDTO[] };
type Panel = "invite" | MemberDetailDTO | null;

export function TeamScreen() {
  const { snapshot } = useAccess();
  const membership = snapshot?.memberships.find(({ organization }) => organization.id === snapshot.activeOrganizationId);
  if (!snapshot || !membership) return null;
  return <TeamContent key={JSON.stringify([membership.organization.id, snapshot.user.id, membership.role])}
    organization={membership.organization} userId={snapshot.user.id} role={membership.role} />;
}

function TeamContent({ organization, userId, role }: {
  organization: OrganizationDTO;
  userId: string;
  role: OrganizationRole;
}) {
  const canInvite = role !== "EMPLOYEE";
  const [data, setData] = useState<TeamData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [expanded, setExpanded] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [email, setEmail] = useState("");
  const [draftRole, setDraftRole] = useState<OrganizationRole>("EMPLOYEE");
  const [confirming, setConfirming] = useState<"role" | "access" | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [highlight, setHighlight] = useState("");
  const [now, setNow] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const submitting = useRef(false);

  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setLoadError("");
    try {
      const [members, invitations] = await Promise.all([
        getMembers(organization.id, signal),
        canInvite ? getInvitations(organization.id, signal) : [],
      ]);
      if (signal.aborted) return;
      const time = Date.now();
      setNow(time);
      setData((previous) => {
        // El endpoint solo devuelve vigentes. Conservar estados conocidos en este contexto.
        const history = previous?.invitations.filter((item) =>
          statusOf(item, time) !== "pending" && !invitations.some(({ id }) => id === item.id)
        ) ?? [];
        return {
          members: members.filter(({ status }) => status === "ACTIVE"),
          invitations: [...invitations.filter(({ acceptedAt }) => !acceptedAt), ...history],
        };
      });
    } catch (reason) {
      if (!signal.aborted) setLoadError(toApiError(reason).message);
    }
  }, [organization.id, canInvite]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => {
      window.clearTimeout(timer);
      request.current?.abort();
    };
  }, [load]);

  useEffect(() => {
    const deadlines = data?.invitations.filter((item) => statusOf(item, now) === "pending")
      .map((item) => Date.parse(item.expiresAt)) ?? [];
    if (!deadlines.length) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(2147483647, Math.min(...deadlines) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [data, now]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => { setNotice(""); setHighlight(""); }, 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const members = data?.members ?? [];
  const invitations = data?.invitations ?? [];
  const ownerCount = members.filter((member) => member.role === "OWNER").length;
  const pendingCount = invitations.filter((item) => statusOf(item, now) === "pending").length;
  const searchTerm = normalize(query);
  const filtered = members.filter((member) =>
    (filter === "ALL" || filter === member.role) && normalize(member.name + " " + member.email).includes(searchTerm)
  );
  const hasFilters = Boolean(searchTerm) || filter !== "ALL";
  const collapsible = !hasFilters && filtered.length > memberLimit;
  const visible = collapsible && !expanded ? filtered.slice(0, memberLimit) : filtered;
  const managed = panel === "invite" ? null : panel;

  function restriction(member: MemberDetailDTO) {
    if (member.userId === userId) return "No podés cambiar tu propio rol ni revocar tu acceso.";
    if (role === "ADMIN" && member.role !== "EMPLOYEE") return "Solo podés gestionar empleados.";
    if (member.role === "OWNER" && ownerCount <= 1) return "La organización debe conservar al menos un propietario activo.";
    return null;
  }

  function openPanel(next: Panel) {
    if (next && submitting.current) return;
    setPanel(next);
    setEmail("");
    setDraftRole(next && next !== "invite" ? next.role : "EMPLOYEE");
    setConfirming(null);
    setRevoking(null);
    setError("");
  }

  function clearFilters() {
    setQuery("");
    setFilter("ALL");
    search.current?.focus();
  }

  async function submit(action: (signal: AbortSignal) => Promise<string>) {
    const signal = request.current?.signal;
    if (!signal || signal.aborted || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const message = await action(signal);
      if (signal.aborted) return;
      openPanel(null);
      setNotice(message);
      await load();
    } catch (reason) {
      if (!signal.aborted) setError(toApiError(reason).message);
    } finally {
      submitting.current = false;
      if (request.current && !request.current.signal.aborted) setBusy(false);
    }
  }

  function invite() {
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError("Ingresá un correo electrónico válido.");
    if (members.some((member) => member.email.toLowerCase() === address)) {
      return setError("Este usuario ya es miembro de la organización.");
    }
    if (invitations.some((item) => item.email.toLowerCase() === address && statusOf(item, Date.now()) === "pending")) {
      return setError("Ya existe una invitación activa enviada a este correo.");
    }
    void submit(async (signal) => {
      const result = await createInvitation(organization.id, { email: address, role: draftRole });
      if (!signal.aborted) setHighlight(result.invitation.id);
      return "Invitación enviada. La cuenta podrá unirse cuando acepte el correo.";
    });
  }

  function handleRevokeInvitation(item: InvitationDTO) {
    if (statusOf(item, now) !== "pending") return;
    void submit(async (signal) => {
      await revokeInvitation(organization.id, item.id);
      if (signal.aborted) return "";
      const revokedAt = new Date().toISOString();
      setData((current) => current && {
        ...current,
        invitations: current.invitations.map((inv) => inv.id === item.id ? { ...inv, revokedAt } : inv),
      });
      return "Invitación revocada correctamente.";
    });
  }

  const inviteButton = canInvite && <button type="button" disabled={!data || !!loadError} aria-disabled={busy}
    onClick={() => openPanel("invite")} className={primary + " w-full shadow-xs sm:w-auto"}>
    <UserPlus size={16} weight="bold" />Invitar al equipo
  </button>;
  const errorMessage = error && <p role="alert" className="text-xs font-medium text-[#B42318]">{error}</p>;

  return <div className="@container mx-auto w-full max-w-5xl space-y-6 text-[#182026] antialiased">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h1 className="text-2xl font-semibold tracking-tight">Equipo</h1>
      {inviteButton}
    </header>
    {notice && <div role="status" className="flex items-center gap-2.5 rounded-xl border border-[#C6E5DA] bg-[#EBF6F2] px-4 py-3 text-sm text-[#1F5445]">
      <CheckCircle size={18} weight="duotone" className="shrink-0" />
      <span className="flex-1 font-medium">{notice}</span>
      <button type="button" aria-label="Cerrar aviso" onClick={() => { setNotice(""); setHighlight(""); }}><X size={15} /></button>
    </div>}
    {!panel && !revoking && errorMessage}
    {loadError ? (
      <div role="alert" className={card + " px-6 py-14 text-center"}>
        <Warning size={24} weight="duotone" className="mx-auto mb-3 text-[#B42318]" />
        <h2 className="font-semibold">No pudimos cargar los accesos del equipo</h2>
        <p className="mt-1 text-sm text-[#5A6772]">{loadError}</p>
        <button type="button" className={secondary + " mt-5"} onClick={() => void load()}>
          <ArrowsClockwise size={16} weight="bold" />Reintentar
        </button>
      </div>
    ) : !data ? (
      <div role="status" aria-busy="true" className={card + " space-y-3 p-5"}>
        <span className="sr-only">Cargando equipo…</span>
        <div className="h-5 w-28 animate-pulse rounded bg-[#E8EFED]" />
        {Array.from({ length: 5 }, (_, index) => <div key={index} className="h-12 animate-pulse rounded-xl bg-[#F1F5F4]" />)}
      </div>
    ) : <>
      {members.length === 0 ? (
        <section className={card + " px-6 py-12 text-center"}>
          <UsersThree size={24} weight="duotone" className="mx-auto mb-3 text-[#5B3FD1]" />
          <h2 className="font-semibold">Todavía no sumaste personas al equipo</h2>
          {canInvite && <p className="mt-1 text-sm text-[#5A6772]">Invitá a tu equipo para que pueda ingresar a {organization.name} con su propia cuenta.</p>}
        </section>
      ) : (
        <section className={card} aria-labelledby="team-members">
          <div className={sectionHeader}>
            <div className="flex items-center gap-2.5">
              <h2 id="team-members" className="font-semibold">Con acceso</h2>
              <span className="rounded-full bg-[#EEF4F2] px-2 py-0.5 text-xs font-semibold text-[#365E59] tabular-nums">{members.length}</span>
              {!canInvite && <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-[#5A6772]"><Info size={14} />Solo lectura</span>}
            </div>
            <div className="mt-3.5 flex flex-col gap-2.5 @min-[40rem]:flex-row @min-[40rem]:items-center">
              <div className="relative min-w-0 flex-1">
                <MagnifyingGlass size={16} className="pointer-events-none absolute top-3 left-3.5 text-[#7A8791]" />
                <input ref={search} type="search" aria-label="Buscar por nombre o correo" placeholder="Buscar por nombre o correo"
                  value={query} onChange={(event) => setQuery(event.target.value)}
                  className={field + " h-10 w-full bg-[#FAFDFC] pr-9 pl-9 placeholder:text-[#86939D] [&::-webkit-search-cancel-button]:hidden"} />
                {query && <button type="button" aria-label="Limpiar texto de búsqueda"
                  onClick={() => { setQuery(""); search.current?.focus(); }}
                  className="absolute top-1.5 right-2 flex size-7 items-center justify-center rounded-lg text-[#6C7983] hover:bg-[#EDF2F0]">
                  <X size={14} weight="bold" />
                </button>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Filtrar por rol" value={filter} onChange={(event) => setFilter(event.target.value)}
                  className={field + " h-10 min-w-32 flex-1 bg-white px-3 @min-[40rem]:w-44"}>
                  <option value="ALL">Todos los roles</option>
                  {Object.entries(roles).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
                </select>
                {hasFilters && <button type="button" className={secondary} onClick={clearFilters}><X size={13} />Limpiar filtros</button>}
              </div>
            </div>
          </div>
          {!visible.length ? (
            <div className="px-6 py-12 text-center">
              <MagnifyingGlass size={21} weight="duotone" className="mx-auto mb-2.5 text-[#5A6772]" />
              <p className="text-sm font-semibold">No encontramos cuentas con esos filtros</p>
              <p className="mt-1 text-xs text-[#5A6772]">Probá con otro nombre o correo, o limpiá los filtros para ver a todas las personas con acceso.</p>
              <button type="button" className={secondary + " mt-4"} onClick={clearFilters}><X size={13} />Limpiar filtros</button>
            </div>
          ) : <>
            <div className={columns + " " + memberGrid}>
              <span>Persona</span><span>Rol</span><span className="text-right">Acciones</span>
            </div>
            <ul className="divide-y divide-[#F0F4F2]">
              {visible.map((member) => {
                const reason = canInvite && restriction(member);
                return <li key={member.id} className={row + " grid " + memberGrid}>
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar member={member} />
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="min-w-0 text-sm font-medium">{member.name}</span>
                        {member.userId === userId && <span className="rounded-md bg-[#EEF2F1] px-1.5 py-0.5 text-[11px] font-semibold text-[#4A5762]">Vos</span>}
                      </div>
                      <p className="mt-0.5 text-xs text-[#5A6772]">{member.email}</p>
                      {reason && <p className="mt-1 text-[11px] text-[#7A8791]">{reason}</p>}
                    </div>
                  </div>
                  <div className="pl-12 @min-[44rem]:pl-0"><RoleBadge role={member.role} /></div>
                  <div className="pl-12 text-xs @min-[44rem]:pl-0 @min-[44rem]:text-right">
                    {canInvite && !reason ? <button type="button" aria-disabled={busy} className={secondary}
                      onClick={() => openPanel(member)}>Gestionar</button> : <span className="text-[#8B97A1]">{canInvite ? "Sin acciones" : "—"}</span>}
                  </div>
                </li>;
              })}
            </ul>
            {collapsible && <div className="border-t border-[#EDF2F0] bg-[#FAFDFC] py-2.5 text-center">
              <button type="button" aria-expanded={expanded} className={button + " text-xs! text-[#365E59] hover:bg-[#EBF5F2]"}
                onClick={() => setExpanded(!expanded)}>
                {expanded ? <>Mostrar menos <CaretUp size={14} /></> : <>Ver las {members.length} cuentas con acceso <CaretDown size={14} /></>}
              </button>
            </div>}
          </>}
        </section>
      )}
      {canInvite && <section className={card} aria-labelledby="team-invitations">
        <div className={sectionHeader + " flex flex-wrap items-center justify-between gap-2"}>
          <div className="flex items-center gap-2.5">
            <h2 id="team-invitations" className="font-semibold">Invitaciones</h2>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${pendingCount
              ? "bg-[#FEF6E6] text-[#8F5B07]" : "bg-[#EEF4F2] text-[#5A6772]"}`}>{pendingCount}</span>
          </div>
          <p className="text-xs text-[#5A6772]">{pendingCount} {pendingCount === 1 ? "pendiente" : "pendientes"} de aceptación</p>
        </div>
        {!invitations.length ? (
          <div className="px-6 py-11 text-center">
            <EnvelopeSimple size={21} weight="duotone" className="mx-auto mb-2.5 text-[#5A6772]" />
            <p className="text-sm font-semibold">No hay invitaciones registradas</p>
            <p className="mt-1 text-xs text-[#5A6772]">Cuando envíes una invitación, vas a poder seguir acá su estado y fecha de vencimiento.</p>
          </div>
        ) : <>
          <div className={columns + " " + inviteGrid}>
            <span>Correo y fechas</span><span>Rol</span><span>Estado</span><span className="text-right">Acciones</span>
          </div>
          <ul className="divide-y divide-[#F0F4F2]">
            {invitations.map((item) => {
              const status = statusOf(item, now);
              const { label, color, icon: Icon } = states[status];
              const allowed = status === "pending" && (role === "OWNER" || item.role === "EMPLOYEE");
              return <li key={item.id} className={row + (highlight === item.id ? " bg-[#F3FAF7] ring-1 ring-inset ring-[#B8E0D2]" : "")}>
                <div className={"grid " + inviteGrid}>
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="text-sm font-medium">{item.email}</span>
                    {highlight === item.id && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#EBF6F2] px-2 py-0.5 text-[11px] font-semibold text-[#286655]">
                      <Check size={11} weight="bold" />Recién enviada
                    </span>}
                    <p className="mt-1 text-xs text-[#5A6772]">
                      Enviada el {dateFormat.format(new Date(item.createdAt))} · {status === "expired" ? "Venció" : "Vence"} el {dateFormat.format(new Date(item.expiresAt))}
                    </p>
                  </div>
                  <div><RoleBadge role={item.role} /></div>
                  <div><span className={badge + " " + color}><Icon size={13} weight="bold" />{label}</span></div>
                  <div className="text-xs text-[#98A4AE] @min-[44rem]:text-right">
                    {allowed ? <button type="button" disabled={busy} className={danger} aria-expanded={revoking === item.id}
                      onClick={() => { setError(""); setRevoking(revoking === item.id ? null : item.id); }}>
                      Revocar invitación
                    </button> : "—"}
                  </div>
                </div>
                {allowed && revoking === item.id && <Confirmation label="Sí, revocar invitación" busy={busy}
                  cancel={() => { setRevoking(null); setError(""); }} confirm={() => handleRevokeInvitation(item)}>
                  <p className="font-semibold">¿Revocar la invitación para {item.email}?</p>
                  <p className="mt-0.5">El enlace enviado dejará de funcionar y esta persona no podrá ingresar a {organization.name}.</p>
                  {errorMessage}
                </Confirmation>}
              </li>;
            })}
          </ul>
        </>}
      </section>}
      {organization.businessType === "SERVICES" && <p className="text-xs text-[#5A6772]">
        Las fichas del personal operativo se gestionan en <Link href="/app/profesionales" className="font-semibold text-[#365E59] underline">Profesionales</Link>.
      </p>}
    </>}

    {panel === "invite" && <TeamDrawer title="Invitar al equipo" subtitle={`Sumá una cuenta nueva a ${organization.name}.`} close={() => openPanel(null)}>
      <form className="flex min-h-0 flex-1 flex-col" noValidate onSubmit={(event) => { event.preventDefault(); invite(); }}>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          <div>
            <label htmlFor="team-email" className="mb-1.5 block text-sm font-medium">Correo electrónico</label>
            <div className="relative">
              <EnvelopeSimple size={16} className="pointer-events-none absolute top-3.5 left-3.5 text-[#7A8791]" />
              <input id="team-email" type="email" required maxLength={254} value={email} aria-invalid={!!error}
                onChange={(event) => { setEmail(event.target.value); setError(""); }}
                placeholder="nombre@correo.com" className={field + " h-11 w-full pr-3.5 pl-10 placeholder:text-[#8E9BA5]"} />
            </div>
            {errorMessage}
          </div>
          <RoleOptions value={draftRole} options={role === "OWNER" ? ["EMPLOYEE", "ADMIN"] : ["EMPLOYEE"]} onChange={setDraftRole} />
          {role === "ADMIN" && <p className="text-xs text-[#5A6772]">Como Administrador, podés invitar cuentas con rol de Empleado. Solo un Propietario puede invitar administradores.</p>}
          <div className="rounded-xl border border-[#E6ECEA] bg-[#FAFDFC] px-3.5 py-3 text-xs leading-relaxed text-[#5A6772]">
            <p>La invitación vence en <strong className="text-[#182026]">7 días</strong> y el acceso se activa recién cuando la persona la acepta desde su correo.</p>
            {role === "OWNER" && <p className="mt-1.5">Para asignar el rol de Propietario, hacelo desde la gestión de una cuenta que ya tenga acceso.</p>}
          </div>
        </div>
        <footer className="flex flex-col-reverse gap-2 border-t border-[#EDF2F0] bg-[#FAFDFC] px-5 py-4 sm:flex-row sm:justify-end">
          <button type="button" className={button + " min-h-[42px] border border-[#DCE5E2] bg-white text-sm! hover:bg-[#F2F6F5]"} onClick={() => openPanel(null)}>Cancelar</button>
          <button type="submit" disabled={busy} className={primary}>
            <EnvelopeSimple size={16} weight="bold" />{busy ? "Enviando invitación…" : "Enviar invitación"}
          </button>
        </footer>
      </form>
    </TeamDrawer>}

    {managed && <TeamDrawer title={managed.name} subtitle={managed.email} avatar={<Avatar member={managed} />} close={() => openPanel(null)}>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wider text-[#64717C] uppercase">Rol actual</span>
          <RoleBadge role={managed.role} />
        </div>
        {role === "OWNER" ? <>
          <RoleOptions value={draftRole} options={["EMPLOYEE", "ADMIN", "OWNER"]} onChange={(next) => {
            setDraftRole(next);
            setConfirming(null);
            setError("");
          }} />
          <button type="button" className={primary + " w-full"} disabled={busy || draftRole === managed.role}
            onClick={() => { setConfirming("role"); setError(""); }}>Guardar cambios</button>
          {confirming === "role" && <Confirmation busy={busy} label="Sí, cambiar rol" cancel={() => setConfirming(null)}
            confirm={() => void submit(async () => {
              await updateMemberRole(organization.id, managed.id, draftRole);
              return `Rol actualizado a ${roles[draftRole].label}.`;
            })}>
            <p className="font-semibold">¿Cambiar el rol de {managed.name} a {roles[draftRole].label}?</p>
          </Confirmation>}
        </> : <p className="rounded-xl border border-[#E6ECEA] bg-[#F8FAF9] p-3.5 text-xs text-[#5A6772]">
          Como Administrador, podés consultar y revocar el acceso de empleados, pero no podés cambiar ni elevar su rol.
        </p>}
        <div className="border-t border-[#EDF2F0] pt-5">
          <h3 className="text-xs font-semibold tracking-wider text-[#B42318] uppercase">Acceso a la organización</h3>
          {confirming === "access" ? (
            <Confirmation busy={busy} label="Sí, revocar acceso" cancel={() => setConfirming(null)}
              confirm={() => void submit(async () => {
                await removeMember(organization.id, managed.id);
                return "Acceso revocado correctamente.";
              })}>
              <p className="font-semibold">¿Revocar el acceso de {managed.name} en {organization.name}?</p>
              <p className="mt-1">La persona perderá acceso a esta organización y conservará su cuenta e historial.</p>
            </Confirmation>
          ) : (
            <div className="mt-2.5 rounded-xl border border-[#F3D1CE] bg-[#FFF9F9] p-4">
              <p className="text-sm font-medium">Revocar acceso</p>
              <p className="mt-1 text-xs leading-relaxed text-[#5A6772] [overflow-wrap:anywhere]">
                Esta persona dejará de poder ingresar a {organization.name}. Podrás volver a invitarla más adelante.
              </p>
              <button type="button" className={danger + " mt-3.5"} disabled={busy}
                onClick={() => { setConfirming("access"); setError(""); }}>
                <UserMinus size={15} weight="bold" />Revocar acceso
              </button>
            </div>
          )}
        </div>
        {errorMessage}
      </div>
    </TeamDrawer>}
  </div>;
}
