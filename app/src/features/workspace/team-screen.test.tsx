/** @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAccess } from "@/features/access/access-provider";
import * as browserApi from "@/lib/api/browser";
import type { BusinessType, InvitationDTO, MemberDetailDTO, OrganizationRole } from "@/lib/api/contracts";
import { TeamScreen } from "./team-screen";

vi.mock("@/features/access/access-provider", () => ({ useAccess: vi.fn() }));

const members: MemberDetailDTO[] = [
  { id: "mem-1", userId: "user-1", name: "Martín Silva", email: "martin@example.test", role: "OWNER", status: "ACTIVE", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" },
  { id: "mem-2", userId: "user-2", name: "Sofía Romano", email: "sofia@example.test", role: "ADMIN", status: "ACTIVE", createdAt: "2026-01-02T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z" },
  { id: "mem-3", userId: "user-3", name: "Lucas Gómez", email: "lucas@example.test", role: "EMPLOYEE", status: "ACTIVE", createdAt: "2026-01-03T00:00:00Z", updatedAt: "2026-01-03T00:00:00Z" },
];
const invitations: InvitationDTO[] = [
  { id: "inv-1", organizationId: "org-1", email: "ana@example.test", role: "EMPLOYEE", createdAt: "2026-01-04T00:00:00Z", expiresAt: "2099-12-31T00:00:00Z", acceptedAt: null, revokedAt: null },
];
function mockAccess(role: OrganizationRole, org = "org-1", user = "user-1", businessType: BusinessType = "SERVICES") {
  vi.mocked(useAccess).mockReturnValue({
    snapshot: {
      user: { id: user, name: "Martín Silva", email: "martin@example.test", emailVerifiedAt: "2026-01-01T00:00:00Z" },
      activeOrganizationId: org,
      memberships: [{ id: "mem-1", role, organization: { id: org, name: "Estudio Nuari", slug: "estudio-nuari", businessType, timezone: "America/Argentina/Buenos_Aires", currency: "ARS", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" } }],
      access: { businessAllowed: true, reason: "TRIAL_ACTIVE", validUntil: null, canManageSubscription: true },
      onboarding: { canCreateOrganization: false, reason: "HAS_MEMBERSHIP" },
    }, error: null, refresh: vi.fn(), select: vi.fn(), signOut: vi.fn(), preflight: vi.fn(),
  });
}

describe("TeamScreen organization access management", () => {
  beforeEach(() => {
    Object.assign(HTMLDialogElement.prototype, {
      showModal(this: HTMLDialogElement) { this.open = true; },
      close(this: HTMLDialogElement) { this.open = false; },
    });
    mockAccess("OWNER");
    vi.spyOn(browserApi, "getMembers").mockResolvedValue(members);
    vi.spyOn(browserApi, "getInvitations").mockResolvedValue(invitations);
    vi.spyOn(browserApi, "createInvitation").mockResolvedValue({ invitation: invitations[0], token: "test-token" });
    vi.spyOn(browserApi, "updateMemberRole").mockResolvedValue({ ...members[2], role: "ADMIN" });
    vi.spyOn(browserApi, "removeMember").mockResolvedValue(members[2]);
    vi.spyOn(browserApi, "revokeInvitation").mockResolvedValue({ success: true });
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });


  const button = (name: string) => screen.getByRole("button", { name });
  const click = (name: string) => fireEvent.click(button(name));
  const manage = (name: string) => {
    const row = screen.getByText(name).closest("li")!;
    fireEvent.click(within(row).getByRole("button", { name: "Gestionar" }));
  };
  const fillEmail = (value: string) => fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value } });

  it("identifica la cuenta actual y protege al último propietario entre los miembros activos", async () => {
    vi.mocked(browserApi.getMembers).mockResolvedValue([...members, { ...members[0], id: "inactivo", name: "Baja", status: "INACTIVE" }]);
    render(<TeamScreen />);
    expect(screen.getByRole("heading", { name: "Equipo" })).toBeTruthy();
    expect(await screen.findByText("Vos")).toBeTruthy();
    expect(screen.queryByText("Baja")).toBeNull();
    expect(screen.getByRole("link", { name: "Profesionales" }).getAttribute("href")).toBe("/app/profesionales");
    expect(screen.getByText("Martín Silva").closest("li")?.textContent).toContain("No podés cambiar tu propio rol");
    expect(screen.getAllByRole("button", { name: "Gestionar" })).toHaveLength(2);
    expect(browserApi.getMembers).toHaveBeenCalledWith("org-1", expect.any(AbortSignal));
    expect(browserApi.getInvitations).toHaveBeenCalledWith("org-1", expect.any(AbortSignal));
  });

  it("bloquea al único propietario activo incluso si la cuenta actual no coincide con el listado", async () => {
    mockAccess("OWNER", "org-1", "otro-usuario");
    render(<TeamScreen />);
    const row = (await screen.findByText("Martín Silva")).closest("li")!;
    expect(row.textContent).toContain("al menos un propietario activo");
    expect(within(row).queryByRole("button", { name: "Gestionar" })).toBeNull();
  });

  it("expande el listado y combina búsqueda sin tildes, correo y rol", async () => {
    vi.mocked(browserApi.getMembers).mockResolvedValue([...members, ...[4, 5, 6].map(id => ({
      ...members[2], id: String(id), userId: String(id), name: "Persona " + id,
    }))]);
    render(<TeamScreen />);
    await screen.findByText("Lucas Gómez");
    expect(screen.queryByText("Persona 6")).toBeNull();
    click("Ver las 6 cuentas con acceso");
    expect(screen.getByText("Persona 6")).toBeTruthy();
    click("Mostrar menos");
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "GOMEZ" } });
    expect(screen.getByText("Lucas Gómez")).toBeTruthy();
    fireEvent.change(search, { target: { value: "sofia@example.test" } });
    expect(screen.getByText("Sofía Romano")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Filtrar por rol"), { target: { value: "EMPLOYEE" } });
    expect(screen.getByText(/No encontramos cuentas/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Limpiar filtros" })[1]);
    expect(screen.getByText("Lucas Gómez")).toBeTruthy();
    expect(document.activeElement).toBe(search);
  });

  it("valida el correo y bloquea duplicados y envíos simultáneos", async () => {
    const pending = Promise.withResolvers<Awaited<ReturnType<typeof browserApi.createInvitation>>>();
    vi.mocked(browserApi.createInvitation).mockReturnValue(pending.promise);
    render(<TeamScreen />);
    await screen.findByText("Lucas Gómez");
    click("Invitar al equipo");
    expect(screen.getByText("7 días")).toBeTruthy();
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getAllByRole("radio")).toHaveLength(2);
    for (const address of ["invalido", "MARTIN@example.test", "ANA@example.test"]) {
      fillEmail(address);
      click("Enviar invitación");
      expect(screen.getByRole("alert")).toBeTruthy();
    }
    expect(browserApi.createInvitation).not.toHaveBeenCalled();
    fillEmail("NEW@example.test");
    fireEvent.click(dialog.getByRole("radio", { name: /Administrador/ }));
    const form = button("Enviar invitación").closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(browserApi.createInvitation).toHaveBeenCalledTimes(1);
    expect(browserApi.createInvitation).toHaveBeenCalledWith("org-1", { email: "new@example.test", role: "ADMIN" });
    const invitation = { ...invitations[0], email: "new@example.test", id: "inv-2" };
    vi.mocked(browserApi.getInvitations).mockResolvedValue([invitation, ...invitations]);
    pending.resolve({ invitation, token: "test-token" });
    await screen.findByText("Recién enviada");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(browserApi.getInvitations).toHaveBeenCalledTimes(2);
  });

  it("confirma el cambio a propietario y la revocación antes de refrescar", async () => {
    vi.mocked(browserApi.getMembers).mockResolvedValueOnce(members)
      .mockResolvedValueOnce([...members.slice(0, 2), { ...members[2], role: "OWNER" }])
      .mockResolvedValueOnce(members.slice(0, 2));
    render(<TeamScreen />);
    await screen.findByText("Lucas Gómez");
    manage("Lucas Gómez");
    fireEvent.click(screen.getByRole("radio", { name: /Propietario/ }));
    click("Guardar cambios");
    expect(browserApi.updateMemberRole).not.toHaveBeenCalled();
    click("Sí, cambiar rol");
    await screen.findByText(/Rol actualizado/);
    expect(browserApi.updateMemberRole).toHaveBeenCalledWith("org-1", "mem-3", "OWNER");
    await waitFor(() => expect(screen.getByText("Lucas Gómez").closest("li")?.textContent).toContain("Propietario"));
    manage("Lucas Gómez");
    click("Revocar acceso");
    expect(screen.getByText(/conservará su cuenta e historial/)).toBeTruthy();
    expect(browserApi.removeMember).not.toHaveBeenCalled();
    click("Sí, revocar acceso");
    await waitFor(() => expect(screen.queryByText("Lucas Gómez")).toBeNull());
    expect(browserApi.removeMember).toHaveBeenCalledWith("org-1", "mem-3");
  });

  it("limita ADMIN a empleados y sus invitaciones", async () => {
    mockAccess("ADMIN", "org-1", "user-2", "HOSPITALITY");
    vi.mocked(browserApi.getInvitations).mockResolvedValue([...invitations, { ...invitations[0], id: "admin", role: "ADMIN" }]);
    render(<TeamScreen />);
    await screen.findByText("Lucas Gómez");
    expect(screen.queryByText("Profesionales")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Gestionar" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Revocar invitación" })).toHaveLength(1);
    manage("Lucas Gómez");
    expect(screen.queryByRole("radio")).toBeNull();
    expect(button("Revocar acceso")).toBeTruthy();
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).toBeNull();
    click("Invitar al equipo");
    expect(screen.getByRole("radio", { name: /Empleado/ })).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(1);
  });

  it("EMPLOYEE solo consulta miembros", async () => {
    mockAccess("EMPLOYEE", "org-1", "user-3", "COMMERCE");
    render(<TeamScreen />);
    await screen.findByText("Solo lectura");
    expect(screen.queryByText("Profesionales")).toBeNull();
    expect(screen.queryByText("Invitaciones")).toBeNull();
    expect(screen.queryByRole("button", { name: /Gestionar|Invitar/ })).toBeNull();
    expect(browserApi.getInvitations).not.toHaveBeenCalled();
  });

  it("excluye aceptadas, muestra fechas y conserva la cancelación observada tras refrescar", async () => {
    const item = invitations[0];
    vi.mocked(browserApi.getInvitations).mockResolvedValueOnce([
      item,
      { ...item, id: "expired", email: "expired@example.test", expiresAt: "2020-01-01T00:00:00Z" },
      { ...item, id: "cancelled", email: "cancelled@example.test", revokedAt: item.createdAt },
      { ...item, id: "accepted", email: "accepted@example.test", acceptedAt: item.createdAt },
    ]).mockResolvedValueOnce([]);
    render(<TeamScreen />);
    await screen.findByText("Pendiente");
    expect(screen.getByText("Vencida")).toBeTruthy();
    expect(screen.getByText("Cancelada")).toBeTruthy();
    expect(screen.getByText(/Venció el/)).toBeTruthy();
    expect(screen.queryByText("accepted@example.test")).toBeNull();
    click("Revocar invitación");
    expect(browserApi.revokeInvitation).not.toHaveBeenCalled();
    click("Sí, revocar invitación");
    await screen.findByText("Invitación revocada correctamente.");
    expect(browserApi.revokeInvitation).toHaveBeenCalledWith("org-1", item.id);
    expect(screen.getAllByText("Cancelada")).toHaveLength(2);
    expect(screen.queryByText("Pendiente")).toBeNull();
  });

  it("actualiza el vencimiento con el panel abierto y permite volver a invitar", async () => {
    vi.useFakeTimers();
    try {
      const expiresAt = new Date(Date.now() + 1000).toISOString();
      vi.mocked(browserApi.getInvitations).mockResolvedValue([{ ...invitations[0], expiresAt }]);
      render(<TeamScreen />);
      await act(async () => { await vi.advanceTimersByTimeAsync(1); });
      click("Invitar al equipo");
      fillEmail(invitations[0].email);
      await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
      expect(screen.getByText("Vencida")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Revocar invitación" })).toBeNull();
      await act(async () => { click("Enviar invitación"); });
      expect(browserApi.createInvitation).toHaveBeenCalledWith("org-1", { email: invitations[0].email, role: "EMPLOYEE" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("muestra carga, error, reintento y listas vacías", async () => {
    vi.mocked(browserApi.getMembers).mockRejectedValueOnce(new Error("Error")).mockResolvedValueOnce([]);
    vi.mocked(browserApi.getInvitations).mockResolvedValue([]);
    render(<TeamScreen />);
    expect(screen.getByRole("status").textContent).toContain("Cargando");
    await screen.findByRole("alert");
    click("Reintentar");
    await screen.findByText("Todavía no sumaste personas al equipo");
    expect(screen.getByText("No hay invitaciones registradas")).toBeTruthy();
  });

  it("descarta lecturas tardías al cambiar de organización", async () => {
    const pending = Promise.withResolvers<MemberDetailDTO[]>();
    vi.mocked(browserApi.getMembers).mockReturnValueOnce(pending.promise).mockResolvedValueOnce([members[0]]);
    const view = render(<TeamScreen />);
    await waitFor(() => expect(browserApi.getMembers).toHaveBeenCalledTimes(1));
    mockAccess("OWNER", "org-2");
    view.rerender(<TeamScreen />);
    await screen.findByText("Martín Silva");
    expect(vi.mocked(browserApi.getMembers).mock.calls[0][1]?.aborted).toBe(true);
    await act(async () => pending.resolve(members));
    expect(screen.queryByText("Lucas Gómez")).toBeNull();
  });

  it("cierra el panel y descarta el resultado de una mutación al cambiar de usuario", async () => {
    const pending = Promise.withResolvers<MemberDetailDTO>();
    vi.mocked(browserApi.removeMember).mockReturnValueOnce(pending.promise);
    const view = render(<TeamScreen />);
    await screen.findByText("Lucas Gómez");
    manage("Lucas Gómez");
    click("Revocar acceso");
    click("Sí, revocar acceso");
    mockAccess("OWNER", "org-1", "user-2");
    view.rerender(<TeamScreen />);
    expect(screen.queryByRole("dialog")).toBeNull();
    await screen.findByText("Sofía Romano");
    await act(async () => pending.resolve(members[2]));
    expect(screen.queryByText("Acceso revocado correctamente.")).toBeNull();
    expect(browserApi.getMembers).toHaveBeenCalledTimes(2);
  });
});
