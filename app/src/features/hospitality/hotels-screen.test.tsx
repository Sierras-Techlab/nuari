/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HotelsScreen } from "./hotels-screen";
import type { HotelDTO } from "@/lib/api/contracts";

const api = vi.hoisted(() => ({
  preflight: vi.fn(), getHotels: vi.fn(), createHotel: vi.fn(), updateHotel: vi.fn(),
  createRoom: vi.fn(), updateRoom: vi.fn(), createRoomType: vi.fn(), updateRoomType: vi.fn(),
}));
vi.mock("@/features/access/access-provider", () => ({ useAccess: () => ({ preflight: api.preflight, snapshot: {
  activeOrganizationId: "org-1", memberships: [{ organization: { id: "org-1", name: "Nuari hotel", currency: "ARS" }, role: "OWNER" }],
} }) }));
vi.mock("@/lib/api/browser", () => ({
  getHotels: api.getHotels, createHotel: api.createHotel, updateHotel: api.updateHotel,
  createRoom: api.createRoom, updateRoom: api.updateRoom, createRoomType: api.createRoomType, updateRoomType: api.updateRoomType,
}));

const hotels: HotelDTO[] = [
  { id: "hotel-1", organizationId: "org-1", name: "Hotel Centro", timezone: "America/Argentina/Buenos_Aires", checkInTime: "15:00", checkOutTime: "10:00", published: true, archived: false, version: 1, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", roomTypes: [{ id: "type-1", hotelId: "hotel-1", name: "Doble", description: "", maxCapacity: 2, amenities: ["Wi-Fi"], baseRate: "78000", currency: "ARS", published: true, archived: false, version: 1, rooms: [{ id: "room-1", hotelId: "hotel-1", roomTypeId: "type-1", name: "101", status: "AVAILABLE", note: "", archived: false, version: 1 }] }] },
  { id: "hotel-2", organizationId: "org-1", name: "Posada del Parque", timezone: "America/Argentina/Cordoba", checkInTime: "14:00", checkOutTime: "11:00", published: false, archived: false, version: 1, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", roomTypes: [] },
];

describe("gestión de hoteles y habitaciones", () => {
  beforeEach(() => {
    api.preflight.mockResolvedValue(undefined);
    api.getHotels.mockResolvedValue(hotels);
    api.createHotel.mockResolvedValue(hotels[0]);
    api.updateHotel.mockResolvedValue(hotels[0]);
  });
  afterEach(() => { cleanup(); vi.resetAllMocks(); });

  it("permite cambiar de propiedad y conserva habitaciones separadas por hotel", async () => {
    render(<HotelsScreen />);
    expect(await screen.findByRole("heading", { name: "Hotel Centro" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hotel Centro" }));
    expect(await screen.findByRole("heading", { name: "Hotel Centro" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "101" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Marcar 101 fuera de servicio" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hoteles (2)" }));
    fireEvent.click(screen.getByRole("button", { name: "Posada del Parque" }));
    expect(await screen.findByRole("heading", { name: "Posada del Parque" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "101" })).toBeNull();
    expect(screen.getByText("Todavía no hay habitaciones")).toBeTruthy();
  });

  it("abre el alta de hotel y envía los datos al adaptador real", async () => {
    render(<HotelsScreen />);
    await screen.findByRole("heading", { name: "Hotel Centro" });
    fireEvent.click(screen.getByRole("button", { name: "Agregar hotel" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Hotel Norte" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(api.createHotel).toHaveBeenCalledWith("org-1", expect.objectContaining({ name: "Hotel Norte", timezone: "America/Argentina/Buenos_Aires", checkInTime: "15:00", checkOutTime: "10:00" })));
    expect(dialog).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByRole("status")).toHaveProperty("textContent", "Hotel creado");
  });

  it("mantiene el hotel abierto después de agregar una habitación o un tipo", async () => {
    render(<HotelsScreen />);
    await screen.findByRole("heading", { name: "Hotel Centro" });
    fireEvent.click(screen.getByRole("button", { name: "Hotel Centro" }));

    fireEvent.click(screen.getAllByRole("button", { name: "Agregar habitación" })[0]);
    fireEvent.change(screen.getByLabelText("Número o nombre"), { target: { value: "102" } });
    fireEvent.change(screen.getByLabelText("Tipo de habitación"), { target: { value: "type-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Hoteles (2)" })).toBeTruthy());

    fireEvent.click(screen.getByRole("tab", { name: /Tipos de habitación/ }));
    fireEvent.click(screen.getByRole("button", { name: "Agregar tipo" }));
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Familiar" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Hoteles (2)" })).toBeTruthy());
  });
});
