export type Pagination = { page: number; limit: number; skip: number };

export function getPagination(pageInput?: unknown, limitInput?: unknown): Pagination {
  const rawPage = Number(pageInput ?? 1);
  const rawLimit = Number(limitInput ?? 20);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const requestedLimit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.floor(rawLimit) : 20;
  const limit = Math.min(requestedLimit, 100);
  return { page, limit, skip: (page - 1) * limit };
}
