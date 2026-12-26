import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { performance } from "node:perf_hooks";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";

// Synthetic API, fixed latency and a warmed Next.js development server.
const apiPort = 3198;
const webPort = 3199;
const origin = `http://127.0.0.1:${webPort}`;
const organizationId = "30000000-0000-4000-8000-000000000001";
const date = "2026-10-12T00:00:00.000Z";
const organization = { id: organizationId, name: "Estudio", slug: "estudio", businessType: "SERVICES", timezone: "America/Argentina/Buenos_Aires", currency: "ARS", createdAt: date, updatedAt: date };
const membership = { id: "membership", organizationId, role: "OWNER", status: "ACTIVE" };
const snapshot = { user: { id: "user", name: "Juan", email: "juan@example.test", emailVerifiedAt: date }, memberships: [{ id: membership.id, role: membership.role, organization }], activeOrganizationId: organizationId, access: { businessAllowed: true, reason: "TRIAL_ACTIVE", validUntil: null, canManageSubscription: true }, onboarding: { canCreateOrganization: false, reason: "HAS_MEMBERSHIP" } };
const sessions = new Map();
const businessTypes = ["SERVICES", "HOSPITALITY", "COMMERCE"];
const organizations = businessTypes.map((businessType, index) => ({ ...organization, id: organizationId.slice(0, -1) + (index + 1), name: ["Estudio", "Alojamiento", "Tienda"][index], businessType }));
sessions.set("v", { ...snapshot, memberships: organizations.map((org, index) => ({ id: `membership-${index}`, role: "OWNER", organization: org })) });
const service = { id: "service", organizationId, name: "Corte", description: "Corte clásico", durationMinutes: 40, pricingType: "FIXED", price: "12500.00", currency: "ARS", categoryId: null, active: true, publicBookable: false, sortOrder: 0, staffSelectionMode: "CUSTOMER_CHOICE", modality: "IN_PERSON", version: 1, createdAt: date, updatedAt: date };
const staff = { id: "staff", organizationId, name: "Mara", active: true, version: 1, createdAt: date, updatedAt: date };
const pageInfo = { limit: 100, offset: 0, hasMore: false, nextOffset: null, windowLimitReached: false };
let requests = [];
const server = createServer(async (request, response) => {
  const path = new URL(request.url, `http://127.0.0.1:${apiPort}`).pathname;
  requests.push(path.replace(`/organizations/${organizationId}`, "/organizations/:id"));
  const session = /nuari_session=([a-z])/.exec(request.headers.cookie ?? "")?.[1] ?? "a";
  if (session !== "a" && !sessions.has(session)) {
    sessions.set(session, { ...snapshot, memberships: [], activeOrganizationId: null, access: null, onboarding: { canCreateOrganization: true, reason: "ELIGIBLE" } });
  }
  let current = sessions.get(session) ?? snapshot;
  let input = {};
  if (request.method === "POST") {
    let body = "";
    for await (const chunk of request) body += chunk;
    if (body) input = JSON.parse(body);
  }
  let body;
  if (path === "/api/auth/me") body = current;
  else if (path === "/api/auth/csrf") body = { csrfToken: "synthetic-csrf" };
  else if (path === "/api/auth/active-organization" && request.method === "POST") {
    current = { ...current, activeOrganizationId: input.organizationId };
    sessions.set(session, current); body = current;
  } else if (path === "/api/organizations" && request.method === "POST") {
    const created = { ...organization, ...input, id: `organization-${session}` };
    current = { ...snapshot, memberships: [{ id: "membership", role: "OWNER", organization: created }], activeOrganizationId: created.id };
    sessions.set(session, current); body = { organization: created, membership };
  }
  else if (path.endsWith("/scheduling/settings")) body = { slotStepMinutes: 15, publicBookingEnabled: false, version: 1 };
  else if (path.endsWith("/scheduling/calendars")) body = [{ id: "calendar", organizationId, kind: "BUSINESS", staffMemberId: null, version: 1, weeklyWindows: [], dayOverrides: [], timeOff: [] }];
  else if (path.endsWith("/appointments")) body = { items: [], pageInfo, timeZone: organization.timezone };
  else if (path.endsWith("/service-categories") || path.endsWith("/staff") && path.includes("/services/")) body = { items: [], pageInfo };
  else if (path.endsWith("/services/service")) body = service;
  else if (path.endsWith("/services")) body = { items: [service], pageInfo };
  else if (path.endsWith("/staff")) body = { items: [staff], pageInfo };
  else if (path === `/api/organizations/${organizationId}`) body = { organization, membership };
  else if (path.endsWith("/workspace")) body = { organization, membership, access: snapshot.access, evaluatedAt: date };
  else if (path.endsWith("/customers")) body = { items: [], pageInfo };
  else { response.writeHead(404); response.end(); return; }
  setTimeout(() => { response.writeHead(200, { "Content-Type": "application/json" }); response.end(JSON.stringify(body)); }, 100);
});

await new Promise((resolve) => server.listen(apiPort, "127.0.0.1", resolve));
const appRoot = fileURLToPath(new URL("..", import.meta.url));
const temporaryRoot = await mkdtemp(join(appRoot, ".task14-"));
const isolatedApp = join(temporaryRoot, "app");
await cp(join(appRoot, "src"), join(isolatedApp, "src"), { recursive: true });
for (const file of ["package.json", "tsconfig.json", "next.config.ts", "postcss.config.mjs", "next-env.d.ts"]) {
  await cp(join(appRoot, file), join(isolatedApp, file));
}
const configPath = join(isolatedApp, "next.config.ts");
await writeFile(configPath, (await readFile(configPath, "utf8")).replace('path.resolve(__dirname, "..")', 'path.resolve(__dirname, "../..")'));
const next = spawn(process.execPath, [join(appRoot, "node_modules/next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", String(webPort)], {
  cwd: isolatedApp,
  env: { ...process.env, NODE_ENV: "development", API_INTERNAL_URL: `http://127.0.0.1:${apiPort}`, NEXT_PUBLIC_API_URL: "/api", NUARI_SESSION_COOKIE_NAME: "nuari_session" },
  stdio: "ignore",
});
let browser;
try {
  for (let attempt = 0; ; attempt++) {
    try { await fetch(`${origin}/api/auth/me`); break; }
    catch { if (attempt > 120 || next.exitCode !== null) throw new Error("Next.js did not start"); }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext();
  await context.addCookies([{ name: "nuari_session", value: "a".repeat(43), url: origin }]);
  const page = await context.newPage();
  const scenarios = [
    ["Agenda", "/app/agenda", () => page.waitForFunction(() => Array.from(document.querySelectorAll("button")).some((button) => button.textContent.includes("Nuevo turno") && !button.disabled))],
    ["Servicios", "/app/servicios", () => page.getByRole("button", { name: /Corte/ }).waitFor()],
    ["Profesionales", "/app/profesionales", () => page.getByRole("button", { name: /Mara/ }).waitFor()],
    ["Clientes", "/app/clientes", () => page.getByLabel("Buscar clientes").waitFor()],
  ];
  for (const [, path, ready] of scenarios) { await page.goto(origin + path); await ready(); await page.waitForTimeout(500); }
  for (const [name, path, ready] of scenarios) {
    requests = [];
    const start = performance.now();
    await page.goto(origin + path);
    await ready();
    const elapsed = Math.round(performance.now() - start);
    await page.waitForTimeout(500);
    console.log(JSON.stringify({ scenario: name, ms: elapsed, requests }));
    if (name === "Servicios") {
      requests = [];
      const detailStart = performance.now();
      await page.getByRole("button", { name: /Corte/ }).click();
      await page.getByRole("button", { name: "Publicar servicio" }).waitFor();
      const detailMs = Math.round(performance.now() - detailStart);
      await page.waitForTimeout(500);
      console.log(JSON.stringify({ scenario: "Ficha de servicio", ms: detailMs, requests }));
    }
    if (name === "Agenda") {
      requests = [];
      const dateStart = performance.now();
      await Promise.all([
        page.waitForResponse((response) => response.url().includes("/appointments?") && response.request().method() === "GET"),
        page.getByRole("button", { name: "Día siguiente" }).click(),
      ]);
      await page.getByText("No hay reservas para este período.").waitFor();
      const dateMs = Math.round(performance.now() - dateStart);
      await page.waitForTimeout(500);
      console.log(JSON.stringify({ scenario: "Cambio de fecha", ms: dateMs, requests }));
    }
  }

  for (const mobile of [false, true]) {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    for (const [index, type] of businessTypes.entries()) {
      const verification = await browser.newContext({ viewport });
      const session = ["b", "c", "d", "e", "f", "g"][index + (mobile ? 3 : 0)];
      await verification.addCookies([{ name: "nuari_session", value: session.repeat(43), url: origin }]);
      const screen = await verification.newPage();
      try {
        await screen.goto(origin + "/onboarding");
        await screen.getByLabel("Nombre del negocio").fill(organizations[index].name);
        await screen.getByRole("button", { name: "Continuar" }).click();
        await screen.getByText(["Servicios", "Hotelería y turismo", "Comercio"][index], { exact: true }).click();
        await screen.getByRole("button", { name: "Continuar" }).click();
        await screen.getByText(type === "HOSPITALITY" ? "Turismo" : "Pro", { exact: true }).click();
        await screen.getByRole("button", { name: "Continuar" }).click();
        await screen.getByRole("button", { name: "Entrar a mi espacio" }).click();
        await expect(screen).toHaveURL(/\/app$/);
        await expect(screen.getByRole("heading", { name: `Inicio de ${organizations[index].name}` })).toBeVisible();
        if (mobile) await screen.getByRole("button", { name: "Abrir navegación" }).click();
        const navigation = screen.getByRole("navigation", { name: "Navegación de la aplicación" });
        await expect(navigation.getByRole("link", { name: "Clientes" })).toBeVisible();
        if (type === "SERVICES") await expect(navigation.getByRole("link", { name: "Agenda" })).toBeVisible();
        else await expect(navigation.getByRole("link", { name: "Agenda" })).toHaveCount(0);
        if (type === "HOSPITALITY") await expect(navigation.getByRole("link", { name: "Reservas" })).toBeVisible();
        if (type !== "SERVICES") {
          await screen.goto(origin + "/app/agenda");
          await expect(screen).toHaveURL(/\/app$/);
          await expect(screen.getByRole("heading", { name: `Inicio de ${organizations[index].name}` })).toBeVisible();
        }
      } finally { await verification.close(); }
    }
  }

  const switching = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await switching.addCookies([{ name: "nuari_session", value: "v".repeat(43), url: origin }]);
  const switchPage = await switching.newPage();
  try {
    await switchPage.goto(origin + "/app/agenda");
    await switchPage.getByLabel("Negocio activo").selectOption(organizations[1].id);
    await expect(switchPage).toHaveURL(/\/app$/);
    await expect(switchPage.getByRole("heading", { name: "Inicio de Alojamiento" })).toBeVisible();
    await switchPage.getByLabel("Negocio activo").selectOption(organizations[2].id);
    await expect(switchPage.getByRole("heading", { name: "Inicio de Tienda" })).toBeVisible();
    await switchPage.getByLabel("Negocio activo").selectOption(organizations[0].id);
    await expect(switchPage.getByRole("heading", { name: "Inicio de Estudio" })).toBeVisible();
    await switchPage.goto(origin + "/app/profesionales");
    const trigger = switchPage.getByRole("button", { name: "Nuevo profesional" });
    await trigger.focus();
    await switchPage.keyboard.press("Enter");
    await expect(switchPage.getByRole("dialog")).toBeVisible();
    await switchPage.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  } finally { await switching.close(); }

  const mobileWork = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await mobileWork.addCookies([{ name: "nuari_session", value: "a".repeat(43), url: origin }]);
  const mobilePage = await mobileWork.newPage();
  try {
    for (const [path, action] of [["/app/agenda", "Nuevo turno"], ["/app/servicios", "Nuevo servicio"], ["/app/profesionales", "Nuevo profesional"]]) {
      await mobilePage.goto(origin + path);
      const trigger = mobilePage.getByRole("button", { name: action, exact: true });
      await expect(trigger).toBeEnabled();
      const fits = await mobilePage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      expect(fits).toBe(true);
      await trigger.click();
      await expect(mobilePage.getByRole("dialog")).toBeVisible();
      await mobilePage.keyboard.press("Escape");
      await expect(mobilePage.getByRole("dialog")).toHaveCount(0);
    }
  } finally { await mobileWork.close(); }
  console.log("Verificación Playwright con API sintética PASS: onboarding, rutas por rubro, cambio de organización, pantallas móviles y teclado.");
} finally {
  await browser?.close();
  next.kill();
  if (next.exitCode === null) await once(next, "exit");
  server.close();
  if (resolve(temporaryRoot).startsWith(resolve(appRoot, ".task14-"))) {
    await rm(temporaryRoot, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}
