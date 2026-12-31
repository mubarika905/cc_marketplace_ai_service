import Info from "../info";
export const metadata = {
  title: "US shipping",
  description:
    "Check US shipping costs, delivery estimates and tracking options for fleece apparel, custom designs and wholesale orders.",
  alternates: { canonical: "/shipping-policy/" },
};
export default function Page() {
  return <Info topic="shipping" />;
}
