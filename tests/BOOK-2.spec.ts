import { test, expect } from './fixtures';
import { BookingAPI } from './pom/BookingAPI';
import { BookingAPIError } from './pom/errors';
import { BookingData } from './interfaces/types';

// Sentinel ID confirmed safe during implementation: as of 2026-12-01 the live
// restful-booker demo's highest existing bookingid was 3614 (out of ~2497
// bookings), so 999999999 is well clear of any real/colliding ID (ADR-001).
const NON_EXISTENT_BOOKING_ID = 999999999;

test.describe('BOOK-2: Retrieve Booking Using Non-Existing Booking ID', () => {
  test('should return 404 with no booking data for a non-existent booking ID', async ({ apiRequest }) => {
    const bookingAPI = new BookingAPI(apiRequest);

    // Act: capture the expected failure explicitly rather than letting it
    // propagate as an unhandled exception that would mask the assertions (AC4)
    let caught: unknown;
    try {
      await bookingAPI.getBooking(NON_EXISTENT_BOOKING_ID);
    } catch (error) {
      caught = error;
    }

    // Assert: an exception was actually thrown (guards against a sentinel
    // collision silently returning 200 and passing the test incorrectly)
    expect(caught, 'expected getBooking() to throw for a non-existent ID').toBeInstanceOf(BookingAPIError);

    const bookingError = caught as BookingAPIError;

    // Assert: exact status code (AC2)
    expect(bookingError.status, 'response status should be 404').toBe(404);

    // Assert: no booking-shaped data present in the response body (AC3)
    // Observed live: restful-booker's 404 body is the plain non-JSON string
    // "Not Found", so parsedBody is undefined; the guard below also covers a
    // hypothetical JSON error body without assuming a specific schema.
    const body = bookingError.parsedBody as Record<string, unknown> | undefined;
    const bookingFields: (keyof BookingData)[] = [
      'firstname',
      'lastname',
      'totalprice',
      'depositpaid',
      'bookingdates',
      'additionalneeds'
    ];
    for (const field of bookingFields) {
      const value = body?.[field];
      expect(value, `response body should not contain a populated '${field}' field`).toBeUndefined();
    }
  });
});
