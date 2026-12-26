/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppNavigation } from "@/components/layout/app-navigation";
import { MobileNavigation } from "@/components/layout/mobile-navigation";
import { isBusinessRouteAllowed, sectionsFor } from "./business-experience";
import type { BusinessType } from "@/lib/api/contracts";

vi.mock("next/navigation", () => ({ usePathname: () => "/app" }));

describe("business workspace navigation", () => {
  afterEach(cleanup);

  it.each([
    ["SERVICES", ["Agenda", "Servicios", "Profesionales"], ["Reservas"]],
    ["HOSPITALITY", ["Hoteles"], ["Agenda", "Servicios", "Profesionales"]],
    ["COMMERCE", [], ["Agenda", "Servicios", "Profesionales", "Reservas"]],
  ] as Array<[BusinessType, string[], string[]]>)("shows the available sections for %s on desktop and mobile", (type, visible, hidden) => {
    const desktop = render(<AppNavigation businessType={type} />);
    for (const label of [...visible, "Inicio", "Clientes", "Caja", "Equipo", "Configuración"]) {
      expect(screen.getByRole("link", { name: label })).toBeTruthy();
    }
    for (const label of hidden) expect(screen.queryByRole("link", { name: label })).toBeNull();
    desktop.unmount();
    render(<MobileNavigation businessType={type} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir navegación" }));
    for (const label of visible) expect(screen.getByRole("link", { name: label })).toBeTruthy();
    for (const label of hidden) expect(screen.queryByRole("link", { name: label })).toBeNull();
  });

  it("allows common routes and rejects operations belonging to another business", () => {
    expect(sectionsFor("COMMERCE").operation).toEqual([]);
    for (const type of ["SERVICES", "HOSPITALITY", "COMMERCE"] as const) {
      expect(isBusinessRouteAllowed(type, "/app/clientes")).toBe(true);
      expect(isBusinessRouteAllowed(type, "/app/configuracion")).toBe(true);
    }
    expect(isBusinessRouteAllowed("HOSPITALITY", "/app/agenda")).toBe(false);
    expect(isBusinessRouteAllowed("COMMERCE", "/app/servicios")).toBe(false);
    expect(isBusinessRouteAllowed("SERVICES", "/app/reservas")).toBe(false);
    expect(isBusinessRouteAllowed("SERVICES", "/app/profesionales")).toBe(true);
    expect(isBusinessRouteAllowed("HOSPITALITY", "/app/reservas", "EMPLOYEE")).toBe(false);
  });

  it("hides hotel configuration from employees in desktop and mobile navigation", () => {
    const desktop = render(<AppNavigation businessType="HOSPITALITY" role="EMPLOYEE" />);
    expect(screen.queryByRole("link", { name: "Hoteles" })).toBeNull();
    desktop.unmount();
    render(<MobileNavigation businessType="HOSPITALITY" role="EMPLOYEE" />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir navegación" }));
    expect(screen.queryByRole("link", { name: "Hoteles" })).toBeNull();
  });
});
