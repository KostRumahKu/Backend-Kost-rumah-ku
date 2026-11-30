import Kamar from "../../models/kamar-model.js";
import Tagihan from "../../models/tagihan-model.js";
import { ambilRingkasanKas } from "../admin-services/admin-kas-kost-service.js";
import { hitungRingkasanRating } from "../../utils/review-helper.js";

export const ambilDashboardPemilik = async () => {
  const [
    daftarKamar,
    ringkasanKasTotal,
    ringkasanKasBulanIni,
    ringkasanTagihanAgregasi,
    ringkasanRating,
  ] = await Promise.all([
    Kamar.find({ diarsipkan: { $ne: true } })
      .select("nama-kamar tipe-kamar harga status lantai")
      .lean(),
    ambilRingkasanKas({}),
    ambilRingkasanKas({ periode: "bulan-ini" }),
    Tagihan.aggregate([
      { $match: { status: { $ne: "dibatalkan" } } },
      {
        $group: {
          _id: "$status",
          jumlah: { $sum: 1 },
          totalNominal: { $sum: "$jumlah-tagihan" },
        },
      },
    ]),
    hitungRingkasanRating({ terisi: true }),
  ]);

  const totalKamar = daftarKamar.length;
  let kosong = 0;
  let terisi = 0;
  let dipesan = 0;
  let perbaikan = 0;
  let potensiPendapatanBulanan = 0;
  let pendapatanAktualTerisi = 0;

  const perTipe = {
    standart: { total: 0, kosong: 0, terisi: 0, dipesan: 0, perbaikan: 0 },
    tulip: { total: 0, kosong: 0, terisi: 0, dipesan: 0, perbaikan: 0 },
    amarilis: { total: 0, kosong: 0, terisi: 0, dipesan: 0, perbaikan: 0 },
  };

  for (const kmr of daftarKamar) {
    potensiPendapatanBulanan += kmr.harga || 0;
    const tipe = kmr["tipe-kamar"];

    if (perTipe[tipe]) {
      perTipe[tipe].total += 1;
    }

    if (kmr.status === "kosong") {
      kosong += 1;
      if (perTipe[tipe]) perTipe[tipe].kosong += 1;
    } else if (kmr.status === "terisi") {
      terisi += 1;
      pendapatanAktualTerisi += kmr.harga || 0;
      if (perTipe[tipe]) perTipe[tipe].terisi += 1;
    } else if (kmr.status === "dipesan") {
      dipesan += 1;
      if (perTipe[tipe]) perTipe[tipe].dipesan += 1;
    } else if (kmr.status === "perbaikan") {
      perbaikan += 1;
      if (perTipe[tipe]) perTipe[tipe].perbaikan += 1;
    }
  }

  const persentaseHunian =
    totalKamar > 0 ? Number(((terisi / totalKamar) * 100).toFixed(1)) : 0;

  const statistikTagihan = {
    "belum-bayar": { jumlah: 0, nominal: 0 },
    terlambat: { jumlah: 0, nominal: 0 },
    "menunggu-validasi": { jumlah: 0, nominal: 0 },
    lunas: { jumlah: 0, nominal: 0 },
  };

  for (const row of ringkasanTagihanAgregasi) {
    if (statistikTagihan[row._id]) {
      statistikTagihan[row._id].jumlah = row.jumlah;
      statistikTagihan[row._id].nominal = row.totalNominal;
    }
  }

  return {
    okupansi: {
      "total-kamar": totalKamar,
      kosong,
      terisi,
      dipesan,
      perbaikan,
      "persentase-hunian": persentaseHunian,
      "potensi-pendapatan-bulanan": potensiPendapatanBulanan,
      "pendapatan-kamar-terisi": pendapatanAktualTerisi,
      "rincian-per-tipe": perTipe,
    },
    keuangan: {
      "saldo-kas-keseluruhan": ringkasanKasTotal.saldo,
      "total-pemasukan-keseluruhan": ringkasanKasTotal["total-pemasukan"],
      "total-pengeluaran-keseluruhan": ringkasanKasTotal["total-pengeluaran"],
      "bulan-ini": {
        "total-pemasukan": ringkasanKasBulanIni["total-pemasukan"],
        "total-pengeluaran": ringkasanKasBulanIni["total-pengeluaran"],
        selisih: ringkasanKasBulanIni.saldo,
        "jumlah-transaksi": ringkasanKasBulanIni["jumlah-transaksi"],
      },
    },
    tagihan: statistikTagihan,
    "rating-kost": ringkasanRating,
  };
};
