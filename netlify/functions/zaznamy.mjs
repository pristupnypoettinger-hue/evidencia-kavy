import { getStore } from "@netlify/blobs";

// PIN na zapisovanie sa nastavuje v Netlify ako premenná prostredia ZAPIS_PIN.
const PIN = () => process.env.ZAPIS_PIN || "";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export default async (req) => {
  const store = getStore({ name: "kava", consistency: "strong" });
  const records = (await store.get("records", { type: "json" })) || [];

  if (req.method === "GET") return json({ records });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  let body;
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  if (!PIN()) return json({ error: "ZAPIS_PIN nie je nastavený" }, 500);
  if (String(body.pin || "") !== PIN()) return json({ error: "pin" }, 401);

  if (body.action === "check") return json({ ok: true });

  if (body.action === "add") {
    const o = Number(body.o);
    const d = String(body.d || "");
    if (!(o >= 1 && o <= 10) || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return json({ error: "data" }, 400);
    records.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), o, d });
  } else if (body.action === "del") {
    const i = records.findIndex((r) => r.id === body.id);
    if (i >= 0) records.splice(i, 1);
  } else {
    return json({ error: "action" }, 400);
  }

  await store.setJSON("records", records);
  return json({ records });
};

export const config = { path: "/api/zaznamy" };
