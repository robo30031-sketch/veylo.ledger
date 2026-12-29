import React from 'react';
import { Printer, X } from 'lucide-react';
import { BusinessProfile, Invoice } from '../types/models';
import { formatINR, formatShortDate } from '../utils/format';
import { TwinPathMark } from './TwinPathMark';

interface BusinessReceiptProps {
  invoice: Invoice | null;
  profile: BusinessProfile;
  onClose: () => void;
}

export const BusinessReceipt: React.FC<BusinessReceiptProps> = ({ invoice, profile, onClose }) => {
  if (!invoice) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d1b2a]/50 p-4 backdrop-blur-[2px] print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="Printable invoice receipt"
    >
      <div className="w-full max-w-md rounded-xl border border-[#e6e3dc] bg-white p-6 shadow-2xl print:max-w-none print:border-0 print:shadow-none">
        <div className="flex items-center justify-between border-b border-[#e6e3dc] pb-3 print:hidden">
          <h2 className="text-sm font-semibold text-[#0d1b2a]">Invoice Receipt</h2>
          <button type="button" onClick={onClose} aria-label="Close receipt" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 flex flex-col items-center text-center">
          <div className="mb-2 text-[#0d1b2a]">
            <TwinPathMark variant="monochrome" size={22} />
          </div>
          <h3 className="font-display text-lg font-bold text-[#0d1b2a]">{profile.name}</h3>
          {profile.address && <p className="mt-0.5 text-xs text-slate-500">{profile.address}</p>}
          <p className="mt-0.5 text-xs text-slate-500">
            {profile.phone ? `${profile.phone} · ` : ''}
            {profile.gstin ? `GSTIN: ${profile.gstin}` : 'Invoice'}
          </p>
        </div>
        <div className="mt-4 flex justify-between border-y border-dashed border-[#d4d0c7] py-2.5 text-xs text-slate-600">
          <div>
            <p className="font-mono font-semibold text-[#0d1b2a]">{invoice.invoiceNumber}</p>
            <p>{invoice.customerName}</p>
          </div>
          <div className="text-right">
            <p>{formatShortDate(invoice.date)}</p>
            <p className="capitalize">{invoice.paymentMode} · {invoice.status}</p>
          </div>
        </div>
        <div className="mt-3 space-y-1.5 text-xs">
          {invoice.lineItems.map((line, i) => (
            <div key={i} className="flex justify-between gap-2">
              <span>{line.name} <span className="text-slate-400">× {line.quantity}</span></span>
              <span className="font-mono tabular-nums">{formatINR(line.total)}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 space-y-1 border-t border-dashed border-[#d4d0c7] pt-3 text-xs">
          <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-mono tabular-nums">{formatINR(invoice.subtotal)}</span></div>
          {invoice.discount > 0 && (
            <div className="flex justify-between text-[#059669]"><span>Discount</span><span className="font-mono tabular-nums">-{formatINR(invoice.discount)}</span></div>
          )}
          <div className="flex justify-between pt-1 text-sm font-bold text-[#0d1b2a]"><span>Total</span><span className="font-mono tabular-nums">{formatINR(invoice.totalAmount)}</span></div>
          <div className="flex justify-between text-slate-500"><span>Paid</span><span className="font-mono tabular-nums">{formatINR(invoice.paidAmount)}</span></div>
        </div>
        <div className="mt-5 flex gap-2 print:hidden">
          <button type="button" onClick={() => window.print()} className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#046c4e] px-4 text-sm font-medium text-white hover:bg-[#03543f]">
            <Printer className="h-4 w-4" /> Print
          </button>
          <button type="button" onClick={onClose} className="min-h-[40px] rounded-lg border border-[#e6e3dc] px-4 text-sm font-medium text-slate-700">Close</button>
        </div>
      </div>
    </div>
  );
};
