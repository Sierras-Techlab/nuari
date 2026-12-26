import axios from "axios";
import { isApiErrorDTO, type ApiErrorDTO } from "./contracts";

export class ApiError extends Error {
  constructor(public readonly status: number, public readonly code: ApiErrorDTO["code"], message: string, public readonly fieldErrors?: ApiErrorDTO["fieldErrors"]) {
    super(message);
    this.name = "ApiError";
  }
}
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError<unknown>(error)) {
    const body = error.response?.data;
    if (isApiErrorDTO(body)) {
      const message = body.code === "CSRF_INVALID"
        ? "No pudimos verificar la solicitud. Recargá la página e intentá nuevamente."
        : body.message;
      return new ApiError(error.response?.status ?? 0, body.code, message, body.fieldErrors);
    }
    if (error.response) return new ApiError(error.response.status, "SERVICE_UNAVAILABLE", "No pudimos completar la solicitud. Intentá nuevamente.");
  }
  if (isApiErrorDTO(error)) return new ApiError(0, error.code, error.message, error.fieldErrors);
  return new ApiError(0, "SERVICE_UNAVAILABLE", "No pudimos conectar con Nuari. Reintentá para comprobar el resultado.");
}
