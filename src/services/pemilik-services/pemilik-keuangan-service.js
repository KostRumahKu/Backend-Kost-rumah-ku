import {
  ambilRingkasanKas,
  ambilRiwayatKas,
} from "../admin-services/admin-kas-kost-service.js";

export const ambilKeuanganPemilik = async (query = {}) => {
  return await ambilRiwayatKas(query);
};

export const ambilRingkasanKeuanganPemilik = async (query = {}) => {
  return await ambilRingkasanKas(query);
};
