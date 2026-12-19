/** Twilio tells us how the call ended. A call that stopped before the confirmation leaves the report missing. */
import { fail, handle } from "@/lib/api";
import { fromTwilio, getCall, putCall } from "@/lib/phone";
export const POST = (req: Request) => handle(async () => {
  const fields = await fromTwilio(req);
  if (!fields) return fail("Signature invalide", 403);
  const call = await getCall(new URL(req.url).searchParams.get("call") ?? "");
  if (call && (call.state === "calling" || call.state === "talking")) {
    const state = call.state === "talking" ? "incomplete" : fields.CallStatus === "failed" ? "failed" : "unanswered";
    await putCall({ ...call, state });
  }
  return new Response(null, { status: 204 });
});
