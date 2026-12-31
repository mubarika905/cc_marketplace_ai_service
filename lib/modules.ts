export type RecordRow = {
  id: string;
  group: string;
  title: string;
  state: string;
  detail: string;
  date?: string;
  amount?: number;
  image?: string;
  link?: string;
};
export function pageRows(
  rows: RecordRow[],
  q: string,
  state: string,
  page: number,
  size: number,
  sort: string,
  start = "",
  end = "",
) {
  const words = q.toLowerCase().trim().split(/\s+/);
  const matches = rows.filter(
    (r) =>
      (!state || r.state === state) &&
      (!start || (r.date || "") >= start) &&
      (!end || (r.date || "").slice(0, 10) <= end) &&
      words.every((w) =>
        [r.title, r.detail, r.id, r.group].join(" ").toLowerCase().includes(w),
      ),
  );
  matches.sort((a, b) =>
    sort === "Name"
      ? a.title.localeCompare(b.title)
      : sort === "Amount"
        ? (b.amount || 0) - (a.amount || 0)
        : (b.date || b.id).localeCompare(a.date || a.id),
  );
  return {
    items: matches.slice((page - 1) * size, page * size),
    total: matches.length,
    states: [...new Set(rows.map((r) => r.state))],
  };
}
export type Api = <T>(payload: Record<string, unknown>) => Promise<T>;
export type WindowPlan = {
  from: string;
  until: string;
  saleFrom: string;
  saleUntil: string;
};
export function available(
  plan?: Partial<WindowPlan>,
  sale = false,
  now = new Date().toISOString(),
) {
  const a = sale ? plan?.saleFrom : plan?.from,
    b = sale ? plan?.saleUntil : plan?.until;
  return (!a || a <= now) && (!b || b > now);
}
