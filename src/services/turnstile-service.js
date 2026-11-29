import { AppError } from "../errors.js";

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const verifikasiTurnstileLogin = async (token, expectedAction) => {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    if (process.env.NODE_ENV === "development") return;
    throw new AppError(
      "TURNSTILE_MISCONFIGURED",
      "Verifikasi CF turnstile belum dikonfigurasi. Silakan coba lagi nanti.",
    );
  }

  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    throw new AppError(
      "TURNSTILE_INVALID",
      "Selesaikan verifikasi sebelum masuk.",
    );
  }

  let response;
  let result;
  try {
    response = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`Turnstile returned HTTP ${response.status}`);
    result = await response.json();
  } catch (error) {
    console.error("[TURNSTILE] Gagal memverifikasi token:", error.message);
    throw new AppError(
      "TURNSTILE_UNAVAILABLE",
      "Verifikasi keamanan sedang bermasalah. Silakan coba lagi.",
    );
  }

  if (result?.success !== true || result.action !== expectedAction) {
    throw new AppError(
      "TURNSTILE_INVALID",
      "Verifikasi keamanan gagal atau kedaluwarsa. Silakan coba lagi atau refresh halaman.",
    );
  }
};
