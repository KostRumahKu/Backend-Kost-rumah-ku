import mongoose from "mongoose";
import Tagihan from "../../models/tagihan-model.js";
import { AppError } from "../../errors.js";

export const ambilDaftarTagihanPemilik = async (query = {}) => {
  const filter = {};

  if (query.status) {
    const statusValid = [
      "belum-bayar",
      "menunggu-validasi",
      "lunas",
      "terlambat",
      "dibatalkan",
    ];
    const statusNorm = String(query.status).toLowerCase().trim();
    if (!statusValid.includes(statusNorm)) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Parameter 'status' tidak valid! Pilihan: ${statusValid.join(", ")}.`,
      );
    }
    filter.status = statusNorm;
  }

  if (query["bulan-tagihan"]) {
    filter["bulan-tagihan"] = {
      $regex: String(query["bulan-tagihan"]).trim(),
      $options: "i",
    };
  }

  if (query.cari) {
    const kataKunci = String(query.cari).trim();
    if (kataKunci) {
      filter.$or = [
        { "nomor-tagihan": { $regex: kataKunci, $options: "i" } },
        { "nama-penyewa": { $regex: kataKunci, $options: "i" } },
        { "bulan-tagihan": { $regex: kataKunci, $options: "i" } },
      ];
    }
  }

  return await Tagihan.find(filter)
    .populate("id-pengguna", "nama-lengkap email nomor-telepon")
    .populate("id-kamar", "nama-kamar tipe-kamar lantai")
    .populate("rekening-tujuan", "nama-bank nomor-rekening nama-pemilik")
    .sort({ "dibuat-pada": -1 })
    .lean();
};

export const ambilDetailTagihanUntukPdf = async (idTagihan) => {
  if (!mongoose.Types.ObjectId.isValid(idTagihan)) {
    throw new AppError("VALIDATION_ERROR", "Format ID tagihan tidak valid.");
  }

  const tagihan = await Tagihan.findById(idTagihan)
    .select("nomor-tagihan status")
    .lean();

  if (!tagihan) {
    throw new AppError("NOT_FOUND", "Data tagihan tidak ditemukan.");
  }

  return tagihan;
};
