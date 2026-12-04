import Kamar from "../../models/kamar-model.js";
import Pengguna from "../../models/pengguna-model.js";
import { AppError } from "../../errors.js";

export const ambilKetersediaanKamarPemilik = async (query = {}) => {
  const filter = { diarsipkan: { $ne: true } };

  if (query.status) {
    const statusValid = ["kosong", "dipesan", "terisi", "perbaikan"];
    const statusNorm = String(query.status).toLowerCase().trim();
    if (!statusValid.includes(statusNorm)) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Parameter 'status' tidak valid! Pilihan: ${statusValid.join(", ")}.`,
      );
    }
    filter.status = statusNorm;
  }

  if (query["tipe-kamar"]) {
    const tipeValid = ["standart", "tulip", "amarilis"];
    const tipeNorm = String(query["tipe-kamar"]).toLowerCase().trim();
    if (!tipeValid.includes(tipeNorm)) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Parameter 'tipe-kamar' tidak valid! Pilihan: ${tipeValid.join(", ")}.`,
      );
    }
    filter["tipe-kamar"] = tipeNorm;
  }

  if (query.lantai !== undefined) {
    const lantaiAngka = Number(query.lantai);
    if (!Number.isInteger(lantaiAngka) || lantaiAngka < 1) {
      throw new AppError("VALIDATION_ERROR", "Parameter 'lantai' tidak valid.");
    }
    filter.lantai = lantaiAngka;
  }

  const [daftarKamar, daftarPenghuniAktif] = await Promise.all([
    Kamar.find(filter)
      .select("-__v")
      .sort({ lantai: 1, "nama-kamar": 1 })
      .lean(),
    Pengguna.find({ "id-kamar": { $ne: null } })
      .select(
        "nama-lengkap email nomor-telepon peran tanggal-mulai tanggal-berakhir id-kamar",
      )
      .lean(),
  ]);

  const petaPenghuni = new Map();
  for (const p of daftarPenghuniAktif) {
    petaPenghuni.set(String(p["id-kamar"]), {
      "id-pengguna": p._id,
      "nama-lengkap": p["nama-lengkap"],
      email: p.email,
      "nomor-telepon": p["nomor-telepon"],
      peran: p.peran,
      "tanggal-mulai": p["tanggal-mulai"] || null,
      "tanggal-berakhir": p["tanggal-berakhir"] || null,
    });
  }

  const kamarDenganPenghuni = daftarKamar.map((kmr) => ({
    ...kmr,
    penghuni: petaPenghuni.get(String(kmr._id)) || null,
  }));

  const ringkasan = {
    total: kamarDenganPenghuni.length,
    kosong: kamarDenganPenghuni.filter((k) => k.status === "kosong").length,
    terisi: kamarDenganPenghuni.filter((k) => k.status === "terisi").length,
    dipesan: kamarDenganPenghuni.filter((k) => k.status === "dipesan").length,
    perbaikan: kamarDenganPenghuni.filter((k) => k.status === "perbaikan").length,
  };

  return {
    ringkasan,
    kamar: kamarDenganPenghuni,
  };
};
