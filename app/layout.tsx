import "./extras.css";
import Chat from "./chat";
import MobileNav from "./mobile-nav";
import "@fontsource/anton/latin-400.css";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import "./mobile-nav.css";
import { url, preview } from "@/lib/server";
import { settings } from "@/lib/config";
export async function generateMetadata() {
  const s = await settings();
  return {
    verification: s.verification ? { google: s.verification } : undefined,
    icons: s.favicon ? { icon: s.favicon } : undefined,
    metadataBase: new URL(url),
    title: {
      default: s.homeTitle,
      template: "%s | YourTracksuit",
    },
    description: s.description,
    robots:
      preview || process.env.ALLOW_INDEXING !== "true"
        ? { index: false, follow: false }
        : { index: true, follow: true },
  };
}
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const s = await settings();
  return (
    <html lang="en">
      <body>
        {children}
        <MobileNav />
        {!preview && s.chatOn && (
          <Chat online={s.chatOnline} hours={s.chatHours} />
        )}
      </body>
    </html>
  );
}
