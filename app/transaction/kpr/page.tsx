'use client';
import TransactionScreen from '@/components/TransactionScreen';

export default function Page() {
  return (
    <TransactionScreen
      tahap="Pengajuan KPR"
      kolomKhusus="kpr"
      penjelasan="Berkas sedang di bank. KPR ditolak adalah penyebab batal nomor satu, jadi tahap ini yang paling perlu dipantau harian."
    />
  );
}
