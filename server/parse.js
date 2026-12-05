const crops = [
  ['onion', 'प्याज', /प्याज|प्याज़|pyaaz|pyaz|onion/i],
  ['potato', 'आलू', /आलू|aloo|alu|potato/i],
  ['tomato', 'टमाटर', /टमाटर|tamatar|tomato/i],
  ['cauliflower', 'गोभी', /फूलगोभी|गोभी|gobhi|cauliflower/i],
];
const units = { शून्य: 0, एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, सात: 7, आठ: 8, नौ: 9, दस: 10, बीस: 20, तीस: 30, चालीस: 40, पचास: 50, सौ: 100, हज़ार: 1000, हजार: 1000, ek: 1, do: 2, teen: 3, char: 4, paanch: 5, bees: 20, sau: 100, hazaar: 1000 };
function number(raw) {
  if (!raw) return null;
  const ascii = raw.replace(/[०-९]/g, c => String('०१२३४५६७८९'.indexOf(c))).trim().toLowerCase();
  if (/^\d+(?:\.\d+)?$/.test(ascii)) return Number(ascii);
  const words = ascii.split(/[\s-]+/).map(w => units[w]);
  if (words.some(w => w === undefined)) return null;
  let sum = 0, part = 0;
  for (const w of words) { if (w >= 100) { part = (part || 1) * w; if (w >= 1000) { sum += part; part = 0; } } else part += w; }
  return sum + part;
}
const n = '[\\d०-९]+(?:\\.[\\d०-९]+)?|(?:शून्य|एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ|दस|बीस|तीस|चालीस|पचास|सौ|हज़ार|हजार|ek|do|teen|char|paanch|bees|sau|hazaar)(?:[ -](?:शून्य|एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ|दस|बीस|तीस|चालीस|पचास|सौ|हज़ार|हजार|ek|do|teen|char|paanch|bees|sau|hazaar))*';
export function validDate(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value; }
function addDays(today, days) { const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); }
export function normalizeExtracted(raw, today, transcript = '') {
  const mentioned = crops.find(c => c[2].test(transcript));
  const crop = mentioned ? mentioned[1] : raw.crop === null ? null : crops.find(c => c[1] === raw.crop || c[0] === raw.crop)?.[1] || (raw.crop && /[\p{L}]/u.test(raw.crop) ? 'अन्य' : null);
  const quantity_kg = Number.isFinite(Number(raw.quantity_kg)) && Number(raw.quantity_kg) >= 1 && Number(raw.quantity_kg) <= 100000 ? Number(raw.quantity_kg) : null;
  const price_per_kg = Number.isFinite(Number(raw.price_per_kg)) && Number(raw.price_per_kg) >= 1 && Number(raw.price_per_kg) <= 1000 ? Number(raw.price_per_kg) : null;
  const available_from = validDate(raw.available_from) && raw.available_from >= today ? raw.available_from : null;
  const missing_fields = Object.entries({ crop, quantity_kg, price_per_kg, available_from }).filter(([, v]) => v === null).map(([k]) => k);
  return { crop, quantity_kg, price_per_kg, available_from, confidence: Number(((4 - missing_fields.length) / 4 * 0.7).toFixed(2)), missing_fields };
}
export function regexExtract(transcript, today) {
  const t = transcript.toLowerCase();
  const cropMatch = crops.find(c => c[2].test(t));
  const qty = t.match(new RegExp(`(${n})\\s*(?:किलो(?:ग्राम)?|kg|क्विंटल|quintal)`, 'i'));
  const price = t.match(new RegExp(`(?:₹|रुपये?|rs\\.?|inr)\\s*(${n})|(${n})\\s*(?:रुपये?|rs\\.?|₹)(?:\\s*(?:प्रति|per)?\\s*(?:किलो|kg))?`, 'i'));
  const dayRange = t.match(new RegExp(`(${n})\\s*[-–]\\s*(${n})\\s*(?:दिन|days?)\\s*(?:बाद|later)`, 'i'));
  const days = dayRange ? number(dayRange[1]) : (t.match(new RegExp(`(${n})\\s*(?:दिन|days?)\\s*(?:बाद|later)`, 'i'))?.[1]);
  let date = null;
  if (/परसों|parso/.test(t)) date = addDays(today, 2);
  else if (/कल|tomorrow|kal/.test(t)) date = addDays(today, 1);
  else if (/आज|today|aaj/.test(t)) date = today;
  else if (days !== undefined && number(String(days)) !== null) date = addDays(today, number(String(days)));
  const quantity = qty ? number(qty[1]) * (/क्विंटल|quintal/i.test(qty[0]) ? 100 : 1) : null;
  return normalizeExtracted({ crop: cropMatch?.[1] ?? null, quantity_kg: quantity, price_per_kg: number(price?.[1] || price?.[2]), available_from: date }, today, transcript);
}
