import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import { NativeModules, Platform } from 'react-native';
import { settingsService } from './settingsService';

const { InvoicePrintModule } = NativeModules;

class PdfService {
  getReceiptDirectory() {
    return RNFS.CachesDirectoryPath || RNFS.DocumentDirectoryPath;
  }

  // Generate UPI QR Deep link (offline protocol)
  generateUpiUri({ merchantUpiId, shopName, amount, billNumber }) {
    if (!merchantUpiId || !merchantUpiId.trim()) return null;
    const cleanUpi = merchantUpiId.trim();
    const cleanName = encodeURIComponent((shopName || 'Retail Store').trim());
    const cleanAmount = Number(amount || 0).toFixed(2);
    const cleanNote = encodeURIComponent(`Bill ${billNumber}`);
    return `upi://pay?pa=${cleanUpi}&pn=${cleanName}&am=${cleanAmount}&cu=INR&tn=${cleanNote}`;
  }

  // Generate HTML for professional retail invoice
  generateInvoiceHtml({ bill, items, shopDetails, upiUri }) {
    const formattedDate = bill.createdAt
      ? new Date(bill.createdAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
      : new Date().toLocaleDateString('en-IN');

    const formattedTime = bill.createdAtcd
      ? new Date(bill.createdAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      })
      : new Date().toLocaleTimeString('en-IN');

    const itemRowsHtml = (items || [])
      .map(
        (item, index) => `
        <tr>
          <td style="padding: 6px 4px; border-bottom: 1px solid #E5E7EB; text-align: center;">${index + 1}</td>
          <td style="padding: 6px 4px; border-bottom: 1px solid #E5E7EB;">
            <div style="font-weight: 600; color: #111827;">${item.productName || 'Item'}</div>
            ${item.barcode ? `<div style="font-size: 10px; color: #6B7280;">${item.barcode}</div>` : ''}
          </td>
          <td style="padding: 6px 4px; border-bottom: 1px solid #E5E7EB; text-align: center;">${item.quantity} ${item.unit || ''}</td>
          <td style="padding: 6px 4px; border-bottom: 1px solid #E5E7EB; text-align: right;">₹${Number(item.unitPrice).toFixed(2)}</td>
          <td style="padding: 6px 4px; border-bottom: 1px solid #E5E7EB; text-align: right;">${item.discount > 0 ? `₹${Number(item.discount).toFixed(2)}` : '-'}</td>
          <td style="padding: 6px 4px; border-bottom: 1px solid #E5E7EB; text-align: right; font-weight: 600; color: #059669;">₹${Number(item.total).toFixed(2)}</td>
        </tr>
      `
      )
      .join('');

    const upiQrSectionHtml = upiUri
      ? `
        <div style="margin-top: 16px; padding: 12px; background: #ECFDF5; border: 1px dashed #059669; border-radius: 8px; text-align: center;">
          <div style="font-size: 12px; font-weight: bold; color: #047857; margin-bottom: 4px;">SCAN & PAY VIA ANY UPI APP</div>
          <div style="font-size: 11px; color: #065F46; margin-bottom: 8px;">GPay • PhonePe • Paytm • BHIM</div>
          <!-- Simple inline SVG QR placeholder or text hint -->
          <div style="font-size: 12px; font-weight: 600; color: #111827;">UPI ID: ${shopDetails.merchantUpiId}</div>
          <div style="font-size: 13px; font-weight: 700; color: #059669; margin-top: 2px;">Amount: ₹${Number(bill.finalAmount).toFixed(2)}</div>
        </div>
      `
      : shopDetails.merchantUpiId
        ? ''
        : `
        <div style="margin-top: 12px; padding: 8px; background: #F9FAFB; border: 1px dashed #D1D5DB; border-radius: 6px; text-align: center; font-size: 11px; color: #6B7280;">
          UPI payments not configured. (Configure UPI ID in Settings)
        </div>
      `;

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Invoice ${bill.billNumber}</title>
          <style>
            @page { size: auto; margin: 8mm; }
            body {
              font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
              color: #1F2937;
              background: #FFFFFF;
              margin: 0;
              padding: 12px;
              font-size: 12px;
              line-height: 1.4;
            }
            .header {
              text-align: center;
              border-bottom: 2px solid #059669;
              padding-bottom: 12px;
              margin-bottom: 12px;
            }
            .shop-name {
              font-size: 20px;
              font-weight: 800;
              color: #059669;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            .shop-meta {
              font-size: 11px;
              color: #4B5563;
              margin-top: 2px;
            }
            .bill-badge {
              display: inline-block;
              background: #059669;
              color: #FFFFFF;
              font-size: 10px;
              font-weight: 700;
              padding: 2px 8px;
              border-radius: 4px;
              margin-top: 4px;
            }
            .info-grid {
              display: flex;
              justify-content: space-between;
              margin-bottom: 12px;
              font-size: 11px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 12px;
            }
            th {
              background: #F3F4F6;
              color: #374151;
              font-weight: 700;
              padding: 6px 4px;
              text-align: left;
              border-bottom: 2px solid #D1D5DB;
              font-size: 11px;
            }
            .summary-table {
              width: 50%;
              margin-left: auto;
              margin-bottom: 12px;
            }
            .summary-table td {
              padding: 4px 0;
            }
            .grand-total {
              font-size: 16px;
              font-weight: 800;
              color: #059669;
              border-top: 2px solid #059669;
              border-bottom: 2px solid #059669;
              padding: 6px 0 !important;
            }
            .footer {
              text-align: center;
              margin-top: 16px;
              padding-top: 12px;
              border-top: 1px dashed #D1D5DB;
              font-size: 11px;
              color: #6B7280;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="shop-name">${shopDetails.name || 'SMART RETAIL'}</div>
            <div class="shop-meta">${shopDetails.address || ''}</div>
            <div class="shop-meta">Phone: ${shopDetails.phone || ''} ${shopDetails.gstin ? `| GSTIN: ${shopDetails.gstin}` : ''}</div>
            <div class="bill-badge">TAX INVOICE</div>
          </div>

          <div class="info-grid">
            <div>
              <div><strong>Bill No:</strong> ${bill.billNumber}</div>
              <div><strong>Date:</strong> ${formattedDate} ${formattedTime}</div>
              <div><strong>Payment Mode:</strong> ${(bill.paymentMethod || 'CASH').toUpperCase()}</div>
            </div>
            <div style="text-align: right;">
              ${bill.customerName ? `<div><strong>Customer:</strong> ${bill.customerName}</div>` : ''}
              ${bill.customerPhone ? `<div><strong>Phone:</strong> ${bill.customerPhone}</div>` : ''}
              ${bill.customerAddress ? `<div>${bill.customerAddress}</div>` : ''}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 24px; text-align: center;">#</th>
                <th>Item</th>
                <th style="text-align: center;">Qty</th>
                <th style="text-align: right;">Rate</th>
                <th style="text-align: right;">Disc</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${itemRowsHtml}
            </tbody>
          </table>

          <table class="summary-table">
            <tr>
              <td style="color: #4B5563;">Subtotal:</td>
              <td style="text-align: right; font-weight: 600;">₹${Number(bill.subtotal).toFixed(2)}</td>
            </tr>
            ${bill.itemDiscountTotal > 0
        ? `
            <tr>
              <td style="color: #4B5563;">Item Discounts:</td>
              <td style="text-align: right; color: #EF4444;">-₹${Number(bill.itemDiscountTotal).toFixed(2)}</td>
            </tr>`
        : ''
      }
            ${bill.billDiscount > 0
        ? `
            <tr>
              <td style="color: #4B5563;">Bill Discount:</td>
              <td style="text-align: right; color: #EF4444;">-₹${Number(bill.billDiscount).toFixed(2)}</td>
            </tr>`
        : ''
      }
            ${bill.taxTotal > 0
        ? `
            <tr>
              <td style="color: #4B5563;">GST / Tax:</td>
              <td style="text-align: right; font-weight: 600;">+₹${Number(bill.taxTotal).toFixed(2)}</td>
            </tr>`
        : ''
      }
            <tr class="grand-total">
              <td>Grand Total:</td>
              <td style="text-align: right;">₹${Number(bill.finalAmount).toFixed(2)}</td>
            </tr>
          </table>

          ${upiQrSectionHtml}

          <div class="footer">
            <div>${shopDetails.invoiceFooter || 'Thank you for your visit!'}</div>
            <div style="font-size: 9px; margin-top: 4px; color: #9CA3AF;">Generated by Smart Billing POS (Offline-First)</div>
          </div>
        </body>
      </html>
    `;
  }

  // Save invoice HTML to device storage
  async saveInvoiceHtmlFile({ bill, items, shopDetails, upiUri }) {
    const html = this.generateInvoiceHtml({ bill, items, shopDetails, upiUri });
    const filename = `${bill.billNumber || 'Invoice'}.html`;
    const filePath = `${this.getReceiptDirectory()}/${filename}`;
    await RNFS.writeFile(filePath, html, 'utf8');
    return { filePath, filename, html };
  }

  // Print invoice using native Android PrintManager
  async printInvoice({ bill, items, shopDetails, upiUri }) {
    const html = this.generateInvoiceHtml({ bill, items, shopDetails, upiUri });
    const jobName = `Invoice_${bill.billNumber || 'Receipt'}`;

    if (InvoicePrintModule && InvoicePrintModule.printHtml) {
      try {
        await InvoicePrintModule.printHtml(html, jobName);
        return true;
      } catch (err) {
        console.warn('Native print module error, falling back:', err);
      }
    }

    // Fallback: save and share HTML
    const { filePath } = await this.saveInvoiceHtmlFile({ bill, items, shopDetails, upiUri });
    await this.shareInvoice({ filePath, billNumber: bill.billNumber });
    return true;
  }

  // Share invoice through native Android share sheet
  async shareInvoice({ filePath, billNumber }) {
    const exists = await RNFS.exists(filePath);
    if (!exists) {
      throw new Error(`Invoice file does not exist at ${filePath}`);
    }

    const shareOptions = {
      title: `Share Invoice ${billNumber}`,
      url: `file://${filePath}`,
      type: 'text/html',
      message: `Tax Invoice ${billNumber} from Smart Billing POS`,
      failOnCancel: false,
    };

    return await Share.open(shareOptions);
  }
}

export const pdfService = new PdfService();
