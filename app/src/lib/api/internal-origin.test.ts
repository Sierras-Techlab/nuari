import fs from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getInternalApiOrigin } from "./internal-origin";

describe("getInternalApiOrigin", () => {
  afterEach(() => vi.restoreAllMocks());

  it("resolves the current loopback port on every request", () => {
    vi.spyOn(fs, "readFileSync")
      .mockReturnValueOnce(`${process.pid}:41234`)
      .mockReturnValueOnce(`${process.pid}:45123`);
    expect(getInternalApiOrigin({ NODE_ENV: "development" })).toBe("http://127.0.0.1:41234");
    expect(getInternalApiOrigin({ NODE_ENV: "development" })).toBe("http://127.0.0.1:45123");
  });

  it("rejects an invalid port or a stale process", () => {
    vi.spyOn(fs, "readFileSync").mockReturnValueOnce("1:65536").mockReturnValueOnce("1:41234");
    expect(() => getInternalApiOrigin({ NODE_ENV: "development" })).toThrow("Invalid local API port");
    vi.spyOn(process, "kill").mockImplementationOnce(() => { throw new Error("ESRCH"); });
    expect(() => getInternalApiOrigin({ NODE_ENV: "development" })).toThrow("ESRCH");
  });

  it("respects explicit development configuration", () => {
    expect(getInternalApiOrigin({ NODE_ENV: "development", API_INTERNAL_URL: "http://localhost:3001" })).toBe("http://localhost:3001");
  });

  it("accepts HTTPS production origins and local loopback for build/start tests", () => {
    expect(getInternalApiOrigin({ NODE_ENV: "production", API_INTERNAL_URL: "https://api.internal.nuari.app" })).toBe("https://api.internal.nuari.app");
    expect(getInternalApiOrigin({ NODE_ENV: "production", API_INTERNAL_URL: "http://127.0.0.1:3001" })).toBe("http://127.0.0.1:3001");
    for (const API_INTERNAL_URL of ["http://api.internal.nuari.app", "https://api.internal.nuari.app/path", "https://user:secret@api.internal.nuari.app"]) {
      expect(() => getInternalApiOrigin({ NODE_ENV: "production", API_INTERNAL_URL })).toThrow("exact HTTP(S) origin");
    }
  });

  it("rejects a missing production origin", () => {
    expect(() => getInternalApiOrigin({ NODE_ENV: "production" })).toThrow("required in production");
  });
});
