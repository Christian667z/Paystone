export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;
  code?: string;

  constructor(message: string, status = 400, fieldErrors?: Record<string, string>, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
  }
}
