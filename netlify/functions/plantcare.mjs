// My Plants, step 1: identify a plant from a photo and write its care plan.
import { handler, readImage, askClaude, cleanWhere, HttpError, fastModel } from "../../lib/shared.mjs";

const str = (d) => ({ type: "string", description: d });
const int = (d, min, max) => ({ type: "integer", minimum: min, maximum: max, description: d });

const TOOL = {
  name: "plant_care",
  description: "Identify the plant in the photo and give its care plan and current health.",
  input_schema: {
    type: "object",
    required: ["is_plant", "common_name", "scientific_name", "confidence", "care", "health"],
    properties: {
      is_plant: { type: "boolean", description: "false if the photo does not clearly show a living plant" },
      common_name: str("most widely used English name"),
      scientific_name: str("Genus species"),
      confidence: int("0-100", 0, 100),
      care: {
        type: "object",
        required: ["water_every_days_warm", "water_every_days_cool", "water_how", "sun", "sun_hours"],
        properties: {
          water_every_days_warm: int("days between waterings in warm months, for where it is growing (pot or ground, indoors or outdoors)", 1, 60),
          water_every_days_cool: int("days between waterings in cool months", 1, 90),
          water_how: str("how much water and how, e.g. 'Soak until water drains out the bottom' (under 15 words)"),
          water_check: str("how to tell it needs water, e.g. 'Top inch of soil is dry' (under 12 words)"),
          sun: { type: "string", enum: ["full sun", "part sun", "part shade", "full shade", "bright indirect light", "low light"] },
          sun_hours: str("e.g. '6+ hours of direct sun'"),
          soil: str("short"),
          feed: str("fertilizer advice, short"),
          temperature: str("safe temperature range, short"),
          kid_safe: { type: "boolean", description: "true if non-toxic to people and free of spines" },
          pet_safe: { type: "boolean", description: "true if non-toxic to dogs and cats" },
          safety_note: str("short warning if not kid- or pet-safe, else empty"),
          tip: str("the single most useful care tip for this plant (under 20 words)"),
        },
      },
      health: {
        type: "object",
        required: ["status", "headline"],
        properties: {
          status: { type: "string", enum: ["thriving", "okay", "needs attention", "struggling"] },
          headline: str("one short sentence on how it looks right now"),
          signs: { type: "array", maxItems: 4, items: { type: "string" }, description: "what you can see in the photo (short)" },
          todo: { type: "array", maxItems: 3, items: { type: "string" }, description: "what to do now (short)" },
        },
      },
    },
  },
};

export default handler(async (body) => {
  const img = readImage(body);
  const place = cleanWhere(body.place);
  const setting = ["indoors in a pot", "outdoors in a pot", "outdoors in the ground"].includes(body.setting) ? body.setting : "outdoors in the ground";
  const hint = cleanWhere(body.name_hint);

  const prompt = `You are an expert gardener. Someone wants to track this plant and keep it healthy.
It grows ${setting}${place ? ` in ${place}` : ""}.
${hint ? `A plant-ID service thinks it is ${hint}. Use that unless the photo clearly shows otherwise.` : ""}
Identify it, give a care plan suited to where it grows, and judge its health from the photo (leaf color, wilting, crispy or yellow leaves, leggy growth reaching for light, sunburn, soggy soil).
Call the plant_care tool. Keep every text field short.`;

  const out = await askClaude([
    { type: "image", source: { type: "base64", media_type: img.mediaType, data: img.data } },
    { type: "text", text: prompt },
  ], 1200, fastModel(), TOOL); // the faster model finishes inside Netlify's 10-second limit
  if (!out.is_plant) throw new HttpError(422, "That doesn't look like a plant. Try a clear photo of the whole plant.");
  return out;
});

export const config = { path: "/api/plantcare" };
