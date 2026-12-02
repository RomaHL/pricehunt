export type ValidationErrors = Readonly<Record<string, readonly string[]>>;

export interface ValidationProblem {
  readonly errors: ValidationErrors;
}

export class ApiValidationError extends Error {
  constructor(readonly errors: ValidationErrors) {
    super('The request is invalid.');
    this.name = 'ApiValidationError';
  }
}

export class HttpStatusError extends Error {
  constructor(readonly status: number) {
    super(`The request failed with HTTP status ${status}.`);
    this.name = 'HttpStatusError';
  }
}
