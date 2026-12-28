import PDFDocument from "pdfkit";
import Tagihan from "../models/tagihan-model.js";
import { ambilRiwayatKas } from "../services/admin-services/admin-kas-kost-service.js";
import { AppError } from "../errors.js";
import {
  ADMIN_NAME,
  APP_NAME,
  BUSINESS_ADDRESS,
  BUSINESS_EMAIL,
  BUSINESS_OPERATING_HOURS,
  BUSINESS_PHONE,
  BUSINESS_SOCIAL,
  BUSINESS_WHATSAPP,
  OWNER_EMAIL,
} from "../config/app-config.js";

const formatRupiahId = (angka) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(angka || 0);

const formatTanggalId = (isoDate, denganJam = false) => {
  if (!isoDate) return "-";
  const opsi = {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "long",
    year: "numeric",
  };
  if (denganJam) {
    opsi.hour = "2-digit";
    opsi.minute = "2-digit";
  }
  return new Date(isoDate).toLocaleDateString("id-ID", opsi);
};

export const generateLaporanKeuanganPemilikPdf = async (query = {}) => {
  const hasilKas = await ambilRiwayatKas(query);
  const { ringkasan, transaksi } = hasilKas;
  const filterAktif = hasilKas["filter-aktif"];
  const rekapBulanan = hasilKas["rekap-bulanan"] || null;

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A4", margin: 50 });
      const buffers = [];

      doc.on("data", (chunk) => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", (err) => reject(err));

      // Header Kop Bisnis
      doc
        .fontSize(20)
        .font("Helvetica-Bold")
        .text(APP_NAME.toUpperCase(), 50, 45, { align: "right" });
      doc
        .fontSize(9)
        .font("Helvetica")
        .text(BUSINESS_ADDRESS, { align: "right" });
      doc.text(`Telepon: ${BUSINESS_PHONE} | Email: ${BUSINESS_EMAIL}`, {
        align: "right",
      });
      doc.moveDown(1);

      doc.moveTo(50, doc.y).lineTo(545, doc.y).lineWidth(1.5).stroke();
      doc.moveDown(1.2);

      // Judul Laporan & Info Periode
      doc
        .fontSize(15)
        .font("Helvetica-Bold")
        .text("LAPORAN KEUANGAN KAS KOST", 50, doc.y);

      let labelPeriode = "Semua Waktu (Keseluruhan)";
      if (filterAktif && typeof filterAktif === "object") {
        if (filterAktif.keterangan) {
          labelPeriode = filterAktif.keterangan;
        } else if (filterAktif.dari && filterAktif.sampai) {
          labelPeriode = `${formatTanggalId(filterAktif.dari)} s.d. ${formatTanggalId(filterAktif.sampai)}`;
        } else if (filterAktif.periode) {
          labelPeriode = `Periode: ${filterAktif.periode.toUpperCase()}`;
        }
      }

      doc
        .fontSize(9.5)
        .font("Helvetica")
        .fillColor("#444444")
        .text(`Periode Laporan : ${labelPeriode}`)
        .text(`Tanggal Cetak   : ${formatTanggalId(new Date(), true)} WIB`);
      doc.fillColor("black").moveDown(1);

      // Kartu Ringkasan 3 Kolom
      const cardTop = doc.y;
      const cardWidth = 158;
      const cardHeight = 52;
      const gap = 10.5;

      const kartuData = [
        {
          judul: "TOTAL PEMASUKAN",
          nilai: formatRupiahId(ringkasan["total-pemasukan"]),
          warna: "#1b5e20",
          bg: "#f1f8e9",
        },
        {
          judul: "TOTAL PENGELUARAN",
          nilai: formatRupiahId(ringkasan["total-pengeluaran"]),
          warna: "#b71c1c",
          bg: "#ffebee",
        },
        {
          judul: "SELISIH / SALDO PERIODE",
          nilai: formatRupiahId(ringkasan.selisih),
          warna: "#0d47a1",
          bg: "#e3f2fd",
        },
      ];

      kartuData.forEach((item, idx) => {
        const x = 50 + idx * (cardWidth + gap);
        doc
          .rect(x, cardTop, cardWidth, cardHeight)
          .fillAndStroke(item.bg, "#d0d0d0");
        doc
          .fillColor("#555555")
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .text(item.judul, x + 10, cardTop + 10, { width: cardWidth - 20 });
        doc
          .fillColor(item.warna)
          .font("Helvetica-Bold")
          .fontSize(11)
          .text(item.nilai, x + 10, cardTop + 26, { width: cardWidth - 20 });
      });

      doc.fillColor("black");
      doc.y = cardTop + cardHeight + 18;

      // Tabel Rekap Bulanan (jika laporan lintas bulan)
      if (rekapBulanan && rekapBulanan.length > 0) {
        doc
          .font("Helvetica-Bold")
          .fontSize(11)
          .text("Ringkasan Per Bulan", 50, doc.y);
        doc.moveDown(0.5);

        const rekapHeaderY = doc.y;
        doc
          .rect(50, rekapHeaderY, 495, 22)
          .fillAndStroke("#eeeeee", "#cccccc");
        doc.fillColor("black").font("Helvetica-Bold").fontSize(8.5);
        doc.text("Bulan", 58, rekapHeaderY + 6);
        doc.text("Pemasukan", 180, rekapHeaderY + 6, {
          width: 110,
          align: "right",
        });
        doc.text("Pengeluaran", 300, rekapHeaderY + 6, {
          width: 110,
          align: "right",
        });
        doc.text("Selisih", 420, rekapHeaderY + 6, {
          width: 115,
          align: "right",
        });

        let currY = rekapHeaderY + 28;
        doc.font("Helvetica").fontSize(8.5);
        for (const bln of rekapBulanan) {
          if (currY > 740) {
            doc.addPage();
            currY = 50;
          }
          doc.text(bln.label, 58, currY);
          doc.text(formatRupiahId(bln.pemasukan), 180, currY, {
            width: 110,
            align: "right",
          });
          doc.text(formatRupiahId(bln.pengeluaran), 300, currY, {
            width: 110,
            align: "right",
          });
          doc.text(formatRupiahId(bln.selisih), 420, currY, {
            width: 115,
            align: "right",
          });
          currY += 18;
        }

        doc.y = currY + 10;
      }

      // Tabel Rincian Mutasi Kas
      if (doc.y > 680) {
        doc.addPage();
        doc.y = 50;
      }

      doc
        .font("Helvetica-Bold")
        .fontSize(11)
        .text(
          `Rincian Transaksi Kas (${ringkasan["jumlah-transaksi"]} Transaksi)`,
          50,
          doc.y,
        );
      doc.moveDown(0.5);

      const gambarHeaderTabel = (yPos) => {
        doc.rect(50, yPos, 495, 22).fillAndStroke("#f5f5f5", "#cccccc");
        doc.fillColor("black").font("Helvetica-Bold").fontSize(8.5);
        doc.text("Tanggal", 56, yPos + 6);
        doc.text("Tipe", 135, yPos + 6);
        doc.text("Keterangan", 200, yPos + 6);
        doc.text("Nominal", 435, yPos + 6, { width: 102, align: "right" });
      };

      gambarHeaderTabel(doc.y);
      let rowY = doc.y + 28;
      doc.font("Helvetica").fontSize(8.2);

      if (transaksi.length === 0) {
        doc
          .fillColor("#666666")
          .text(
            "Tidak ada catatan transaksi kas pada periode yang dipilih.",
            56,
            rowY,
          );
      } else {
        for (const trx of transaksi) {
          const teksKet = trx.keterangan || "-";
          const tinggiBaris = Math.max(
            20,
            doc.heightOfString(teksKet, { width: 225 }) + 8,
          );

          if (rowY + tinggiBaris > 755) {
            doc.addPage();
            gambarHeaderTabel(50);
            rowY = 78;
            doc.font("Helvetica").fontSize(8.2);
          }

          const isMasuk = trx["tipe-transaksi"] === "pemasukan";
          doc
            .fillColor("black")
            .text(formatTanggalId(trx["tanggal-transaksi"]), 56, rowY, {
              width: 75,
            });
          doc
            .fillColor(isMasuk ? "#1b5e20" : "#b71c1c")
            .text(isMasuk ? "PEMASUKAN" : "PENGELUARAN", 135, rowY, {
              width: 62,
            });
          doc.fillColor("black").text(teksKet, 200, rowY, { width: 225 });
          doc
            .fillColor(isMasuk ? "#1b5e20" : "#b71c1c")
            .text(
              `${isMasuk ? "+" : "-"} ${formatRupiahId(trx.nominal)}`,
              435,
              rowY,
              { width: 102, align: "right" },
            );

          doc
            .moveTo(50, rowY + tinggiBaris - 4)
            .lineTo(545, rowY + tinggiBaris - 4)
            .lineWidth(0.4)
            .strokeColor("#e5e5e5")
            .stroke();

          rowY += tinggiBaris;
        }
      }

      doc
        .fontSize(8)
        .fillColor("#888888")
        .text(
          `Dokumen laporan keuangan ini digenerate otomatis oleh Sistem Manajemen ${APP_NAME}.`,
          50,
          doc.page.height - 50,
          { align: "center", width: 495 },
        );

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
};

export const generateInvoiceTagihanPemilikPdf = async (idTagihan) => {
  const tagihan = await Tagihan.findById(idTagihan)
    .populate("id-pengguna", "nama-lengkap email nomor-telepon")
    .populate("id-kamar", "nama-kamar tipe-kamar lantai")
    .populate("rekening-tujuan", "nama-bank nomor-rekening nama-pemilik jenis");

  if (!tagihan) {
    throw new AppError("NOT_FOUND", "Data tagihan tidak ditemukan.");
  }

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A4", margin: 50 });
      const buffers = [];

      doc.on("data", (chunk) => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", (err) => reject(err));

      const formatRupiah = formatRupiahId(tagihan["jumlah-tagihan"]);
      const tglDibuat = formatTanggalId(tagihan["dibuat-pada"]);
      const tglJatuhTempo = formatTanggalId(tagihan["tanggal-jatuh-tempo"]);
      const tglBayar = formatTanggalId(tagihan["diperbarui-pada"]);
      const isLunas = tagihan.status === "lunas";

      doc
        .fontSize(22)
        .font("Helvetica-Bold")
        .text(APP_NAME.toUpperCase(), 50, 50, { align: "right" });
      doc
        .fontSize(10)
        .font("Helvetica")
        .text(BUSINESS_ADDRESS, { align: "right" });
      doc.text(`Telepon: ${BUSINESS_PHONE} | Email: ${BUSINESS_EMAIL}`, {
        align: "right",
      });
      doc.moveDown(1.5);

      doc.moveTo(50, doc.y).lineTo(545, doc.y).lineWidth(1.5).stroke();
      doc.moveDown(2);

      doc
        .fontSize(16)
        .font("Helvetica-Bold")
        .text(
          isLunas ? "KUITANSI PEMBAYARAN" : "INVOICE TAGIHAN",
          50,
          doc.y,
        );
      doc.moveDown(1.5);
      const topGridY = doc.y;

      doc
        .fontSize(10)
        .font("Helvetica-Bold")
        .text("Informasi Tagihan:", 50, topGridY);
      doc
        .font("Helvetica")
        .text("Nomor Invoice", 50, topGridY + 15)
        .text(`: ${tagihan["nomor-tagihan"]}`, 130, topGridY + 15);
      doc
        .text("Tanggal Terbit", 50, topGridY + 30)
        .text(`: ${tglDibuat}`, 130, topGridY + 30);
      doc
        .text("Jatuh Tempo", 50, topGridY + 45)
        .text(`: ${tglJatuhTempo}`, 130, topGridY + 45);

      const rek = tagihan["rekening-tujuan"];
      let infoPembayaran = "-";
      if (rek) {
        infoPembayaran = `${rek["nama-bank"]} (${rek["nomor-rekening"]} a.n ${rek["nama-pemilik"]})`;
      } else if (tagihan["metode-pembayaran"]) {
        infoPembayaran = tagihan["metode-pembayaran"];
      } else if (isLunas) {
        infoPembayaran = "Tunai / Terverifikasi Admin";
      }

      let currentLeftY = topGridY + 60;
      if (isLunas) {
        doc
          .text("Tanggal Lunas", 50, currentLeftY)
          .text(`: ${tglBayar}`, 130, currentLeftY);
        currentLeftY += 15;
      }

      const teksMetodeBayar = `: ${infoPembayaran}`;
      doc
        .text("Metode Bayar", 50, currentLeftY)
        .text(teksMetodeBayar, 130, currentLeftY, { width: 165 });

      const tinggiMetodeBayar = doc.heightOfString(teksMetodeBayar, {
        width: 165,
      });
      const statusY = currentLeftY + Math.max(15, tinggiMetodeBayar + 4);

      doc.font("Helvetica-Bold").text("Status", 50, statusY);
      doc
        .fillColor(isLunas ? "green" : "red")
        .text(`: ${tagihan.status.toUpperCase()}`, 130, statusY);
      doc.fillColor("black");

      const rightColX = 300;
      const peng = tagihan["id-pengguna"];

      const namaPenyewaTampil = peng
        ? peng["nama-lengkap"]
        : tagihan["nama-penyewa"] || "Mantan Penyewa";
      const idPenggunaTampil = peng
        ? peng._id
        : "(Akun Telah Dihapus / Checkout)";
      const teleponTampil = peng ? peng["nomor-telepon"] : "-";
      const emailTampil = peng ? peng.email : "-";

      doc
        .font("Helvetica-Bold")
        .text("Ditagihkan Kepada:", rightColX, topGridY);
      doc
        .font("Helvetica")
        .text("ID Penyewa", rightColX, topGridY + 15)
        .text(`: ${idPenggunaTampil}`, rightColX + 75, topGridY + 15);
      doc
        .text("Nama", rightColX, topGridY + 30)
        .text(`: ${namaPenyewaTampil}`, rightColX + 75, topGridY + 30);
      doc
        .text("No. HP", rightColX, topGridY + 45)
        .text(`: ${teleponTampil}`, rightColX + 75, topGridY + 45);
      doc
        .text("Email", rightColX, topGridY + 60)
        .text(`: ${emailTampil}`, rightColX + 75, topGridY + 60);

      const tableTop = Math.max(statusY, topGridY + 60) + 40;
      doc.rect(50, tableTop, 495, 25).fillAndStroke("#f5f5f5", "#cccccc");
      doc.fillColor("black").font("Helvetica-Bold").fontSize(10);
      doc.text("Deskripsi Layanan", 60, tableTop + 7);
      doc.text("Periode Bayar", 260, tableTop + 7);
      doc.text("Lantai / Tipe", 350, tableTop + 7);
      doc.text("Total", 440, tableTop + 7, { width: 95, align: "right" });

      const rowY = tableTop + 35;
      const kmr = tagihan["id-kamar"];
      const namaKamarTampil = kmr
        ? `Sewa Kamar ${kmr["nama-kamar"]}`
        : "Sewa Kamar";
      const tipeKamarTampil = kmr
        ? `Lt. ${kmr.lantai} / ${kmr["tipe-kamar"].toUpperCase()}`
        : "-";

      doc.font("Helvetica");
      doc.text(namaKamarTampil, 60, rowY, { width: 190 });
      doc.text(tagihan["bulan-tagihan"], 260, rowY);
      doc.text(tipeKamarTampil, 350, rowY);
      doc.text(formatRupiah, 440, rowY, { width: 95, align: "right" });

      const totalY = rowY + 30;
      doc.moveTo(50, totalY - 10).lineTo(545, totalY - 10).lineWidth(1).stroke();
      doc.font("Helvetica-Bold").fontSize(12);
      doc.text("TOTAL BAYAR", 260, totalY);
      doc.text(formatRupiah, 440, totalY, { width: 95, align: "right" });

      const noteY = totalY + 60;
      const boxX = 50;
      const boxY = noteY;
      const boxWidth = 240;
      const boxHeight = 110;

      doc
        .rect(boxX, boxY, boxWidth, boxHeight)
        .fillAndStroke("#fafafa", "#e0e0e0");
      doc.fillColor("black");

      doc
        .fontSize(9)
        .font("Helvetica-Bold")
        .text(
          `Pusat Bantuan & Kontak ${ADMIN_NAME}:`,
          boxX + 10,
          boxY + 10,
        );

      const drawPhoneIcon = (x, y) => {
        doc.save().lineWidth(1).strokeColor("#2e7d32");
        doc.roundedRect(x, y, 10, 14, 2).stroke();
        doc.circle(x + 5, y + 11, 1).fill("#2e7d32");
        doc.restore();
      };

      const drawEmailIcon = (x, y) => {
        doc.save().lineWidth(1).strokeColor("#1565c0");
        doc.rect(x, y + 2, 12, 9).stroke();
        doc
          .moveTo(x, y + 2)
          .lineTo(x + 6, y + 7)
          .lineTo(x + 12, y + 2)
          .stroke();
        doc.restore();
      };

      const drawWebIcon = (x, y) => {
        doc.save().lineWidth(1).strokeColor("#c2185b");
        doc.circle(x + 6, y + 7, 6).stroke();
        doc.ellipse(x + 6, y + 7, 2.5, 6).stroke();
        doc.moveTo(x, y + 7).lineTo(x + 12, y + 7).stroke();
        doc.restore();
      };

      drawPhoneIcon(boxX + 10, boxY + 30);
      doc
        .font("Helvetica")
        .fontSize(8)
        .text(`WhatsApp: ${BUSINESS_WHATSAPP}`, boxX + 28, boxY + 31);

      drawEmailIcon(boxX + 10, boxY + 50);
      doc
        .font("Helvetica")
        .fontSize(8)
        .text(`Email: ${OWNER_EMAIL}`, boxX + 28, boxY + 51);

      drawWebIcon(boxX + 10, boxY + 70);
      doc
        .font("Helvetica")
        .fontSize(8)
        .text(`IG / Sosmed: ${BUSINESS_SOCIAL}`, boxX + 28, boxY + 71);

      doc
        .fontSize(7)
        .fillColor("#666666")
        .text(
          `Operasional: ${BUSINESS_OPERATING_HOURS}`,
          boxX + 10,
          boxY + 90,
        );
      doc.fillColor("black");

      const rightNotesX = 305;
      doc
        .fontSize(10)
        .font("Helvetica-Bold")
        .text("Keterangan & Catatan:", rightNotesX, noteY);

      doc.font("Helvetica").fontSize(8.5);
      if (isLunas) {
        doc.text(
          `Pembayaran telah diverifikasi dan diterima oleh pengelola ${APP_NAME}.`,
          rightNotesX,
          noteY + 15,
          { width: 240 },
        );
        doc.text(
          "Terima kasih atas pembayaran Anda yang tepat waktu.",
          rightNotesX,
          noteY + 38,
          { width: 240 },
        );
      } else {
        doc.text(
          "Harap segera melakukan pembayaran sebelum tanggal jatuh tempo agar terhindar dari penangguhan akun.",
          rightNotesX,
          noteY + 15,
          { width: 240 },
        );
        doc.text(
          "Pembayaran tunai langsung kepada Admin / Transfer ke rekening resmi.",
          rightNotesX,
          noteY + 45,
          { width: 240 },
        );
      }

      doc.fontSize(8).fillColor("#888888");
      doc.text(
        `Dokumen ini diterbitkan secara elektronik oleh Sistem Manajemen ${APP_NAME} dan bertindak sebagai bukti transaksi yang sah.`,
        50,
        doc.page.height - 60,
        { align: "center", width: 495 },
      );

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
};