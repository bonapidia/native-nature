// Shared totals for the top of the page: every person's Camera Record added together.
// Each person (or each device, if not signed in) writes only their own summary, so two people
// saving at once can never overwrite each other. The totals are added up when someone reads them.
import { getStore } from "@netlify/blobs";
import { json, HttpError, verifySignIn } from "../../lib/shared.mjs";

export const deps = { getStore }; // swapped out in tests
const store = () => deps.getStore({ name: "stats", consistency: "strong" });
const CACHE_MS = 60_000;
const firebaseProject = () => (process.env.FIREBASE_PROJECT_ID || "").trim();
const cleanId = (s) => String(s || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
const num = (n, max) => Math.max(0, Math.min(max, Math.floor(Number(n) || 0)));

async function totals(s, fresh) {
  if (!fresh) {
    const cached = await s.get("total", { type: "json" });
    if (cached && Date.now() - cached.at < CACHE_MS) return cached;
  }
  const { blobs } = await s.list({ prefix: "p/" });
  const species = new Set();
  const t = { sightings: 0, species: 0, native: 0, notNative: 0, people: 0, at: Date.now() };
  for (const b of blobs) {
    const d = await s.get(b.key, { type: "json" });
    if (!d) continue;
    t.people++; t.sightings += d.sightings || 0; t.native += d.native || 0; t.notNative += d.notNative || 0;
    (d.species || []).forEach((k) => species.add(k));
  }
  t.species = species.size;
  await s.setJSON("total", t);
  return t;
}

export default async (req) => {
  try {
    const s = store();
    if (req.method === "GET") {
      const t = await totals(s, false);
      return json(200, { sightings: t.sightings, species: t.species, native: t.native, notNative: t.notNative, people: t.people });
    }
    if (req.method !== "POST") return json(405, { error: "Use GET or POST." });
    const body = await req.json().catch(() => { throw new HttpError(400, "Request body must be JSON."); });

    // Who is this? A signed-in Google account, or (when sign-in isn't required) this device.
    const auth = req.headers.get("authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    const pid = firebaseProject();
    const device = cleanId(body.device);
    let key;
    if (pid && token) key = "p/u-" + cleanId((await verifySignIn(token, pid)).sub);
    else if (pid) throw new HttpError(401, "Sign in to add your sightings to the totals.");
    else if (device.length >= 8) key = "p/d-" + device;
    else throw new HttpError(400, "Missing device id.");

    // A Camera Record holds up to 300 sightings, so nobody's summary can honestly be bigger than this.
    const species = [...new Set((Array.isArray(body.species) ? body.species : []).map((k) => String(k).toLowerCase().trim().slice(0, 80)).filter(Boolean))].slice(0, 300);
    const mine = { sightings: num(body.sightings, 5000), native: num(body.native, 300), notNative: num(body.notNative, 300), species, at: Date.now() };
    await s.setJSON(key, mine);
    // Signed in now: this device's old signed-out summary is part of the account, so don't count it twice.
    if (key.startsWith("p/u-") && device.length >= 8) await s.delete("p/d-" + device);
    const t = await totals(s, true);
    return json(200, { sightings: t.sightings, species: t.species, native: t.native, notNative: t.notNative, people: t.people });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    console.error(e);
    return json(status, { error: e.message || "Something went wrong." });
  }
};

export const config = { path: "/api/stats" };
