export interface ApiResponse<T> {
  success: boolean;
  message: string | null;
  data: T;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}
