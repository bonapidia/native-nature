// My Plants, weekly check-in: compare this week's photo with last time and judge sun and water.
import { handler, readImage, askClaude, cleanWhere, HttpError, fastModel } from "../../lib/shared.mjs";

const str = (d) => ({ type: "string", description: d });
const TOOL = {
  name: "plant_checkup",
  description: "Report how the plant is doing this week.",
  input_schema: {
    type: "object",
    required: ["same_plant", "status", "headline", "sunlight", "water"],
    properties: {
      same_plant: { type: "boolean", description: "false if this photo clearly shows a different plant than the one being tracked" },
      status: { type: "string", enum: ["thriving", "okay", "needs attention", "struggling"] },
      headline: str("one short, friendly sentence on how it's doing this week"),
      sunlight: { type: "string", enum: ["good", "too little", "too much", "can't tell"] },
      sunlight_why: str("what in the photo shows this (under 15 words)"),
      water: { type: "string", enum: ["good", "too little", "too much", "can't tell"] },
      water_why: str("what in the photo shows this (under 15 words)"),
      change: str("how it changed since last week's photo, if one was given (under 15 words), else empty"),
      signs: { type: "array", maxItems: 4, items: { type: "string" } },
      todo: { type: "array", maxItems: 3, items: { type: "string" }, description: "what to do this week (short)" },
      water_every_days: { type: "integer", minimum: 1, maximum: 90, description: "only if the watering schedule should change, the new number of days; otherwise omit" },
    },
  },
};

export default handler(async (body) => {
  const img = readImage(body);
  const p = body.plant || {};
  const name = cleanWhere(`${p.common || ""} (${p.sci || ""})`);
  if (!p.common && !p.sci) throw new HttpError(400, "Missing which plant this is.");
  const setting = cleanWhere(p.setting) || "outdoors";
  const place = cleanWhere(p.place);
  const sinceWater = Number.isFinite(p.days_since_water) ? Math.max(0, Math.min(365, Math.round(p.days_since_water))) : null;
  const every = Number.isFinite(p.water_every) ? Math.round(p.water_every) : null;
  const last = cleanWhere(p.last_check);

  const content = [];
  let prev = null;
  if (typeof body.previous === "string" && body.previous.length > 100 && body.previous.length < 600_000) {
    prev = body.previous;
    content.push({ type: "text", text: "LAST WEEK'S PHOTO:" }, { type: "image", source: { type: "base64", media_type: "image/jpeg", data: prev } });
  }
  content.push({ type: "text", text: "THIS WEEK'S PHOTO:" }, { type: "image", source: { type: "base64", media_type: img.mediaType, data: img.data } });
  content.push({ type: "text", text: `You are an expert gardener doing a weekly check-up on a ${name}, growing ${setting}${place ? ` in ${place}` : ""}.
${every ? `Its owner waters it about every ${every} days.` : ""}${sinceWater != null ? ` It was last watered ${sinceWater} day${sinceWater === 1 ? "" : "s"} ago.` : ""}
${last ? `Last check-up said: "${last}".` : ""}
Look closely at this week's photo${prev ? " and compare it with last week's" : ""}. Judge whether it gets the right amount of sunlight (pale, stretched or leaning growth = too little; scorched, bleached or crispy patches = too much) and water (wilting, dry crispy edges = too little; yellowing lower leaves, mushy stems, soggy soil = too much).
Be honest but kind, and say "can't tell" if the photo doesn't show enough. Call the plant_checkup tool.` });

  // The faster model keeps a two-photo comparison inside Netlify's 10-second limit.
  return askClaude(content, 1100, fastModel(), TOOL);
});

export const config = { path: "/api/plantcheck" };
