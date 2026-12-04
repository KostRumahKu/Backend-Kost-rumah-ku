import * as authService from "../../services/auth-service.js";
import { AppError } from "../../errors.js";
import { kontrakAuth, kontrakRequestOTP, kontrakKonfirmasiOTP } from "../../contracts/auth-contract.js";
import { verifikasiTurnstile } from "../../services/turnstile-service.js";

// Fungsi pembungkus untuk menangani login berdasarkan peran
const loginBerdasarkanPeran = (peran) => async (req, res) => {
  const { email, "kata-sandi": kataSandi } = req.body ?? {};

  if (!email || !kataSandi) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Formar data tidak lengkap!",
      { kebutuhan_payload: kontrakAuth }
    );
  }

  const action =
    peran === "penyewa"
      ? "penyewa_login"
      : peran === "pemilik"
        ? "pemilik_login"
        : "admin_login";
  await verifikasiTurnstile(req.body["cf-turnstile-response"], action);

  const hasilLogin = peran === "admin"
    ? await authService.prosesLoginAdmin(email, kataSandi)
    : await authService.prosesLogin(email, kataSandi, peran);
  
  if (hasilLogin.pengguna && hasilLogin.pengguna["status-akun"] === "ditangguhkan") {
    throw new AppError(
      "FORBIDDEN",
      "Akun Anda ditangguhkan karena memiliki tagihan yang melewati batas waktu (menunggak). Silakan hubungi Owner atau Admin untuk menyelesaikan pembayaran manual."
    );
  }

  res.status(200).json({
    status: "sukses",
    pesan: `Berhasil login sebagai ${hasilLogin.peran}`,
    data: hasilLogin
  });
};

// semua role yang ada kalau nambah role nambah kesini
export const loginPemilik = loginBerdasarkanPeran("pemilik");
export const loginAdmin = loginBerdasarkanPeran("admin");
export const loginPenyewa = loginBerdasarkanPeran("penyewa");


export const requestLupaPassword = async (req, res) => {
  const dataPayload = req.body
  const { email } = dataPayload ?? {};
  
  if (!email) {
    throw new AppError(
      "VALIDATION_ERROR", 
      "Format request tidak lengkap! Email wajib diisi.",
      { kebutuhan_payload: kontrakRequestOTP }
    );
  }
  await verifikasiTurnstile(dataPayload["cf-turnstile-response"], "password_reset_request");
  await authService.mintaResetPassword(email);
  res.status(200).json({
    status: "sukses",
    pesan: "Kode OTP berhasil dikirim! Silakan cek kotak masuk atau folder spam email Anda."
  });
};

export const konfirmasiLupaPassword = async (req, res) => {
  const dataPayload = req.body;
  const { email, otp, passwordBaru } = dataPayload ?? {};

  if (!email || !otp || !passwordBaru) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Format request tidak lengkap! Email, PasswordBaru, otp wajib diisi.",
      { kebutuhan_payload: kontrakKonfirmasiOTP },
    );
  }
  if (
    typeof otp !== "string" ||
    !/^\d{6}$/.test(otp) ||
    typeof passwordBaru !== "string" ||
    passwordBaru.length < 8
  ) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Kode OTP harus 6 digit dan sandi baru minimal 8 karakter.",
    );
  }

  await authService.konfirmasiResetPassword(email, otp, passwordBaru);

  res.status(200).json({
    status: "sukses",
    pesan: "Password berhasil diperbarui. Silakan login dengan password baru."
  });
};
