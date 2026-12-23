import { allow, json, serverError } from '../lib/http.js';
import { publicData } from '../lib/store.js';

const hits = new Map();
const WINDOW = 60 * 1000;
const MAX_MESSAGES = 24;
const STOP = new Set(['the','a','an','is','are','to','for','of','in','on','at','and','or','with','do','does','can','could','what','how','where','when','your','you','we','i','me','my','please','tell','about','there','this','that','it','be','will','would','like','want']);
const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
const terms = (value) => clean(value).toLowerCase().replace(/[^\p{L}\p{N}₹]+/gu, ' ').split(' ').filter((word) => word.length > 2 && !STOP.has(word));
const priceText = (value) => Number(value).toLocaleString('en-IN');

function limited(req) {
  const now = Date.now();
  for (const [key, item] of hits) if (item.until <= now) hits.delete(key);
  const key = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const item = hits.get(key);
  if (item && item.count >= MAX_MESSAGES) return true;
  if (item) item.count++;
  else hits.set(key, { count: 1, until: now + WINDOW });
  return false;
}

function answerFor(message, content, rooms) {
  const q = message.toLowerCase();
  const matchedRoom = rooms.find((room) => q.includes(room.name.toLowerCase()));
  const isPrice = /price|cost|rate|charge|₹|rupee|per night|tariff/.test(q);
  const isRoom = /room|rooms|stay|cottage|suite|bed|sleep|accommodat/.test(q);
  const isBooking = /book|booking|reserve|reservation|availability|available|stay with|check dates/.test(q);
  const isFood = /food|meal|eat|breakfast|lunch|dinner|kitchen|vegetarian|veg|non.?veg/.test(q);
  const isTravel = /reach|direction|location|address|map|route|airport|bagdogra|njp|train|transfer|taxi|cab|transport|siliguri/.test(q);
  const isTime = /check.?in|check.?out|arrival time|departure time|policy|rule|cancel/.test(q);
  const isActivity = /experience|activity|things to do|walk|trail|bonfire|village|tea|morning|evening/.test(q);

  if (/^(hi|hello|hey|namaste|good morning|good evening)\b/.test(q)) {
    return { text: `Hello, I’m Tuhin, your ${content.site.name} stay assistant. I’d be happy to help with rooms, meals, getting here, or planning your dates.`, action: 'booking' };
  }
  if (matchedRoom) {
    const capacity = Number(matchedRoom.capacity) || 1;
    const price = matchedRoom.price_per_night ? ` The listed rate is ₹${priceText(matchedRoom.price_per_night)} per night.` : ' Please message our hosts for the current rate.';
    return { text: `${matchedRoom.name} ${matchedRoom.description || 'is one of our stay options'} It sleeps up to ${capacity} guest${capacity === 1 ? '' : 's'}.${price} Would you like to check dates?`, action: 'booking' };
  }
  if (isPrice) {
    const priced = rooms.filter((room) => Number(room.price_per_night) > 0);
    if (!priced.length) return { text: 'I don’t have a current room rate listed on the website, so I don’t want to guess. Tell me your dates and our hosts can confirm the best available room and rate.', action: 'booking' };
    return { text: `The listed room rates are ${priced.map((room) => `${room.name}: ₹${priceText(room.price_per_night)} per night`).join('; ')}. Availability and final details can be confirmed for your dates.`, action: 'booking' };
  }
  if (isRoom) {
    return { text: `Here are the rooms currently listed: ${rooms.map((room) => `${room.name} (up to ${Number(room.capacity) || 1} guests)`).join('; ')}. Share your dates in the stay planner and I’ll point you to the next step.`, action: 'booking' };
  }
  if (isFood) return { text: `${content.concierge.policy2 || 'Please message our hosts about meals.'} I can help you plan a stay around your dates as well.`, action: 'booking' };
  if (isTravel) {
    const places = (content.reach.items || []).map((place) => `${place.label}: ${place.info}`).filter(Boolean);
    return { text: places.length ? places.join(' ') : 'Our hosts can share directions and transfer details when you plan your arrival.', action: 'whatsapp' };
  }
  if (isTime) return { text: content.concierge.policy1 || 'Please message our hosts directly for the latest arrival and stay details.', action: 'whatsapp' };
  if (isActivity) {
    const items = (content.day.items || []).map((item) => `${item.title}: ${item.text}`).filter(Boolean);
    return { text: items.length ? `A day here can look like this: ${items.join(' ')}` : content.about.text, action: 'booking' };
  }
  if (isBooking) return { text: 'Of course. Choose your room and dates in the stay planner. It checks the calendar first, then lets you send the request to our hosts on WhatsApp.', action: 'booking' };

  const facts = [
    content.site.description,
    content.about.text,
    ...(content.day.items || []).map((item) => `${item.title}: ${item.text}`),
    ...(content.reach.items || []).map((place) => `${place.label}: ${place.info}`),
    content.concierge.policy1, content.concierge.policy2, content.concierge.policy3,
    ...rooms.map((room) => `${room.name}: ${room.description}`),
  ].filter(Boolean);
  const questionTerms = terms(message);
  const ranked = facts.map((fact) => {
    const factTerms = new Set(terms(fact));
    return { fact, score: questionTerms.reduce((sum, word) => sum + (factTerms.has(word) ? 1 : 0), 0) };
  }).sort((a, b) => b.score - a.score);
  if (ranked[0]?.score >= 2) return { text: `${ranked[0].fact} Is there anything else I can help you plan?`, action: 'booking' };
  return { text: 'I’m sorry, I couldn’t find that detail in the information on our website. I can help with rooms, listed rates, meals, activities, and directions—or connect you with our hosts for a personal answer.', action: 'whatsapp' };
}

export default async function handler(req, res) {
  if (!allow(req, res, ['POST'])) return;
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (limited(req)) return json(res, 429, { error: 'Please wait a moment before asking another question.' });
    const message = clean(req.body?.message);
    if (message.length < 2 || message.length > 600) return json(res, 400, { error: 'Please enter a question up to 600 characters.' });
    const { content, rooms } = await publicData();
    return json(res, 200, answerFor(message, content, rooms));
  } catch (e) { serverError(res, e); }
}
