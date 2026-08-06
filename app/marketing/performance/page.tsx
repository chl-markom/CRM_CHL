'use client';
import SourceScreen from '@/components/SourceScreen';

export default function Page() {
  return (
    <SourceScreen
      sudut="kualitas"
      penjelasan="Kualitas lead per sumber, diurutkan menurut skor rata-rata. Sumber berskor tinggi dengan volume kecil biasanya layak diperbesar."
    />
  );
}
