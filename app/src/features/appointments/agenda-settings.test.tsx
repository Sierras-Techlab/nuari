/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { AgendaSettings } from "./agenda-settings";
import type { AgendaSetup } from "./agenda-data";

const api = vi.hoisted(() => ({
  preflight: vi.fn(), createStaffCalendar: vi.fn(), getBookingCalendars: vi.fn(),
  getSchedulingSettings: vi.fn(), replaceDayOverride: vi.fn(), replaceWeeklyWindows: vi.fn(), updateSchedulingSettings: vi.fn(),
}));
vi.mock("@/features/access/access-provider", () => ({ useAccess: () => ({ preflight: api.preflight }) }));
vi.mock("@/lib/api/browser", () => ({
  createStaffCalendar: api.createStaffCalendar, getBookingCalendars: api.getBookingCalendars,
  getSchedulingSettings: api.getSchedulingSettings, replaceWeeklyWindows: api.replaceWeeklyWindows,
  replaceDayOverride: api.replaceDayOverride,
  updateSchedulingSettings: api.updateSchedulingSettings,
}));
const calendar = { id: "business", organizationId: "org", kind: "BUSINESS" as const, staffMemberId: null, version: 1, weeklyWindows: [], dayOverrides: [], timeOff: [] };
const setup: AgendaSetup = { services: [], staff: [], calendars: [calendar], slotStepMinutes: 15, timeZone: "America/Argentina/Buenos_Aires", publicBookingEnabled: false, settingsVersion: 1, slug: "negocio" };

describe("configuración semanal", () => {
  beforeEach(() => { api.preflight.mockResolvedValue(undefined); });
  afterEach(() => { cleanup(); vi.resetAllMocks(); });
  it("links the published booking flow to the business page", () => {
    render(<AgendaSettings organizationId="org" setup={{ ...setup, publicBookingEnabled: true }} onChanged={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Abrir turnero público" }).getAttribute("href")).toBe("/negocio");
  });
  it("retains the draft through a conflict and reloads the current version for an explicit save", async () => {
    api.replaceWeeklyWindows.mockRejectedValueOnce(new ApiError(412, "VERSION_MISMATCH", "El calendario cambió."))
      .mockResolvedValueOnce({ version: 3 });
    api.getBookingCalendars.mockResolvedValue([{ ...calendar, version: 2 }]);
    const changed = vi.fn();
    render(<AgendaSettings organizationId="org" setup={setup} onChanged={changed} />);
    fireEvent.click(screen.getByRole("button", { name: "Agregar horario Lunes" }));
    fireEvent.change(screen.getByLabelText("Inicio Lunes 1"), { target: { value: "10:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar horarios" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", expect.stringContaining("Conservamos tu borrador"));
    fireEvent.click(screen.getByRole("button", { name: "Consultar versión actual" }));
    await screen.findByText(/Versión actualizada/);
    expect((screen.getByLabelText("Inicio Lunes 1") as HTMLInputElement).value).toBe("10:00");
    fireEvent.click(screen.getByRole("button", { name: "Guardar horarios" }));
    await waitFor(() => expect(api.replaceWeeklyWindows).toHaveBeenLastCalledWith("org", "business", [{ weekday: 1, startMinute: 600, endMinute: 1020 }], 2));
    expect(changed).toHaveBeenCalledOnce();
  });
  it("preserves input when a booking prevents a change and exposes publication errors", async () => {
    api.replaceWeeklyWindows.mockRejectedValue(new ApiError(409, "SCHEDULE_HAS_BOOKINGS", "El cambio afecta reservas futuras."));
    api.updateSchedulingSettings.mockRejectedValue(new ApiError(409, "PUBLICATION_CONFIGURATION_REQUIRED", "Publicá un servicio activo."));
    render(<AgendaSettings organizationId="org" setup={setup} onChanged={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Agregar horario Martes" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar horarios" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "El cambio afecta reservas futuras.");
    expect(screen.getByLabelText("Inicio Martes 1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Habilitar turnero" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Publicá un servicio activo.");
    expect(api.updateSchedulingSettings).toHaveBeenCalledWith("org", { publicBookingEnabled: true }, 1);
  });
  it("saves a dated closure using the BUSINESS calendar version", async () => {
    api.replaceDayOverride.mockResolvedValue({ version: 2 });
    render(<AgendaSettings organizationId="org" setup={setup} onChanged={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Fecha local"), { target: { value: "2027-01-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar excepción" }));
    await waitFor(() => expect(api.replaceDayOverride).toHaveBeenCalledWith("org", "business", "2027-01-02", [], 1));
    expect(await screen.findByRole("status")).toHaveProperty("textContent", "Cierre especial guardado.");
  });
});
