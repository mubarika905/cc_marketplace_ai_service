import type { Product, Line } from "../shop";
export const sizes = ["XS", "S", "M", "L", "XL", "XXL"];
export type Style = Product & {
  active: boolean;
  approved: boolean;
  revision: number;
  stock: Record<string, number>;
  gallery: string[];
};
export const stages = ["New", "Packing", "Shipped", "Delivered"] as const;
export type { Order } from "../shop";
import type { Order } from "../shop";
type JSONData<T> = T extends Date | import("mongodb").ObjectId
  ? string
  : T extends object
    ? { [K in keyof T]: JSONData<T[K]> }
    : T;
export type Data = {
  adminUsername: string;
  overview: JSONData<Awaited<ReturnType<typeof import("./manage").overview>>>;
  config: import("../commerce").Config;
  media: string[];
  entries: import("../content").Entry[];
  users: Member[];
  products: Style[];
  orders: Order[];
  next?: string;
  demo: boolean;
  local: boolean;
};
export type Member = {
  id: string;
  name: string;
  email: string;
  username?: string;
  createdAt: string;
  disabled: boolean;
  revision: number;
};
