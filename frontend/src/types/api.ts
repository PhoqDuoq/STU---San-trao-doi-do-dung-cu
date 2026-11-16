/** Wire types only; do not replace runtime validation or change API adapters. */
export interface ApiResponse<T> { success: boolean; code: number; message: string; data: T; timestamp: string }
export type ValidationErrors = Record<string, string>;
export type ApiErrorResponse = ApiResponse<ValidationErrors | null>;
export interface PagedResponse<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number; last: boolean }
