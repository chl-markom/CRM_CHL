'use client';

import { useApp } from '@/lib/app-state';

/**
 * Approval diskon — a discount past the role's limit cannot be booked
 * silently (PRD §6): the booking is saved as "menunggu approval" and the
 * unit stays locked while the supervisor decides.
 */
export default function DiscountDialog() {
  const { setDialog, flash } = useApp();
  const muted = { color: 'color-mix(in srgb, var(--color-text) 55%, transparent)' };

  return (
    <div className="dialog-backdrop" style={{ zIndex: 30 }} role="dialog" aria-modal="true">
      <div className="dialog">
        <div className="dialog-title">Diskon melewati batas Anda</div>
        <div className="dialog-body">
          <p style={{ marginBottom: 12 }}>
            Diskon 7,5% pada Unit A-07 melebihi batas Sales Executive (5%). Booking akan tersimpan sebagai{' '}
            <b>menunggu approval</b> supervisor; unit tetap terkunci selama proses.
          </p>
          <table className="table" style={{ fontSize: 13 }}>
            <tbody>
              <tr>
                <td style={muted}>Harga jual</td>
                <td style={{ textAlign: 'right' }}>Rp 812.000.000</td>
              </tr>
              <tr>
                <td style={muted}>Diskon diminta</td>
                <td style={{ textAlign: 'right' }}>7,5% · Rp 60.900.000</td>
              </tr>
              <tr>
                <td style={muted}>Approver</td>
                <td style={{ textAlign: 'right' }}>Supervisor Tim 1</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="dialog-actions">
          <button type="button" onClick={() => setDialog(false)} className="btn btn-secondary">
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              setDialog(false);
              flash('Approval diajukan ke Supervisor Tim 1 · unit tetap terkunci');
            }}
            className="btn btn-primary"
          >
            Ajukan approval
          </button>
        </div>
      </div>
    </div>
  );
}
