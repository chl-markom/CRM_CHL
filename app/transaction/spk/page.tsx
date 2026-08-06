'use client';
import TransactionScreen from '@/components/TransactionScreen';

export default function Page() {
  return (
    <TransactionScreen
      tahap="SPK"
      kolomKhusus="dokumen"
      penjelasan="Surat Pemesanan Rumah sudah ditandatangani. Untuk pembeli KPR, berkas dilengkapi di tahap ini sebelum diajukan ke bank."
    />
  );
}
