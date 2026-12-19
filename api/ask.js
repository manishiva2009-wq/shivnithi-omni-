
export const config = {
  runtime: "edge",
};

export default async function handler(request) {
  if (request.method !== "POST") {
    return Response.json(
      { error: "Method not allowed" },
      { status: 405 }
    );
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "AI API key is not configured" },
        { status: 500 }
      );
    }

    const form = await request.formData();
    const question = form.get("question") || "Please explain this question simply.";
    const image = form.get("image");

    const parts = [{ text: String(question) }];

    if (image && typeof image.arrayBuffer === "function" && image.size > 0) {
      if (image.size > 4 * 1024 * 1024) {
        return Response.json(
          { error: "Image must be smaller than 4 MB" },
          { status: 413 }
        );
      }

      const bytes = new Uint8Array(await image.arrayBuffer());
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);

      parts.push({
        inline_data: {
          mime_type: image.type || "image/jpeg",
          data: btoa(binary)
        }
      });
    }

    const result = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{ parts }],
          system_instruction: {
            parts: [{
              text: "You are SHIVNITHI OMNI AI, a helpful study assistant. Answer educational questions clearly and accurately in simple language. Explain step by step when needed."
            }]
          }
        })
      }
    );

    const data = await result.json();

    if (!result.ok) {
      return Response.json(
        { error: data.error?.message || "AI request failed" },
        { status: result.status }
      );
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("") || "Please try another question.";

    return Response.json({ answer });

  } catch (error) {
    return Response.json(
      { error: "Server error. Please try again." },
      { status: 500 }
    );
  }
}
