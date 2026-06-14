export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "HttpError";
  }
}

export const NotFound = (detail = "Not found") => new HttpError(404, detail);
export const Conflict = (detail: string) => new HttpError(409, detail);
export const Unauthorized = (detail = "Not authenticated") => new HttpError(401, detail);
export const Forbidden = (detail = "Forbidden") => new HttpError(403, detail);
export const BadRequest = (detail: string) => new HttpError(400, detail);
