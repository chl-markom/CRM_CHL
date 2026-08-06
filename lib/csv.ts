/**
 * Ekspor dan impor CSV.
 *
 * CSV, bukan `.xlsx`: Excel membuka CSV tanpa masalah, dan menulis format
 * biner sungguhan berarti menambah pustaka besar demi keuntungan yang tidak
 * dirasakan pengguna. Label tombolnya tetap menyebut Excel karena itu kata
 * yang dipakai orang di lapangan.
 */

/** Satu sel CSV. Rumus Excel dinetralkan — sel yang diawali `=` dieksekusi. */
function sel(v: unknown): string {
  const s = v == null ? '' : String(v);
  const aman = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(aman) ? `"${aman.replace(/"/g, '""')}"` : aman;
}

export function toCsv(kolom: string[], baris: unknown[][]): string {
  // BOM supaya Excel di Windows membaca UTF-8 — tanpa ini "Rp" dan nama
  // beraksen tampil rusak.
  return '﻿' + [kolom, ...baris].map((r) => r.map(sel).join(',')).join('\r\n');
}

/** Memicu unduhan di peramban. */
export function unduhCsv(namaBerkas: string, isi: string) {
  const blob = new Blob([isi], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaBerkas;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Dibebaskan setelah unduhan sempat dimulai.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Pembaca CSV yang menangani tanda kutip, koma di dalam sel, dan baris ganda.
 * Ditulis tangan, bukan `split(',')`: berkas dari Excel hampir selalu punya
 * sel berkutip, dan pemisah naif akan memecahnya di tempat yang salah.
 */
export function parseCsv(teks: string): string[][] {
  const bersih = teks.replace(/^﻿/, '');
  const baris: string[][] = [];
  let row: string[] = [];
  let sel = '';
  let dalamKutip = false;

  for (let i = 0; i < bersih.length; i++) {
    const c = bersih[i];

    if (dalamKutip) {
      if (c === '"') {
        // Dua kutip berturut-turut adalah satu kutip literal.
        if (bersih[i + 1] === '"') {
          sel += '"';
          i++;
        } else dalamKutip = false;
      } else sel += c;
      continue;
    }

    if (c === '"') dalamKutip = true;
    else if (c === ',') {
      row.push(sel);
      sel = '';
    } else if (c === '\n' || c === '\r') {
      // CRLF dihitung satu pemisah baris.
      if (c === '\r' && bersih[i + 1] === '\n') i++;
      row.push(sel);
      baris.push(row);
      row = [];
      sel = '';
    } else sel += c;
  }

  if (sel !== '' || row.length > 0) {
    row.push(sel);
    baris.push(row);
  }
  return baris.filter((r) => r.some((v) => v.trim() !== ''));
}

/**
 * Memetakan judul kolom berkas ke nama kolom aplikasi.
 *
 * Longgar dengan sengaja: berkas yang datang dari lapangan menulis "No HP",
 * "no_hp", "Telepon", atau "WhatsApp" untuk hal yang sama, dan menolak berkas
 * karena judulnya beda spasi hanya memindahkan pekerjaan ke manusia.
 */
export function petakanKolom(judul: string[], alias: Record<string, string[]>): Record<string, number> {
  const rapi = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const peta: Record<string, number> = {};
  judul.forEach((j, i) => {
    const k = rapi(j);
    for (const [kolom, namaLain] of Object.entries(alias)) {
      if (peta[kolom] != null) continue;
      if (namaLain.some((n) => rapi(n) === k)) peta[kolom] = i;
    }
  });
  return peta;
}
