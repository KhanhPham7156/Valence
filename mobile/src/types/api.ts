export type SortDirection = 'asc' | 'desc' | 'ASC' | 'DESC';

export interface ApiError {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  details?: Record<string, string>;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
}

export interface PaginationParams {
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: SortDirection;
}

/**
 * Monetary amounts serialized from Spring Boot BigDecimal.
 * Always convert with decimal.js helpers in src/lib/money.ts before arithmetic.
 */
export type MoneyAmount = string | number;
