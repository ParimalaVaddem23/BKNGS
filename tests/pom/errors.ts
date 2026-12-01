/**
 * Thrown by BookingAPI methods on a non-success HTTP response.
 * Carries the HTTP status and the raw/parsed response body so callers
 * (e.g. negative-path tests) can assert on the failure details.
 */
export class BookingAPIError extends Error {
  readonly status: number;
  readonly rawBody: string;
  readonly parsedBody: unknown;

  constructor(message: string, status: number, rawBody: string, parsedBody: unknown) {
    super(message);
    this.name = 'BookingAPIError';
    this.status = status;
    this.rawBody = rawBody;
    this.parsedBody = parsedBody;
  }
}
