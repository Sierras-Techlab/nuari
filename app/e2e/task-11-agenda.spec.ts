import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { cleanupRun, takeVerificationLink } from "./test-support";

// Management links carry a private fragment. Never retain browser artifacts for this flow.
test.use({ trace: "off", screenshot: "off", video: "off" });
test.setTimeout(120_000);

async function registerBusiness(page: Page, runId: string) {
  const email = `e2e-${runId}@example.test`;
  await page.goto("/register");
  await page.getByLabel("Nombre", { exact: true }).fill("Agenda");
  await page.getByLabel("Apellido", { exact: true }).fill("Prueba");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill("Nuari E2E password 2026!");
  await page.getByLabel(/Acepto los/).check();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page).toHaveURL(/\/verify-email\?registered=1$/);
  await page.goto(await takeVerificationLink(email));
  await page.getByRole("button", { name: "Confirmar verificación" }).click();
  await page.getByRole("link", { name: "Continuar a Nuari" }).click();
  await page.getByLabel("Nombre del negocio").fill(`Agenda ${runId.slice(0, 8)}`);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByText("Servicios", { exact: true }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByText("Pro", { exact: true }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Entrar a mi espacio" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

function tomorrow() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => today.find(item => item.type === type)!.value;
  const date = new Date(`${part("year")}-${part("month")}-${part("day")}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return { date: date.toISOString().slice(0, 10), weekday: date.getUTCDay() || 7 };
}

test("una organización nueva configura Agenda, recupera un alta y publica para visitantes", async ({ page, browser }) => {
  page.setDefaultTimeout(15_000);
  page.setDefaultNavigationTimeout(25_000);
  const runId = randomUUID();
  const { date, weekday } = tomorrow();
  const day = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"][weekday - 1]!;
  try {
    await registerBusiness(page, runId);
    await page.goto("/app/agenda");
    await page.getByRole("button", { name: "Configurar agenda" }).click();
    await page.getByRole("button", { name: `Agregar horario ${day}` }).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Guardar horarios" }).click();
    await expect(page.getByText("Horarios semanales guardados")).toBeVisible();

    await page.goto("/app/clientes");
    await page.getByRole("button", { name: "Nuevo cliente" }).click();
    await page.getByLabel("Nombre", { exact: true }).fill("Cliente interno");
    await page.getByRole("button", { name: "Agregar cliente" }).click();
    await expect(page.getByText("Cliente agregado")).toBeVisible();
    await page.goto("/app/servicios");
    await page.getByRole("button", { name: "Nuevo servicio" }).click();
    await page.getByLabel("Nombre", { exact: true }).fill("Consulta libre");
    await page.getByLabel("Duración en minutos").fill("30");
    await page.getByLabel("Asignación profesional").selectOption("NO_ASSIGNMENT");
    await page.getByRole("button", { name: "Agregar servicio" }).click();
    await page.getByRole("button", { name: "Publicar servicio" }).click();
    await expect(page.getByText("Servicio publicado para reservas")).toBeVisible();

    await page.goto("/app/profesionales");
    await page.getByRole("button", { name: "Nuevo profesional" }).click();
    await page.getByLabel("Nombre", { exact: true }).fill("Profesional de prueba");
    await page.getByRole("button", { name: "Agregar profesional" }).click();
    await expect(page.getByText("Profesional agregado")).toBeVisible();
    await page.goto("/app/servicios");
    await page.getByRole("button", { name: "Nuevo servicio" }).click();
    await page.getByLabel("Nombre", { exact: true }).fill("Consulta con profesional");
    await page.getByLabel("Asignación profesional").selectOption("CUSTOMER_CHOICE");
    await page.getByRole("button", { name: "Agregar servicio" }).click();
    await page.getByRole("button", { name: "Gestionar habilitaciones" }).click();
    await page.getByLabel("Profesional para habilitar").selectOption({ label: "Profesional de prueba" });
    await page.getByRole("button", { name: "Habilitar profesional" }).click();
    await expect(page.getByText("Profesional habilitado para el servicio")).toBeVisible();

    await page.goto("/app/agenda");
    await page.getByRole("button", { name: "Configurar agenda" }).click();
    await page.getByLabel("Profesional sin calendario").selectOption({ label: "Profesional de prueba" });
    await page.getByRole("button", { name: "Crear calendario" }).click();
    await expect(page.getByText("Calendario del profesional creado.")).toBeVisible();
    await page.getByRole("button", { name: `Agregar horario ${day}` }).click();
    await page.getByRole("button", { name: "Guardar horarios" }).click();
    await expect(page.getByText("Horarios semanales guardados")).toBeVisible();
    await page.getByRole("button", { name: "Habilitar turnero" }).click();
    await expect(page.getByText("Turnero público habilitado.")).toBeVisible();
    const publicPath = await page.getByRole("link", { name: "Abrir turnero público" }).getAttribute("href");
    expect(publicPath).toBe("/agenda-" + runId.slice(0, 8));

    await page.getByLabel("Fecha de agenda").fill(date);
    const newAppointment = page.getByRole("button", { name: "Nuevo turno" });
    await expect(newAppointment).toBeEnabled();
    await newAppointment.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByLabel("Buscar cliente").fill("Cliente interno");
    await page.getByRole("dialog").getByRole("button", { name: /Cliente interno/ }).click();
    await page.getByLabel("Servicio", { exact: true }).selectOption({ label: "Consulta libre · 30 min" });
    await page.getByRole("radio", { name: "09:00" }).click();
    let first = true;
    await page.route("**/api/organizations/*/appointments", async route => {
      if (first && route.request().method() === "POST") {
        first = false;
        await route.fetch();
        await route.abort("failed");
      } else await route.continue();
    });
    await page.getByRole("button", { name: "Confirmar reserva" }).click();
    await expect(page.getByText(/No pudimos confirmar el resultado/)).toBeVisible();
    await page.getByRole("button", { name: "Confirmar reserva" }).click();
    await expect(page.getByText("Turno creado correctamente")).toBeVisible();
    await page.unroute("**/api/organizations/*/appointments");
    await page.reload();
    await expect(page.getByRole("button", { name: "Nuevo turno" })).toBeEnabled();
    await page.getByLabel("Fecha de agenda").fill(date);
    await expect(page.getByRole("button", { name: "Ver reserva de Cliente interno" }).first()).toBeVisible();

    await expect(newAppointment).toBeEnabled();
    await newAppointment.focus();
    await newAppointment.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByLabel("Buscar cliente").fill("Cliente interno");
    await page.getByRole("dialog").getByRole("button", { name: /Cliente interno/ }).click();
    await page.getByLabel("Servicio", { exact: true }).selectOption({ label: "Consulta con profesional · 40 min" });
    await page.getByLabel("Profesional", { exact: true }).selectOption({ label: "Profesional de prueba" });
    await page.getByRole("radio", { name: "09:00" }).click();
    await page.getByRole("button", { name: "Confirmar reserva" }).click();
    await expect(page.getByText("Turno creado correctamente")).toBeVisible();

    const mobile = await browser.newContext({ baseURL: new URL(page.url()).origin, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    try {
      const visitor = await mobile.newPage();
      await visitor.goto("/reservar" + publicPath);
      await expect(visitor).toHaveURL(publicPath!);
      await visitor.getByRole("button", { name: "Elegir servicio Consulta libre" }).focus();
      await visitor.keyboard.press("Enter");
      const label = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
      let dayButton = visitor.getByRole("button", { name: `Elegir ${label}` });
      if (!(await dayButton.count())) {
        await visitor.getByRole("button", { name: "Semana siguiente" }).click();
        dayButton = visitor.getByRole("button", { name: `Elegir ${label}` });
      }
      await dayButton.click();
      await visitor.getByRole("radio").first().click();
      await visitor.getByRole("button", { name: "Continuar" }).click();
      await visitor.getByLabel("Nombre completo").fill("Visitante sintético");
      await visitor.getByLabel(/Correo electrónico/).fill(`visitor-${runId}@example.test`);
      await visitor.getByRole("button", { name: "Confirmar reserva" }).click();
      const manage = visitor.getByRole("link", { name: "Gestionar reserva" });
      await expect(manage).toBeVisible();
      const href = await manage.getAttribute("href");
      expect(href?.startsWith(publicPath + "/gestionar#")).toBe(true);
      await manage.click();
      await expect(visitor.getByRole("button", { name: "Reprogramar reserva" })).toBeVisible();

      await page.goto("/app/servicios");
      await page.getByRole("button", { name: /Consulta libre/ }).click();
      await page.getByRole("button", { name: "Despublicar servicio" }).click();
      await expect(page.getByText("Servicio despublicado")).toBeVisible();
      await visitor.goto("about:blank");
      await visitor.goto("/reservar" + href);
      await expect(visitor).toHaveURL(publicPath + "/gestionar");
      await expect(visitor.getByRole("button", { name: "Cancelar reserva" })).toBeVisible();
      await expect(visitor.getByRole("button", { name: "Reprogramar reserva" })).toHaveCount(0);
      await visitor.getByRole("button", { name: "Cancelar reserva" }).click();
      await visitor.getByRole("button", { name: "Sí, cancelar reserva" }).click();
      await expect(visitor.getByRole("heading", { name: "Reserva cancelada" })).toBeVisible();
      await visitor.goto(publicPath!);
      await expect(visitor.getByRole("heading", { name: "Agenda " + runId.slice(0, 8) })).toBeVisible();
      await expect(visitor.getByRole("button", { name: "Elegir servicio Consulta libre" })).toHaveCount(0);
    } finally { await mobile.close(); }
  } finally { await cleanupRun(runId); }
});
