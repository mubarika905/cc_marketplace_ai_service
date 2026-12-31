export const departments = {
  hoodies: "Wholesale hoodies",
  sweatpants: "Bulk sweatpants",
  tracksuits: "Wholesale tracksuits",
  sets: "Wholesale sweatsuits",
  shirts: "Wholesale fleece shirts",
  shorts: "Bulk fleece shorts",
};
export type OrderLine = {
  slug: string;
  quantity: number;
  sizes: string;
  color: string;
};
export type Quote = {
  id: string;
  name: string;
  email: string;
  company: string;
  address: string;
  phone: string;
  deadline: string;
  notes: string;
  method: string;
  items: OrderLine[];
  total: number;
  expires: string;
  status: string;
  revision: number;
  reply: string;
  internal?: string;
  history: string[];
  art?: string;
  proof?: string;
  design?: string;
  kind: string;
  tracking?: string;
};
export const nextSteps: Record<string, string[]> = {
  Requested: ["Review", "Quoted", "Declined"],
  Review: ["Quoted", "Declined"],
  Quoted: ["Review", "Declined"],
  Approved: ["Payment recorded", "Review"],
  "Payment recorded": ["Proof ready"],
  "Proof ready": ["Payment recorded"],
  "Artwork approved": ["Production"],
  Production: ["Quality check"],
  "Quality check": ["Shipped", "Production"],
  Shipped: ["Delivered"],
};
export function validQuote(total: number, expires: string) {
  return (
    total >= 0.5 &&
    total < 1000000 &&
    expires >= new Date().toISOString().slice(0, 10)
  );
}
export function eligible(slug: string, list: string) {
  return (
    !list.trim() ||
    list
      .split(",")
      .map((s) => s.trim())
      .includes(slug)
  );
}
