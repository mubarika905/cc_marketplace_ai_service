import {monitorSearch} from "@/lib/admin/search";
import { deliverReminders } from "@/lib/engage";
import { settings } from "@/lib/config";
import { products } from "@/lib/server";
import { backup } from "@/lib/backup";
import { database } from "@/lib/server";
import { mail } from "@/lib/notify";
export const maxDuration = 60;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (
    !secret ||
    secret.length < 24 ||
    request.headers.get("authorization") !== "Bearer " + secret
  )
    return new Response(null, { status: 401 });
  const db = database(),
    time = new Date();
  try {
    const stale = await db.collection("orders").countDocuments({
      $or: [
        { review: true },
        { reserved: true, createdAt: { $lt: new Date(+time - 3600000) } },
        { refundPending: { $gt: 0 } },
      ],
    });
    const failed = await db.collection("messages").countDocuments({
      state: "Failed",
      createdAt: { $gte: new Date(+time - 86400000) },
    });
    if ((failed || stale) && process.env.ALERT_EMAIL)
      await mail(
        process.env.ALERT_EMAIL,
        "Store needs attention",
        stale +
          " orders to check and " +
          failed +
          " failed emails. Open Orders and Inbox.",
        "issues-" + time.toISOString().slice(0, 10),
      );
    await deliverReminders(await settings(), await products());
    await monitorSearch().catch(()=>console.error("Search checks failed"));
    if (!process.env.BACKUP_URL)
      return Response.json({ ok: true, backup: "disabled" });
    const file = await backup();
    await db
      .collection("adminLog")
      .insertOne({ action: "Backup saved", file, stale, failed, time });
    return Response.json({ ok: true });
  } catch {
    console.error("Store maintenance failed");
    await db
      .collection("adminLog")
      .insertOne({ action: "Backup failed", time })
      .catch(() => {});
    if (process.env.ALERT_EMAIL)
      await mail(
        process.env.ALERT_EMAIL,
        "Backup failed",
        "Check storage configuration and database access.",
        "backup-" + time.toISOString().slice(0, 10),
      );
    return new Response(null, { status: 503 });
  }
}
