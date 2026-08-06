'use client';
import TransactionScreen from '@/components/TransactionScreen';

export default function Page() {
  return (
    <TransactionScreen
      tahap="Booking"
      kolomKhusus="dokumen"
      penjelasan="Customer yang sudah membayar tanda jadi tetapi belum menandatangani SPK. Unitnya terkunci selama tahap ini; kelengkapan dokumen menentukan seberapa cepat bisa naik ke SPK."
    />
  );
}
