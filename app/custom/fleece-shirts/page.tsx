import Designer from "../designer";

export const metadata = {
  title: "Custom Fleece Shirts",
  description: "Customize fleece shirt colors, print and embroidery placement.",
  alternates: { canonical: "/custom/fleece-shirts/" },
};

export default function CustomShirts() {
  return <Designer kind="shirt" />;
}
