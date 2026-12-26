import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PublicBusinessPage } from "./public-business-page";

vi.mock("@/lib/api/internal-origin", () => ({ getInternalApiOrigin: () => "http://127.0.0.1:3001" }));

vi.mock("@/features/public-booking/public-booking-screen", () => ({
  PublicBookingScreen: ({ slug }: { slug: string }) => <div>Turnero de {slug}</div>,
}));

describe("Página pública del negocio", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["COMMERCE", "Comercio"],
    ["HOSPITALITY", "Alojamiento"],
    ["SERVICES", "Servicios"],
  ])("muestra la identidad de %s sin turnero", async (businessType, label) => {
    const fetchPage = vi.fn().mockResolvedValue(Response.json({
      name: "Casa Sur", slug: "casa-sur", businessType, bookingAvailable: false,
      phone: "+54 351 555 0101", email: "hola@casasur.test", website: "https://casasur.test",
      location: { address: "Av. Central 123", city: "Córdoba", country: "AR" },
      hours: { timeZone: "America/Argentina/Buenos_Aires", weekly: [{ weekday: 1, startMinute: 540, endMinute: 1020 }], exceptions: [{ date: "2027-01-02", windows: [] }] },
      appearance: { primaryColor: "#365E59", accentColor: "#438C78", background: "solid", cover: "generated", coverX: 50, coverY: 50 },
    }));
    vi.stubGlobal("fetch", fetchPage);
    const html = renderToStaticMarkup(await PublicBusinessPage({ slug: "casa-sur" }));
    expect(html).toContain("Casa Sur");
    expect(html).toContain(label);
    expect(html).toContain("Información práctica");
    expect(html).toContain("Av. Central 123");
    expect(html).toContain("Abrir en el mapa");
    expect(html).toContain("Copiar enlace público");
    expect(html).toContain("Horarios de atención");
    expect(html).toContain("America/Argentina/Buenos_Aires");
    expect(html).toContain("09:00–17:00");
    expect(html).toContain("Cerrado");
    expect(html).toContain("Fechas especiales");
    expect(html).toContain("Ver semana");
    expect(html).toContain("bg-[#F8FAF9]");
    expect(html).toContain("<details");
    expect(html).not.toContain("<details open");
    expect(html).not.toContain("Turnero");
    expect(fetchPage).toHaveBeenCalledWith(expect.stringContaining("/api/public/organizations/casa-sur"), expect.objectContaining({ cache: "no-store" }));
  });

  it("muestra el turnero de Servicios cuando está publicado", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ name: "Estudio", businessType: "SERVICES", bookingAvailable: true })));
    expect(renderToStaticMarkup(await PublicBusinessPage({ slug: "estudio" }))).toContain("Turnero de estudio");
  });
});
