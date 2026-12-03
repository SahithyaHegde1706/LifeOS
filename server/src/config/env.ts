import "dotenv/config";

const portValue = process.env.PORT;
const port = portValue === undefined ? 3000 : Number(portValue);
const jwtSecret = process.env.JWT_SECRET ?? "";
const clientUrl = process.env.CLIENT_URL ?? "http://127.0.0.1:5173";
const geminiApiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
const geminiModel = process.env.GEMINI_MODEL?.trim() ?? "gemini-3.5-flash-lite";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

if (jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be configured with at least 32 characters");
}

if (geminiModel.length > 80 || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(geminiModel)) {
  throw new Error("GEMINI_MODEL must be a valid Gemini model identifier");
}

try {
  const parsedClientUrl = new URL(clientUrl);
  if (!["http:", "https:"].includes(parsedClientUrl.protocol)) {
    throw new Error();
  }
} catch {
  throw new Error("CLIENT_URL must be a valid HTTP or HTTPS origin URL");
}

export const env = {
  port,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret,
  clientUrl: new URL(clientUrl).origin,
  isProduction: process.env.NODE_ENV === "production",
  geminiApiKey,
  geminiModel,
};
