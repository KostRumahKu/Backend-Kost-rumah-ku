import cron from "node-cron";
import Pengguna from "../models/pengguna-model.js";
import Kamar from "../models/kamar-model.js";
import Tagihan from "../models/tagihan-model.js";
import Pengajuan from "../models/pengajuan-model.js";
import { kirimEmail } from "../utils/mail-service.js";
import {
  templateTagihanBaru,
  templateNotifikasiKeluarAdmin,
  templateBookingBatalOtomatis,
} from "../utils/email-templates.js";
import Pemesanan from "../models/pemesanan-model.js";
import {
  ADMIN_EMAIL,
  ADMIN_DASHBOARD_URL,
  APP_NAME,
} from "../config/app-config.js";

// ===== H-10 =====
export const generateTagihanBulanan = async () => {
  console.log("Cron job berhasil berjalan");

  const hariIni = new Date();
  const bulanDepan = new Date(hariIni.getFullYear(), hariIni.getMonth() + 1, 1);
  const namaBulanDepan = bulanDepan.toLocaleString("id-ID", {
    month: "long",
    year: "numeric",
  });

  // PATOKAN DEADLINE: Tanggal 2 Bulan Depan Jam 23:59:59
  const jatuhTempo = new Date(
    bulanDepan.getFullYear(),
    bulanDepan.getMonth(),
    2,
    23,
    59,
    59,
  );

  const penyewaAktif = await Pengguna.find({
    peran: "penyewa",
    "id-kamar": { $ne: null },
  });

  for (const penyewa of penyewaAktif) {
    // Jika penyewa sudah bayar di muka hingga melewati jatuh tempo bulan depan, lewati
    if (
      penyewa["tanggal-berakhir"] &&
      new Date(penyewa["tanggal-berakhir"]) > jatuhTempo
    ) {
      continue;
    }

    const tagihanAda = await Tagihan.findOne({
      "id-pengguna": penyewa._id,
      "bulan-tagihan": namaBulanDepan,
      status: { $ne: "dibatalkan" },
    });

    if (!tagihanAda) {
      const kamar = await Kamar.findById(penyewa["id-kamar"]);
      if (!kamar) continue;

      const nomorInvoice = `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      const tagihanBaru = new Tagihan({
        "id-pengguna": penyewa._id,
        "nama-penyewa": penyewa["nama-lengkap"],
        "id-kamar": kamar._id,
        "nomor-tagihan": nomorInvoice,
        "bulan-tagihan": namaBulanDepan,
        "jumlah-tagihan": kamar.harga,
        "tanggal-jatuh-tempo": jatuhTempo,
        status: "belum-bayar",
      });

      await tagihanBaru.save();

      // Email H-10 Tagihan Terbit
      kirimEmail({
        to: penyewa.email,
        subject: `[Tagihan Terbit] Sewa Kost Periode ${namaBulanDepan}`,
        html: templateTagihanBaru(
          penyewa["nama-lengkap"],
          nomorInvoice,
          namaBulanDepan,
          kamar.harga,
          jatuhTempo,
        ),
      }).catch((err) =>
        console.error(
          `[CRON MAIL ERROR] Gagal email ke ${penyewa.email}:`,
          err.message,
        ),
      );

      console.log(
        `✅ [CRON] Tagihan ${namaBulanDepan} berhasil dibuat untuk ${penyewa["nama-lengkap"]}`,
      );
    }
  }
};

// ===== reminder hari H ======
export const kirimPengingatTagihan = async (tipePengingat) => {
  console.log(`Cron job tagihan hari H: ${tipePengingat}`);

  const sekarang = new Date();
  const filterTagihan = { status: "belum-bayar" };

  if (tipePengingat === "LATE") {
    // HANYA tagihan yang tanggal-jatuh-tempo-nya benar-benar sudah terlewati
    filterTagihan["tanggal-jatuh-tempo"] = { $lt: sekarang };
  } else if (tipePengingat === "H-1") {
    const batasH1 = new Date(sekarang.getTime() + 2 * 24 * 60 * 60 * 1000);
    filterTagihan["tanggal-jatuh-tempo"] = {
      $gte: sekarang,
      $lte: batasH1,
    };
  } else if (tipePengingat === "H-3") {
    const batasH3 = new Date(sekarang.getTime() + 4 * 24 * 60 * 60 * 1000);
    filterTagihan["tanggal-jatuh-tempo"] = {
      $gte: sekarang,
      $lte: batasH3,
    };
  }

  const tagihanBelumLunas = await Tagihan.find(filterTagihan);

  for (const tagihan of tagihanBelumLunas) {
    const penyewa = await Pengguna.findById(tagihan["id-pengguna"]);
    if (!penyewa) continue;

    let subjek = "";
    if (tipePengingat === "H-3") {
      subjek = `[Pengingat H-3] Tagihan Kost ${tagihan["bulan-tagihan"]} Jatuh Tempo 2 Hari Lagi`;
    } else if (tipePengingat === "H-1") {
      subjek = `[PENTING H-1] Besok Batas Akhir Pembayaran Kost ${tagihan["bulan-tagihan"]}`;
    } else if (tipePengingat === "LATE") {
      subjek = `[TERLAMBAT] Tagihan Kost ${tagihan["bulan-tagihan"]} Telah Melewati Jatuh Tempo`;
      tagihan.status = "terlambat";
      await tagihan.save();
      penyewa["status-akun"] = "ditangguhkan";
      await penyewa.save();
    }

    kirimEmail({
      to: penyewa.email,
      subject: subjek,
      html: templateTagihanBaru(
        penyewa["nama-lengkap"],
        tagihan["nomor-tagihan"],
        tagihan["bulan-tagihan"],
        tagihan["jumlah-tagihan"],
        tagihan["tanggal-jatuh-tempo"],
      ),
    }).catch((err) =>
      console.error(
        `[REMINDER ERROR] Email ke ${penyewa.email} gagal:`,
        err.message,
      ),
    );
  }
};

export const notifikasiEksekusiHariIniAdmin = async () => {
  console.log("[CRON] Mengecek jadwal eksekusi pengajuan (Check-out/Pindah) hari ini...");
  try {
    const hariIniAwal = new Date();
    hariIniAwal.setHours(0, 0, 0, 0);
    
    const hariIniAkhir = new Date();
    hariIniAkhir.setHours(23, 59, 59, 999);

    const daftarEksekusiHariIni = await Pengajuan.find({
      "jenis-pengajuan": { $in: ["berhenti-sewa", "pindah-kamar"] },
      status: "disetujui",
      "tanggal-target": {
        $gte: hariIniAwal,
        $lte: hariIniAkhir
      }
    }).populate("id-pengguna", "nama-lengkap");

    if (daftarEksekusiHariIni.length > 0) {
      for (const pengajuan of daftarEksekusiHariIni) {
        const namaPenyewa = pengajuan["id-pengguna"]["nama-lengkap"];
        const jenis = pengajuan["jenis-pengajuan"];
        const kamarLama = pengajuan["id-kamar-sekarang"];
        const kamarBaru = pengajuan["id-kamar-tujuan"]; 
        
        const tglFormat = new Date(pengajuan["tanggal-target"]).toLocaleDateString("id-ID", {
          day: "numeric", month: "long", year: "numeric"
        });

        const subjekEmail = jenis === "berhenti-sewa" 
          ? `[PENTING] Jadwal Check-out Hari Ini: Kamar ${kamarLama}`
          : `[PENTING] Jadwal Pindah Kamar Hari Ini: ${kamarLama} -> ${kamarBaru}`;

        await kirimEmail({
          to: ADMIN_EMAIL,
          subject: subjekEmail,
          html: templateNotifikasiKeluarAdmin(namaPenyewa, kamarLama, kamarBaru, jenis, tglFormat, ADMIN_DASHBOARD_URL)
        });
        
        console.log(`✅ [CRON] Email notifikasi eksekusi kamar ${kamarLama} terkirim ke Admin.`);
      }
    } else {
      console.log("[CRON] Tidak ada jadwal check-out atau pindah kamar untuk hari ini.");
    }
  } catch (error) {
    console.error("[CRON ERROR] Gagal menjalankan pengecekan hari-H eksekusi:", error);
  }
};

export const bersihkanPesananKadaluarsa = async () => {
  try {
    const sekarang = new Date();
    
    const pesananExpired = await Pemesanan.find({
      status: "menunggu-pembayaran",
      "batas-waktu-bayar": { $lt: sekarang }
    }).populate("id-pengguna").populate("id-kamar");

    for (const pesanan of pesananExpired) {
      const pengguna = pesanan["id-pengguna"];
      const kamar = pesanan["id-kamar"];

      if (pengguna && kamar) {
         const htmlBatal = templateBookingBatalOtomatis(pengguna["nama-lengkap"], kamar["nama-kamar"]);
         
         await kirimEmail({
           to: pengguna.email,
           subject: `Pesanan Kamar Dibatalkan (Waktu Pembayaran Habis) - ${APP_NAME}`,
           html: htmlBatal
         }).catch(err => console.error(`[Cron] Gagal kirim email batal ke ${pengguna.email}:`, err));
      }

      if (kamar) {
        await Kamar.findByIdAndUpdate(kamar._id, { $set: { status: "kosong" } });
      }
      
      if (pengguna) {
        await Pengguna.findByIdAndDelete(pengguna._id);
      }
      
      await Pemesanan.findByIdAndDelete(pesanan._id);
    }

    if (pesananExpired.length > 0) {
      console.log(`[Cron] 🧹 Berhasil membersihkan ${pesananExpired.length} pesanan kadaluarsa (Clean Slate) dan mengirim notifikasi.`);
    }
  } catch (error) {
    console.error("[Cron] ❌ Error saat membersihkan pesanan kadaluarsa:", error);
  }
};
// ==== JADWAL CRON JOB (08:00 WIB) ====
export const inisialisasiCronJob = () => {
  const opsiWIB = { timezone: "Asia/Jakarta" };
  // Tanggal 23 Jam 08:00 Pagi -> Generate Tagihan Bulan Depan (H-10)
  cron.schedule("0 8 23 * *", () => generateTagihanBulanan(), opsiWIB);

  // Tanggal 30/31 Jam 08:00 Pagi -> Pengingat H-3
  cron.schedule("0 8 30 * *", () => kirimPengingatTagihan("H-3"), opsiWIB);

  // Tanggal 1 Jam 08:00 Pagi -> Pengingat H-1 (Besok Deadline)
  cron.schedule("0 8 1 * *", () => kirimPengingatTagihan("H-1"), opsiWIB);

  // Tanggal 3 Jam 08:00 Pagi -> Pengingat Keterlambatan (H+1)
  cron.schedule("0 8 3 * *", () => kirimPengingatTagihan("LATE"), opsiWIB);

  // Jam 07:00 Pagi -> Notifikasi Check-out ke Admin
  cron.schedule("0 7 * * *", () => notifikasiEksekusiHariIniAdmin(), opsiWIB);

  // setiap 5 menit cek pesanan id yang sudah kadaluarsa
  cron.schedule("*/5 * * * *", async () => { await bersihkanPesananKadaluarsa(); }, opsiWIB,);

  console.log("semua jadwal cron job berhasil dijalankan!");
};