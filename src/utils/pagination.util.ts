export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  size: number;
  next_page: number | null;
  prev_page: number | null;
}

export function paginate<T>(
  data: T[],
  total: number,
  page: number,
  size: number,
): PaginatedResponse<T> {
  const totalPages = Math.ceil(total / size);
  return {
    data,
    total,
    page,
    size,
    next_page: page < totalPages ? page + 1 : null,
    prev_page: page > 1 ? page - 1 : null,
  };
}
