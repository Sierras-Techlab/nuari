import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";
import { ApiError, toApiError } from "./errors";

function httpError(data: unknown, status = 403): AxiosError {
  return new AxiosError(`Request failed with status code ${status}`, "ERR_BAD_REQUEST", undefined, undefined, {
    data, status, statusText: "Forbidden", headers: {}, config: { headers: new AxiosHeaders() },
  });
}

describe("API errors", () => {
  it("uses the API code and a helpful message for a CSRF rejection", () => {
    const failure = toApiError(httpError({ code: "CSRF_INVALID", message: "La solicitud no pudo verificarse." }));
    expect(failure).toMatchObject({ status: 403, code: "CSRF_INVALID", message: "No pudimos verificar la solicitud. Recargá la página e intentá nuevamente." });
  });

  it("preserves validated API field errors", () => {
    const failure = toApiError(httpError({ code: "VALIDATION_ERROR", message: "Revisá los campos", fieldErrors: { email: ["Email inválido"] } }, 400));
    expect(failure).toMatchObject({ status: 400, code: "VALIDATION_ERROR", message: "Revisá los campos", fieldErrors: { email: ["Email inválido"] } });
  });

  it("hides transport messages for unexpected responses and network errors", () => {
    const failure = toApiError(httpError("<html>Forbidden</html>"));
    expect(failure).toMatchObject({ status: 403, code: "SERVICE_UNAVAILABLE" });
    expect(failure.message).not.toContain("Request failed");
    expect(toApiError(new AxiosError("Network Error", "ERR_NETWORK")).message).not.toContain("Network Error");
    expect(toApiError(new Error("private detail"))).toBeInstanceOf(ApiError);
    expect(toApiError(new Error("private detail")).message).not.toContain("private detail");
  });
});
