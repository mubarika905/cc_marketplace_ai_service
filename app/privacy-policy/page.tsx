import Info from "../info";
export const metadata = {
  title: "Privacy notice",
  description:
    "Read how YourTracksuit uses account information, artwork and order details, and how to manage analytics and privacy preferences.",
  alternates: { canonical: "/privacy-policy/" },
};
export default function Page() {
  return <Info topic="privacy" />;
}
