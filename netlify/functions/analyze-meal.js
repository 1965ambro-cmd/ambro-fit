
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Metodo non consentito." }) };
  }
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Chiave Gemini non configurata su Netlify.");

    const { imageBase64, mimeType, foodText } = JSON.parse(event.body || "{}");
    if (!foodText && (!imageBase64 || !mimeType)) {
      throw new Error("Inserisci il nome di un alimento o carica una foto.");
    }

    const prompt = foodText
      ? `Calcola i valori nutrizionali medi per: "${foodText}". Se non è specificata la quantità, usa una porzione standard media in grammi (es. 1 mandarino = 80g). Rispondi esclusivamente in JSON: {"generalNote":"stima nutrizionale","foods":[{"name":"nome pulito","grams":80,"kcal":40,"protein":0.6,"carbs":9.5,"fat":0.2,"sugar":8.0,"fiber":1.4,"note":""}]}`
      : `Analizza la foto del pasto. Riconosci gli alimenti visibili e stima la quantità in grammi. Per ogni alimento calcola calorie, proteine, carboidrati, grassi, zuccheri e fibre. Rispondi esclusivamente in JSON: {"generalNote":"breve nota","foods":[{"name":"nome alimento","grams":100,"kcal":150,"protein":5,"carbs":20,"fat":4,"sugar":2,"fiber":3,"note":"breve nota"}]}`;

    const parts = foodText
      ? [{ text: prompt }]
      : [{ text: prompt }, { inline_data: { mime_type: mimeType, data: imageBase64 } }];

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + apiKey,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: "application/json" }
        })
      }
    );

    const result = await response.json();
    if (!response.ok) throw new Error(result.error?.message || "Errore nella risposta di Gemini.");

    const text = result.candidates?.[0]?.content?.parts?.find(part => part.text)?.text;
    if (!text) throw new Error("Gemini non ha restituito risultati.");

    const data = JSON.parse(text);
    if (!Array.isArray(data.foods)) throw new Error("Risposta di Gemini non valida.");

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: error.message })
    };
  }
};
