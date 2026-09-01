import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Customer, DailyEntry, Payment } from '../types';

export interface GeneratePDFParams {
  detailsCustomer: Customer;
  customerEntries: DailyEntry[];
  customerPayments: Payment[];
  plantName: string;
  printRange: 'all' | 'current_month' | 'custom';
  printStartDate: string;
  printEndDate: string;
  statementType?: 'summary' | 'full_history';
}

export const generateLedgerPDFBlob = (params: GeneratePDFParams): Blob => {
  const {
    detailsCustomer,
    customerEntries,
    customerPayments,
    plantName,
    printRange,
    printStartDate,
    printEndDate,
    statementType = 'full_history'
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  interface LedgerItem {
    id: string;
    type: 'delivery' | 'payment';
    quantity?: number;
    amount?: number;
    date: string;
    notes: string;
    createdAt: string;
  }

  const ledgerItems: LedgerItem[] = [
    ...customerEntries.map(e => ({
      id: e.id,
      type: 'delivery' as const,
      quantity: e.quantity,
      date: e.date,
      notes: e.notes,
      createdAt: e.createdAt
    })),
    ...customerPayments.map(p => ({
      id: p.id,
      type: 'payment' as const,
      amount: p.amount,
      date: p.date,
      notes: p.notes,
      createdAt: p.createdAt
    }))
  ];

  let filtered = [...ledgerItems];
  if (printRange === 'current_month') {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = (today.getMonth() + 1).toString().padStart(2, '0');
    const prefix = `${currentYear}-${currentMonth}`;
    filtered = filtered.filter(item => item.date.startsWith(prefix));
  } else if (printRange === 'custom') {
    filtered = filtered.filter(item => item.date >= printStartDate && item.date <= printEndDate);
  }

  // Sort chronological ascending (oldest to newest)
  filtered.sort((a, b) => {
    const dDiff = new Date(a.date).getTime() - new Date(b.date).getTime();
    if (dDiff !== 0) return dDiff;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  const totalJarsSupplied = filtered.filter(i => i.type === 'delivery').reduce((s, i) => s + (i.quantity || 0), 0);
  const totalValueBilled = totalJarsSupplied * detailsCustomer.bottleRate;
  const totalPaymentsReceived = filtered.filter(i => i.type === 'payment').reduce((s, i) => s + (i.amount || 0), 0);
  const netBalanceOutstanding = totalValueBilled - totalPaymentsReceived;

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(plantName.toUpperCase(), 105, 15, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    statementType === 'summary' 
      ? 'WATER DISTRIBUTION ACCOUNT SUMMARY STATEMENT' 
      : 'WATER DISTRIBUTION FULL LEDGER TRANSACTION HISTORY',
    105, 21, { align: 'center' }
  );

  doc.setLineWidth(0.4);
  doc.setDrawColor(30, 41, 59);
  doc.line(14, 25, 196, 25);

  // Customer Info Box
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(100, 116, 139);
  doc.text('STATEMENT TO:', 14, 32);
  doc.text('STATEMENT PERIOD:', 120, 32);

  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(detailsCustomer.name, 14, 38);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  let yPos = 43;
  if (detailsCustomer.mobile) {
    doc.text(`Phone: ${detailsCustomer.mobile}`, 14, yPos);
    yPos += 5;
  }
  if (detailsCustomer.address) {
    doc.text(`Address: ${detailsCustomer.address}`, 14, yPos);
  }

  let periodStr = 'Current Month';
  if (printRange === 'all') periodStr = 'All-Time Ledger';
  else if (printRange === 'custom') periodStr = `${printStartDate} to ${printEndDate}`;

  doc.setFont('helvetica', 'bold');
  doc.text(periodStr, 120, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated On: ${new Date().toLocaleString()}`, 120, 43);

  // Aggregate Stats Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 53, 182, 16, 2, 2, 'FD');

  const colW = 182 / 4;
  const stats = [
    { label: 'JARS SUPPLIED', val: `${totalJarsSupplied}` },
    { label: 'BILLING RATE', val: `Rs. ${detailsCustomer.bottleRate}` },
    { label: 'TOTAL BILLED', val: `Rs. ${totalValueBilled.toLocaleString()}` },
    { label: 'TOTAL PAID', val: `Rs. ${totalPaymentsReceived.toLocaleString()}` }
  ];

  stats.forEach((st, idx) => {
    const x = 14 + idx * colW + colW / 2;
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(st.label, x, 58, { align: 'center' });

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(st.val, x, 64, { align: 'center' });
  });

  let finalY = 74;

  if (statementType === 'full_history') {
    // Full itemized table data
    let runningBal = 0;
    const tableRows = filtered.map(item => {
      let debitStr = '-';
      let creditStr = '-';
      let desc = '';

      if (item.type === 'delivery') {
        const debit = (item.quantity || 0) * detailsCustomer.bottleRate;
        runningBal += debit;
        debitStr = `Rs. ${debit.toLocaleString()}`;
        desc = `Water delivery${item.notes ? ` (${item.notes})` : ''}`;
      } else {
        const credit = item.amount || 0;
        runningBal -= credit;
        creditStr = `Rs. ${credit.toLocaleString()}`;
        desc = `Payment received${item.notes ? ` (${item.notes})` : ''}`;
      }

      return [
        item.date,
        desc,
        item.type === 'delivery' ? `${item.quantity} jars` : '-',
        debitStr,
        creditStr,
        `Rs. ${runningBal.toLocaleString()}`
      ];
    });

    autoTable(doc, {
      startY: 74,
      head: [['Date', 'Description', 'Jars Count', 'Debit (Billed)', 'Credit (Paid)', 'Running Balance']],
      body: tableRows.length > 0 ? tableRows : [['-', 'No logs found in date range', '-', '-', '-', '-']],
      theme: 'grid',
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontSize: 8,
        fontStyle: 'bold',
        halign: 'left'
      },
      columnStyles: {
        0: { cellWidth: 24 },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 22, halign: 'center' },
        3: { cellWidth: 28, halign: 'right' },
        4: { cellWidth: 28, halign: 'right' },
        5: { cellWidth: 32, halign: 'right', fontStyle: 'bold' }
      },
      styles: {
        fontSize: 8,
        cellPadding: 2.5
      }
    });

    finalY = (doc as any).lastAutoTable.finalY + 6;
  } else {
    // Summary Only Box
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, 76, 182, 35, 2, 2, 'FD');

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('STATEMENT ACCOUNT OVERVIEW SUMMARY', 20, 84);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);

    doc.text(`• Total Water Jars Delivered: ${totalJarsSupplied} Jars`, 20, 92);
    doc.text(`• Billing Rate Per Jar: Rs. ${detailsCustomer.bottleRate}`, 20, 98);
    doc.text(`• Total Amount Billed: Rs. ${totalValueBilled.toLocaleString()}`, 20, 104);
    doc.text(`• Total Payments Received: Rs. ${totalPaymentsReceived.toLocaleString()}`, 110, 92);
    doc.text(`• Outstanding Balance Due: Rs. ${netBalanceOutstanding.toLocaleString()}`, 110, 98);

    finalY = 120;
  }

  // Summary Outstanding Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(110, finalY, 86, 22, 2, 2, 'FD');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Total Debit (Billed):', 114, finalY + 6);
  doc.text(`Rs. ${totalValueBilled.toLocaleString()}`, 192, finalY + 6, { align: 'right' });

  doc.text('Total Credit (Paid):', 114, finalY + 11);
  doc.text(`Rs. ${totalPaymentsReceived.toLocaleString()}`, 192, finalY + 11, { align: 'right' });

  doc.setDrawColor(203, 213, 225);
  doc.line(114, finalY + 13.5, 192, finalY + 13.5);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Outstanding Balance Due:', 114, finalY + 18.5);
  doc.text(`Rs. ${netBalanceOutstanding.toLocaleString()}`, 192, finalY + 18.5, { align: 'right' });

  // Signatures
  const sigY = finalY + 35;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.line(25, sigY, 75, sigY);
  doc.text('Water Plant Representative', 50, sigY + 4, { align: 'center' });

  doc.line(135, sigY, 185, sigY);
  doc.text('Customer Signature', 160, sigY + 4, { align: 'center' });

  return doc.output('blob');
};
