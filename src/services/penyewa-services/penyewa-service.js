import Pengguna from "../../models/pengguna-model.js";
import Kamar from "../../models/kamar-model.js";
import { AppError } from "../../errors.js";
import Tagihan from "../../models/tagihan-model.js";
import Pengumuman from "../../models/pengumuman-model.js";
import { kirimEmail } from "../../utils/mail-service.js";
import { templateOtpGantiEmail } from "../../utils/email-templates.js";
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { APP_NAME, DEFAULT_PROFILE_IMAGE_URL } from "../../config/app-config.js";
import Pemesanan from "../../models/pemesanan-model.js";
import Review from "../../models/review-model.js";


// fungsi hitung selisih hari untuk penyewa masuk
const hitungSelisihHariWIB = (tanggalTarget, tanggalAcuan = new Date()) => {
  if (!tanggalTarget) return null;

  const offsetWIB = 7 * 60 * 60 * 1000;
  const targetWIB = new Date(new Date(tanggalTarget).getTime() + offsetWIB);
  const acuanWIB = new Date(new Date(tanggalAcuan).getTime() + offsetWIB);

  const utcTarget = Date.UTC(
    targetWIB.getUTCFullYear(),
    targetWIB.getUTCMonth(),
    targetWIB.getUTCDate(),
  );
  const utcAcuan = Date.UTC(
    acuanWIB.getUTCFullYear(),
    acuanWIB.getUTCMonth(),
    acuanWIB.getUTCDate(),
  );

  return Math.round((utcTarget - utcAcuan) / (1000 * 60 * 60 * 24));
};

export const ambilProfilDashboard = async (idPengguna) => {
  const profil = await Pengguna.findById(idPengguna)
    .select(
      "-kata-sandi -otp-reset -otp-kedaluwarsa -email-baru-sementara -__v",
    )
    .lean();

  if (!profil) {
    throw new AppError("USER_NOT_FOUND", "Data profil tidak ditemukan.");
  }

  const [dataKamar, pemesananAwal, semuaTagihan, dokumenReview] =
    await Promise.all([
      profil["id-kamar"]
        ? Kamar.findById(profil["id-kamar"])
            .select("nama-kamar tipe-kamar lantai harga status fasilitas foto")
            .lean()
        : Promise.resolve(null),
      Pemesanan.findOne({ "id-pengguna": idPengguna, status: "berhasil" })
        .sort({ "tanggal-mulai": 1 })
        .select("tanggal-pesan durasi-bulan tanggal-mulai")
        .lean(),
      Tagihan.find({
        "id-pengguna": idPengguna,
        status: { $ne: "dibatalkan" },
      })
        .sort({ "tanggal-jatuh-tempo": 1 })
        .select(
          "nomor-tagihan bulan-tagihan jumlah-tagihan tanggal-jatuh-tempo status pembayaran-multi catatan-admin",
        )
        .lean(),
      Review.findOne({ "id-penyewa": idPengguna })
        .select("terisi simpan-pengaturan-review bintang")
        .lean(),
    ]);

  const tanggalMulai =
    profil["tanggal-mulai"] || pemesananAwal?.["tanggal-mulai"] || null;
  const tanggalBerakhir = profil["tanggal-berakhir"] || null;

  const sisaHari = hitungSelisihHariWIB(tanggalBerakhir);
  const selisihSejakMasuk = hitungSelisihHariWIB(new Date(), tanggalMulai);
  const lamaTinggalHari =
    selisihSejakMasuk !== null ? Math.max(0, selisihSejakMasuk) : null;

  let statusMasaSewa = "belum-aktif";
  if (profil["id-kamar"] && tanggalBerakhir) {
    if (sisaHari < 0) {
      statusMasaSewa = "kedaluwarsa";
    } else if (sisaHari <= 7) {
      statusMasaSewa = "akan-berakhir";
    } else {
      statusMasaSewa = "aktif";
    }
  }

  const masaSewa = {
    "tanggal-mulai": tanggalMulai,
    "tanggal-berakhir": tanggalBerakhir,
    "sisa-hari": sisaHari,
    "lama-tinggal-hari": lamaTinggalHari,
    "status-masa-sewa": statusMasaSewa,
    "durasi-booking-awal-bulan": pemesananAwal?.["durasi-bulan"] || null,
  };

  const tagihanBelumLunas = semuaTagihan.filter((t) =>
    ["belum-bayar", "terlambat"].includes(t.status),
  );
  const tagihanMenungguValidasi = semuaTagihan.filter(
    (t) => t.status === "menunggu-validasi",
  );
  const tagihanLunas = semuaTagihan.filter((t) => t.status === "lunas");

  const totalNominalBelumLunas = tagihanBelumLunas.reduce(
    (acc, item) => acc + (item["jumlah-tagihan"] || 0),
    0,
  );

  const ringkasanTagihan = {
    "total-nominal-belum-lunas": totalNominalBelumLunas,
    "jumlah-belum-lunas": tagihanBelumLunas.length,
    "jumlah-menunggu-validasi": tagihanMenungguValidasi.length,
    "jumlah-lunas": tagihanLunas.length,
    "tagihan-terdekat": tagihanBelumLunas[0] || null,
  };

  const statusReview = {
    terisi: Boolean(dokumenReview?.terisi),
    "simpan-pengaturan-review": Boolean(
      dokumenReview?.["simpan-pengaturan-review"],
    ),
    "tampilkan-popup":
      profil.peran === "penyewa" &&
      !dokumenReview?.terisi &&
      !dokumenReview?.["simpan-pengaturan-review"],
  };

  return {
    profil,
    kamarAktif: dataKamar,
    masaSewa,
    ringkasanTagihan,
    statusReview,
  };
};

export const ambilTagihanPenyewa = async (idPengguna, query = {}) => {
  const filter = { "id-pengguna": idPengguna };

  if (query.filter === "aktif") {
    filter.status = { $ne: "lunas" };
  } else if (query.filter === "riwayat") {
    filter.status = "lunas";
  }

  const sortOrder = query.filter === "riwayat" ? -1 : 1;

  const daftarTagihan = await Tagihan.find(filter)
    .sort({ "tanggal-jatuh-tempo": sortOrder })
    .lean();
  if (query.filter === "aktif") {
    const hariIni = new Date();
    daftarTagihan.forEach((tagihan) => {
      const jatuhTempo = new Date(tagihan["tanggal-jatuh-tempo"]);
      const selisihWaktu = jatuhTempo.getTime() - hariIni.getTime();
      const sisaHari = Math.ceil(selisihWaktu / (1000 * 3600 * 24));

      tagihan.sisaHari = sisaHari; 
      tagihan.isTerlambat = sisaHari < 0;
    });
  }

  return daftarTagihan;
};

export const ambilPengumumanPenyewa = async () => {
  const daftarPengumuman = await Pengumuman.find()
    .select("-dibuat-oleh") 
    .sort({ "dibuat-pada": -1 })
    .lean();

  const waktuSekarang = new Date();
  const BATAS_WAKTU_BARU_MS = 60 * 60 * 1000; 

  const hasil = daftarPengumuman.map((pengumuman) => {
    const waktuDibuat = new Date(pengumuman["dibuat-pada"]);
    const selisihWaktu = waktuSekarang - waktuDibuat;

    const isBaru = selisihWaktu <= BATAS_WAKTU_BARU_MS;

    return {
      ...pengumuman,
      isBaru,
    };
  });

  return hasil;
};

export const ubahProfilPenyewa = async (idPengguna, dataUpdate) => {
  const pengguna = await Pengguna.findById(idPengguna);
  if (!pengguna) throw new AppError("NOT_FOUND", "Pengguna tidak ditemukan.");

  let adaPerubahan = false;

  if (dataUpdate["nama-lengkap"] !== pengguna["nama-lengkap"]) adaPerubahan = true;
  if (dataUpdate["nomor-telepon"] !== pengguna["nomor-telepon"]) adaPerubahan = true;
  if (dataUpdate["nama-kontak-darurat"] !== pengguna["nama-kontak-darurat"]) adaPerubahan = true;
  if (dataUpdate["nomor-kontak-darurat"] !== pengguna["nomor-kontak-darurat"]) adaPerubahan = true;
  if (dataUpdate["foto-profil"] !== undefined && dataUpdate["foto-profil"] !== pengguna["foto-profil"]) adaPerubahan = true;

  if (!adaPerubahan) {
    throw new AppError("BAD_REQUEST", "Tidak ada perubahan data yang dilakukan.");
  }

  if (dataUpdate["nomor-telepon"] !== pengguna["nomor-telepon"]) {
    const cekNoHp = await Pengguna.findOne({ "nomor-telepon": dataUpdate["nomor-telepon"] });
    if (cekNoHp) throw new AppError("BAD_REQUEST", "Nomor telepon sudah terdaftar di akun lain.");
    pengguna["nomor-telepon"] = dataUpdate["nomor-telepon"];
  }

  pengguna["nama-lengkap"] = dataUpdate["nama-lengkap"];
  pengguna["nama-kontak-darurat"] = dataUpdate["nama-kontak-darurat"];
  pengguna["nomor-kontak-darurat"] = dataUpdate["nomor-kontak-darurat"];
  
  if (dataUpdate["foto-profil"] !== undefined) {
    pengguna["foto-profil"] = dataUpdate["foto-profil"];
  }

  await pengguna.save();
  return pengguna;
};

export const hapusFotoPenyewa = async (idPengguna) => {
  const pengguna = await Pengguna.findById(idPengguna);
  if (!pengguna) throw new AppError("NOT_FOUND", "Pengguna tidak ditemukan.");

  const defaultFoto = DEFAULT_PROFILE_IMAGE_URL;

  if (pengguna["foto-profil"] === defaultFoto) {
    throw new AppError(
      "BAD_REQUEST",
      "Foto profil sudah merupakan foto bawaan.",
    );
  }

  pengguna["foto-profil"] = defaultFoto;
  await pengguna.save();

  return pengguna;
};

export const requestOtpGantiEmail = async (idPengguna, emailBaru) => {

  const otp = crypto.randomInt(100000, 1000000).toString();
  const kedaluwarsa = new Date(Date.now() + 5 * 60 * 1000);

  const pengguna = await Pengguna.findById(idPengguna);
  if (pengguna.email === emailBaru)
    throw new AppError(
      "BAD_REQUEST",
      "Email baru tidak boleh sama dengan email saat ini.",
    );

  const cekEmail = await Pengguna.findOne({ email: emailBaru });
  if (cekEmail)
    throw new AppError("BAD_REQUEST", "Email sudah terdaftar pada akun lain.");

  pengguna["otp-reset"] = otp;
  pengguna["otp-kedaluwarsa"] = kedaluwarsa;
  pengguna["email-baru-sementara"] = emailBaru;
  await pengguna.save();

  await kirimEmail({
    to: emailBaru,
    subject: `Verifikasi Perubahan Email - ${APP_NAME}`,
    html: templateOtpGantiEmail(pengguna["nama-lengkap"], otp)
  });
};

export const verifikasiOtpGantiEmail = async (idPengguna, emailBaru, otpInput) => {
  const pengguna = await Pengguna.findById(idPengguna);

  if (!pengguna["otp-reset"] || pengguna["otp-reset"] !== otpInput) {
    throw new AppError("BAD_REQUEST", "Kode OTP salah atau tidak valid.");
  }

  if (new Date() > pengguna["otp-kedaluwarsa"]) {
    throw new AppError("BAD_REQUEST", "Kode OTP sudah kedaluwarsa. Silakan request ulang.");
  }

  if (pengguna["email-baru-sementara"] !== emailBaru) {
    throw new AppError("BAD_REQUEST", "Email tidak cocok dengan permintaan OTP awal.");
  }

  const cekEmail = await Pengguna.findOne({ email: emailBaru });
  if (cekEmail) throw new AppError("BAD_REQUEST", "Email sudah terdaftar pada akun lain.");

  pengguna.email = emailBaru;
  pengguna["otp-reset"] = null;
  pengguna["otp-kedaluwarsa"] = null;
  pengguna["email-baru-sementara"] = null;
  await pengguna.save();

  return pengguna.email;
};

export const gantiPasswordPenyewa = async (idPengguna, passwordLama, passwordBaru) => {

  const pengguna = await Pengguna.findById(idPengguna).select("+kata-sandi");
  if (!pengguna) throw new AppError("NOT_FOUND", "Pengguna tidak ditemukan.");
  
  if (!pengguna["kata-sandi"]) {
    throw new AppError("BAD_REQUEST", "Akun ini tidak memiliki password yang tersimpan di database.");
  }

  const isMatch = await bcrypt.compare(passwordLama, pengguna["kata-sandi"]);
  
  if (!isMatch) {
    throw new AppError(
      "BAD_REQUEST", 
      "Password saat ini salah. Jika Anda lupa, silakan logout dan gunakan fitur Lupa Password."
    );
  }

  if (passwordLama === passwordBaru) {
    throw new AppError("BAD_REQUEST", "Password baru tidak boleh sama dengan password saat ini.");
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(passwordBaru, salt);

  pengguna["kata-sandi"] = hashedPassword;
  await pengguna.save();
};