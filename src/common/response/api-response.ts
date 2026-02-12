/**
 * Standard API response envelope used across ALL modules.
 *
 * Usage:
 *   return ApiResponse.success(data, 'Fetched successfully');
 *   return ApiResponse.created(data, 'Created successfully');
 *   // Errors are thrown via NestJS exceptions; the global filter formats them.
 */
export class ApiResponse<T = unknown> {
  readonly success: boolean;
  readonly statusCode: number;
  readonly message: string;
  readonly data: T | null;
  readonly timestamp: string;

  private constructor(
    success: boolean,
    statusCode: number,
    message: string,
    data: T | null = null,
  ) {
    this.success = success;
    this.statusCode = statusCode;
    this.message = message;
    this.data = data;
    this.timestamp = new Date().toISOString();
  }

  // ── 200 OK ──────────────────────────────────────────────────────────────────
  static success<T>(data: T, message = 'Success'): ApiResponse<T> {
    return new ApiResponse(true, 200, message, data);
  }

  // ── 201 Created ─────────────────────────────────────────────────────────────
  static created<T>(data: T, message = 'Created successfully'): ApiResponse<T> {
    return new ApiResponse(true, 201, message, data);
  }

  // ── 200 with no data (e.g. delete) ──────────────────────────────────────────
  static ok(message = 'Operation successful'): ApiResponse<null> {
    return new ApiResponse(true, 200, message, null);
  }

  // ── Paginated response ───────────────────────────────────────────────────────
  static paginated<T>(
    items: T[],
    total: number,
    page: number,
    limit: number,
    message = 'Fetched successfully',
  ): ApiResponse<PaginatedPayload<T>> {
    const payload: PaginatedPayload<T> = {
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
    return new ApiResponse(true, 200, message, payload);
  }
}

export interface PaginatedPayload<T> {
  items: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}