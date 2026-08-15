'use server';

import { gantiKataSandiSendiri } from '@/lib/auth';

export interface StatusGanti {
  pesan: string;
  berhasil: boolean;
}

export async function aksiGantiKataSandi(_sebelumnya: StatusGanti, form: FormData): Promise<StatusGanti> {
  const hasil = await gantiKataSandiSendiri(
    String(form.get('lama') ?? ''),
    String(form.get('baru') ?? ''),
    String(form.get('ulangi') ?? ''),
  );
  return hasil.ok
    ? { berhasil: true, pesan: 'Kata sandi diganti. Pakai yang baru saat masuk berikutnya.' }
    : { berhasil: false, pesan: hasil.pesan };
}
