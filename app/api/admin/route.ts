import { listAdmins, manageAccount } from "@/lib/admin/accounts";
import { passwordMessage } from "@/lib/password.mjs";
import {
  ready,
  sameSite,
  auth,
  securedAuth,
  session,
  Problem,
  invalid,
} from "@/lib/admin/auth";
import {
  readData,
  orderDesign,
  saveProduct,
  saveOrder,
  upload,
} from "@/lib/admin/operations";
import { overview, manage, securityLog } from "@/lib/admin/manage";
import { chat } from "@/lib/admin/chat";
import { quotes } from "@/lib/admin/quotes";
import { desk } from "@/lib/admin/desk";
import { searchReport } from "@/lib/admin/search";
import { community } from "@/lib/admin/community";
import { ZodError } from "zod";
import {
  publish,
  manageUser,
  createUser,
  deleteUser,
} from "@/lib/admin/publish";
import { allowed } from "@/lib/limits";
function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store, private" },
  });
}
async function read(req: Request, limit: number) {
  const stream = req.body?.getReader();
  if (!stream) invalid("Missing input.");
  let size = 0;
  const chunks: Buffer[] = [];
  while (true) {
    const { value, done } = await stream.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await stream.cancel();
      throw new Problem(413, "File or request too large.");
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}
export async function POST(req: Request) {
  if (!ready)
    return json({ error: "Owner access needs server configuration." }, 503);
  if (!sameSite(req)) return json({ error: "Invalid request origin." }, 403);
  try {
    const type = req.headers.get("content-type");
    if (type === "application/octet-stream") {
      await session();
      return json(await upload(await read(req, 4_000_000)));
    }
    if (type !== "application/json")
      return json({ error: "Invalid content type." }, 415);
    const proof = req.headers.get("x-fts-proof") === "1";
    if (proof) await session();
    const input = JSON.parse(
      (await read(req, proof ? 3000000 : 96000)).toString(),
    );
    if (proof && (input?.action !== "quotes" || input.op !== "proof"))
      invalid("Invalid proof request.");
    if (!input || typeof input.action !== "string") invalid("Invalid request.");
    const action = input.action;
    if (action === "login" && !(await allowed(req, "signin")))
      return json(
        { error: "Too many sign-in attempts. Try again in one minute." },
        429,
      );
    const login = await auth(action, input).catch(async (e) => {
      if (action === "login") await securityLog(false);
      throw e;
    });
    if (login && action === "login") await securityLog(true);
    if (login) return json(login);
    const owner = await session();
    if (action === "adminList") return json(await listAdmins(owner.owner));
    if ([
      "adminCreate", "adminPassword", "customerPassword", "adminEdit",
      "adminSuspend", "adminReactivate", "adminDelete",
    ].includes(action)) {
      if (!(await allowed(req, "signin")))
        return json({ error: "Too many attempts. Try again in one minute." }, 429);
      const saved = await manageAccount(input, owner.owner);
      if (saved.self) await securedAuth("signOut", {}, owner);
      return json(saved);
    }
    const security = await securedAuth(action, input, owner);
    if (security) return json(security);
    if (action === "load")
      return json({
        ...(await readData(input.cursor)),
        adminUsername: owner.username,
        overview: await overview(owner._id),
      });
    if (action === "publish")
      return json(await publish(input.entry, input.create === true));
    if (action === "customer") return json(await manageUser(input.member));
    if (action === "customerCreate")
      return json(await createUser(input.customer));
    if (action === "customerDelete")
      return json(await deleteUser(input.member));
    if (action === "create" || action === "edit")
      return json(await saveProduct(input.product, action === "create"));
    if (action === "orderDesign") return json(await orderDesign(input.id));
    if (action === "order") return json(await saveOrder(input.order));
    if (action === "chat") return json(await chat(input));
    if (action === "quotes") return json(await quotes(input));
    if (action === "desk") return json(await desk(input));
    if (action === "searchReport")
      return json(await searchReport(input.refresh === true));
    const extra = await community(input);
    if (extra) return json(extra);
    const result = await manage(input, owner._id);
    if (result) return json(result);
    invalid("Unknown action.");
  } catch (e) {
    if (e instanceof Problem) return json({ error: e.message }, e.status);
    if (e instanceof ZodError && e.issues.some((issue) => issue.message === passwordMessage))
      return json({ error: passwordMessage }, 400);
    if (e instanceof ZodError || e instanceof SyntaxError)
      return json(
        { error: "Check your entries, price and stock counts." },
        400,
      );
    return json(
      { error: "Unable to complete the request. Check the store connection." },
      503,
    );
  }
}
