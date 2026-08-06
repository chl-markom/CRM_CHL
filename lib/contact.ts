/**
 * Tautan WhatsApp dan telepon.
 *
 * Tombol "WhatsApp" dan "Telepon" tidak butuh backend — keduanya cukup membuka
 * aplikasi di perangkat sales. Yang perlu dijaga hanya bentuk nomornya.
 */

/**
 * Nomor Indonesia ke format internasional tanpa tanda: `0812…` → `62812…`.
 * Mengembalikan `null` bila nomornya tersamar (mengandung `•`) atau terlalu
 * pendek — data contoh memakai nomor bertopeng, dan tautan ke nomor yang tidak
 * lengkap hanya akan membuka percakapan kosong ke nomor asing.
 */
export function nomorWa(hp: string): string | null {
  if (!hp || hp.includes('•')) return null;
  const digit = hp.replace(/\D/g, '');
  if (digit.length < 9) return null;
  if (digit.startsWith('62')) return digit;
  if (digit.startsWith('0')) return `62${digit.slice(1)}`;
  return `62${digit}`;
}

/** `https://wa.me/…` dengan pesan awal terisi, atau `null` bila nomornya tidak sah. */
export function tautanWa(hp: string, pesan?: string): string | null {
  const n = nomorWa(hp);
  if (!n) return null;
  return `https://wa.me/${n}${pesan ? `?text=${encodeURIComponent(pesan)}` : ''}`;
}

export function tautanTelepon(hp: string): string | null {
  const n = nomorWa(hp);
  return n ? `tel:+${n}` : null;
}

/**
 * Templat pesan pembuka. Variabelnya diisi dari data lead — inilah yang
 * dijanjikan tombol "Template WhatsApp" pada prototipe.
 */
export function templatWa(lead: { nama: string; cluster?: string; budget?: string }): string {
  const bagian = [
    `Selamat pagi ${lead.nama}, saya dari tim penjualan Rumah CRM.`,
    lead.cluster ? `Terima kasih atas ketertarikan Anda pada ${lead.cluster}.` : '',
    lead.budget ? `Untuk kisaran ${lead.budget}, ada beberapa pilihan unit yang cocok.` : '',
    'Boleh saya kirimkan detail dan simulasi angsurannya?',
  ];
  return bagian.filter(Boolean).join(' ');
}
