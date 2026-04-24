import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = process.env.RESEND_FROM_EMAIL || 'noreply@siteops.com.au'

export interface SendQuoteEmailOptions {
  to: string
  toName: string
  fromCompany: string
  quoteNumber: string
  subject: string
  subtotal: number
  gst: number
  total: number
  items: { description: string; quantity: number; unit_rate: number }[]
  inclusions?: string
  exclusions?: string
  notes?: string
  paymentTerms: string
  validUntil?: string
  pdfUrl?: string
}

export async function sendQuoteEmail(opts: SendQuoteEmailOptions) {
  const formatCurrency = (n: number) =>
    new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(n)

  const itemsHtml = opts.items.map(i =>
    `<tr style="border-bottom:1px solid #e8edf4">
      <td style="padding:10px 14px;font-size:13px">${i.description}</td>
      <td style="padding:10px 14px;text-align:center;font-family:monospace;font-size:12px">${i.quantity}</td>
      <td style="padding:10px 14px;text-align:right;font-family:monospace;font-size:12px">${formatCurrency(i.unit_rate)}</td>
      <td style="padding:10px 14px;text-align:right;font-family:monospace;font-size:12px;font-weight:700">${formatCurrency(i.quantity * i.unit_rate)}</td>
    </tr>`
  ).join('')

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f4f6fa;font-family:'Segoe UI',Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fa;padding:40px 20px">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08)">
        
        <!-- Header -->
        <tr><td style="background:#0d1b2a;padding:32px 40px">
          <table width="100%"><tr>
            <td><div style="font-size:24px;color:#fff;font-weight:700">${opts.fromCompany}</div></td>
            <td align="right">
              <div style="font-size:28px;color:#e07b2e;font-weight:800">QUOTE</div>
              <div style="color:#8a9bb0;font-family:monospace;font-size:12px">${opts.quoteNumber}</div>
            </td>
          </tr></table>
        </td></tr>
        
        <!-- Greeting -->
        <tr><td style="padding:32px 40px 0">
          <p style="font-size:15px;color:#1a2535;margin:0 0 8px">Hi ${opts.toName},</p>
          <p style="font-size:14px;color:#4a5568;margin:0 0 24px;line-height:1.6">
            Please find our quote as detailed below. ${opts.validUntil ? `This quote is valid until <strong>${opts.validUntil}</strong>.` : ''}
          </p>
          <div style="background:#f7f9fc;border-left:4px solid #e07b2e;padding:14px 20px;border-radius:0 8px 8px 0;margin-bottom:24px">
            <div style="font-size:11px;color:#8a9bb0;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:4px">Scope of Work</div>
            <div style="font-size:15px;font-weight:700;color:#0d1b2a">${opts.subject}</div>
          </div>
        </td></tr>
        
        <!-- Line items -->
        <tr><td style="padding:0 40px">
          <table width="100%" style="border-collapse:collapse">
            <thead>
              <tr style="background:#0d1b2a">
                <th style="padding:10px 14px;color:#fff;font-family:monospace;font-size:10px;text-align:left;text-transform:uppercase;letter-spacing:0.06em">Description</th>
                <th style="padding:10px 14px;color:#fff;font-family:monospace;font-size:10px;text-align:center;text-transform:uppercase">Qty</th>
                <th style="padding:10px 14px;color:#fff;font-family:monospace;font-size:10px;text-align:right;text-transform:uppercase">Rate</th>
                <th style="padding:10px 14px;color:#fff;font-family:monospace;font-size:10px;text-align:right;text-transform:uppercase">Amount</th>
              </tr>
            </thead>
            <tbody>${itemsHtml}</tbody>
          </table>
        </td></tr>
        
        <!-- Totals -->
        <tr><td style="padding:16px 40px">
          <table align="right" width="280" style="border-collapse:collapse">
            <tr><td style="padding:6px 0;font-size:13px;color:#4a5568;font-family:monospace">Subtotal (ex GST)</td><td style="padding:6px 0;text-align:right;font-family:monospace;font-size:13px">${formatCurrency(opts.subtotal)}</td></tr>
            <tr><td style="padding:6px 0;font-size:13px;color:#4a5568;font-family:monospace">GST (10%)</td><td style="padding:6px 0;text-align:right;font-family:monospace;font-size:13px">${formatCurrency(opts.gst)}</td></tr>
            <tr style="border-top:2px solid #0d1b2a"><td style="padding:10px 0;font-size:18px;font-weight:700;color:#0d1b2a">TOTAL</td><td style="padding:10px 0;text-align:right;font-size:18px;font-weight:700;color:#0d1b2a">${formatCurrency(opts.total)}</td></tr>
          </table>
        </td></tr>
        
        ${opts.inclusions ? `
        <tr><td style="padding:8px 40px">
          <p style="font-size:12px;font-weight:700;color:#0d1b2a;margin:0 0 4px">Inclusions</p>
          <p style="font-size:12px;color:#4a5568;margin:0;white-space:pre-line">${opts.inclusions}</p>
        </td></tr>` : ''}
        
        ${opts.exclusions ? `
        <tr><td style="padding:8px 40px">
          <p style="font-size:12px;font-weight:700;color:#0d1b2a;margin:0 0 4px">Exclusions</p>
          <p style="font-size:12px;color:#4a5568;margin:0;white-space:pre-line">${opts.exclusions}</p>
        </td></tr>` : ''}
        
        <!-- CTA -->
        <tr><td style="padding:24px 40px">
          <p style="font-size:13px;color:#4a5568;margin:0 0 16px">
            To accept this quote, please reply to this email or click the button below.
          </p>
          <a href="mailto:${FROM}?subject=Quote Acceptance: ${opts.quoteNumber}"
            style="background:#1e5f99;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px;display:inline-block">
            Accept Quote →
          </a>
        </td></tr>
        
        <!-- Footer -->
        <tr><td style="background:#f7f9fc;padding:20px 40px;border-top:2px solid #e8edf4">
          <p style="font-size:11px;color:#8a9bb0;margin:0;font-family:monospace">
            Payment Terms: ${opts.paymentTerms} · ${opts.fromCompany}
          </p>
        </td></tr>
        
      </table>
    </td></tr>
  </table>
</body>
</html>`

  const text = `Quote ${opts.quoteNumber} from ${opts.fromCompany}\n\nHi ${opts.toName},\n\nPlease find our quote below.\n\nScope: ${opts.subject}\n\nSubtotal: ${formatCurrency(opts.subtotal)}\nGST: ${formatCurrency(opts.gst)}\nTotal: ${formatCurrency(opts.total)}\n\nPayment Terms: ${opts.paymentTerms}\n\nTo accept, please reply to this email.`

  return resend.emails.send({
    from: `${opts.fromCompany} <${FROM}>`,
    to: opts.to,
    subject: `Quote ${opts.quoteNumber} — ${opts.subject}`,
    html,
    text,
  })
}

export async function sendInvoiceEmail(opts: {
  to: string; toName: string; fromCompany: string; invoiceNumber: string
  description: string; total: number; dueDate?: string; bankName?: string
  bankBsb?: string; bankAccount?: string; paymentTerms: string
}) {
  const formatCurrency = (n: number) =>
    new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(n)

  const html = `
<!DOCTYPE html><html><body style="margin:0;padding:40px 20px;background:#f4f6fa;font-family:'Segoe UI',Arial,sans-serif">
  <div style="max-width:580px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08)">
    <div style="background:#0d1b2a;padding:28px 36px;display:flex;justify-content:space-between">
      <div style="color:#fff;font-size:20px;font-weight:700">${opts.fromCompany}</div>
      <div style="text-align:right"><div style="color:#e07b2e;font-size:28px;font-weight:800">INVOICE</div><div style="color:#8a9bb0;font-family:monospace;font-size:12px">${opts.invoiceNumber}</div></div>
    </div>
    <div style="padding:28px 36px">
      <p style="font-size:15px;color:#1a2535;margin:0 0 12px">Hi ${opts.toName},</p>
      <p style="font-size:14px;color:#4a5568;margin:0 0 20px;line-height:1.6">Please find attached our invoice for services rendered.</p>
      <div style="background:#f7f9fc;border-left:4px solid #e07b2e;padding:14px 20px;border-radius:0 8px 8px 0;margin-bottom:20px">
        <div style="font-size:11px;color:#8a9bb0;text-transform:uppercase;margin-bottom:4px">Description</div>
        <div style="font-size:14px;font-weight:700;color:#0d1b2a">${opts.description}</div>
      </div>
      <div style="background:#0d1b2a;border-radius:8px;padding:20px;margin-bottom:20px">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px"><span style="color:#8a9bb0;font-size:13px">Amount Due</span><span style="color:#fff;font-size:22px;font-weight:800">${formatCurrency(opts.total)}</span></div>
        ${opts.dueDate ? `<div style="color:#e07b2e;font-family:monospace;font-size:12px">Due: ${opts.dueDate}</div>` : ''}
      </div>
      ${opts.bankName ? `
      <div style="background:#f0f5fb;border-radius:8px;padding:16px;margin-bottom:20px">
        <div style="font-size:11px;font-weight:700;color:#1e5f99;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:8px">Payment Details</div>
        <div style="font-family:monospace;font-size:12px;color:#1a2535;line-height:1.8">
          Account: ${opts.bankName}<br/>
          BSB: ${opts.bankBsb}<br/>
          Account No: ${opts.bankAccount}<br/>
          Reference: ${opts.invoiceNumber}
        </div>
      </div>` : ''}
      <p style="font-size:12px;color:#8a9bb0;margin:0">Payment Terms: ${opts.paymentTerms}</p>
    </div>
  </div>
</body></html>`

  return resend.emails.send({
    from: `${opts.fromCompany} <${FROM}>`,
    to: opts.to,
    subject: `Invoice ${opts.invoiceNumber} — ${opts.fromCompany} — ${new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(opts.total)}`,
    html,
    text: `Invoice ${opts.invoiceNumber}\n\nAmount Due: ${formatCurrency(opts.total)}\nDue: ${opts.dueDate || 'See terms'}\n\nPayment: ${opts.bankName} BSB ${opts.bankBsb} Acc ${opts.bankAccount}\nRef: ${opts.invoiceNumber}`,
  })
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(n)
}
