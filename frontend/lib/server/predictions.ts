export function predict(lat: number, lng: number) {
  const now = new Date();
  const hour = now.getHours();
  const day = now.getDay();

  let busWait = 12;
  if (hour >= 7 && hour <= 9) busWait = 25;
  else if (hour >= 17 && hour <= 19) busWait = 22;
  else if (hour >= 12 && hour <= 14) busWait = 18;
  if (day === 0 || day === 6) busWait -= 5;
  if (busWait < 5) busWait = 5;

  let taxiWait = 8;
  let taxiAvail = "Medium";
  if ((hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 19)) {
    taxiWait = 15;
    taxiAvail = "Low";
  } else if (hour >= 10 && hour <= 16) {
    taxiWait = 5;
    taxiAvail = "High";
  }
  if (lat > 8.98 && lng > 38.78) {
    taxiWait -= 2;
    taxiAvail = "High";
  }
  if (taxiWait < 3) taxiWait = 3;

  let congestion = "Low";
  if ((hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 19)) congestion = "High";
  else if (hour >= 12 && hour <= 14) congestion = "Medium";
  else if (day === 6) congestion = "Medium";

  return {
    bus_eta: `${busWait} minutes`,
    taxi_availability: taxiAvail,
    taxi_wait_minutes: taxiWait,
    congestion,
    confidence: "medium",
  };
}

export async function geminiExplain(prediction: ReturnType<typeof predict>, context: string) {
  const key = process.env.GEMINI_API_KEY;
  const prompt = `You are a transit assistant for Addis Ababa. Explain these predictions in 2-3 friendly sentences without changing numbers:
Bus ETA: ${prediction.bus_eta}, Taxi: ${prediction.taxi_availability} (~${prediction.taxi_wait_minutes} min), Congestion: ${prediction.congestion}. Context: ${context}`;

  if (!key) {
    return `Buses in Addis Ababa typically arrive within ${prediction.bus_eta} at this time. Taxi availability is ${prediction.taxi_availability.toLowerCase()} with about ${prediction.taxi_wait_minutes} minutes wait. Traffic congestion is ${prediction.congestion.toLowerCase()} — consider leaving earlier during rush hour.`;
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 512 },
        }),
      }
    );
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (text) return text;
  } catch {
    // fallback below
  }
  return `Buses typically arrive within ${prediction.bus_eta}. Taxi availability is ${prediction.taxi_availability} (~${prediction.taxi_wait_minutes} min wait). Congestion is ${prediction.congestion}.`;
}

export async function geminiChat(message: string, prediction: ReturnType<typeof predict>) {
  const key = process.env.GEMINI_API_KEY;
  const context = `Current predictions - Bus: ${prediction.bus_eta}, Taxi: ${prediction.taxi_availability}, Congestion: ${prediction.congestion}`;
  const prompt = `You are an AI transit assistant for Addis Ababa, Ethiopia. Be concise and practical.\n${context}\n\nUser: ${message}`;

  if (!key) {
    return `For Addis Ababa transit: ${context}. Regarding your question "${message}" — buses and minibuses connect major areas like Bole, Piazza, Merkato, and Megenagna. Fares are typically 12-30 ETB. Add GEMINI_API_KEY for smarter responses.`;
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 512 },
        }),
      }
    );
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, I could not generate a response.";
  } catch {
    return `I can help with Addis Ababa routes. ${context}. Try asking about specific areas like Bole to Piazza.`;
  }
}
