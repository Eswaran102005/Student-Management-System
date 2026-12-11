import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import { Response } from 'express';

function toExcelColumn(colIndex: number): string {
  let dividend = Math.max(1, colIndex);
  let colName = '';
  while (dividend > 0) {
    const modulo = (dividend - 1) % 26;
    colName = String.fromCharCode(65 + modulo) + colName;
    dividend = Math.floor((dividend - modulo) / 26);
  }
  return colName;
}

// ----------------------------------------------------
// EXCEL EXPORTER
// ----------------------------------------------------
export async function exportToExcel(
  res: Response,
  title: string,
  columns: Array<{ header: string; key: string; width: number }>,
  rows: any[],
  filename: string
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'EduAttend Institution System';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet(title.slice(0, 30));
  const lastCol = toExcelColumn(Math.max(columns.length, 4));

  // Institution Header Rows
  worksheet.mergeCells('A1', `${lastCol}1`);
  const titleCell = worksheet.getCell('A1');
  titleCell.value = 'APEX INSTITUTE OF TECHNOLOGY & SCIENCE';
  titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  worksheet.getRow(1).height = 30;

  worksheet.mergeCells('A2', `${lastCol}2`);
  const subTitleCell = worksheet.getCell('A2');
  subTitleCell.value = `${title} • Generated on ${new Date().toLocaleDateString()}`;
  subTitleCell.font = { name: 'Arial', size: 10, italic: true };
  subTitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  worksheet.getRow(2).height = 20;

  // Blank row
  worksheet.addRow([]);

  // Table Columns Header
  const headerRow = worksheet.addRow(columns.map((c) => c.header));
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  // Table Data Rows
  rows.forEach((row, idx) => {
    const dataRow = worksheet.addRow(columns.map((c) => row[c.key] ?? '-'));
    dataRow.height = 20;
    if (idx % 2 === 1) {
      dataRow.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      });
    }
  });

  // Column Widths
  columns.forEach((col, idx) => {
    worksheet.getColumn(idx + 1).width = Math.max(col.width, 12);
  });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.xlsx"`);

  await workbook.xlsx.write(res);
  res.end();
}

// ----------------------------------------------------
// PDF EXPORTER
// ----------------------------------------------------
export function exportToPDF(
  res: Response,
  title: string,
  columns: Array<{ header: string; key: string; width: number }>,
  rows: any[],
  filename: string
) {
  const doc = new PDFDocument({ margin: 30, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);

  doc.pipe(res);

  // Institution Banner
  doc.rect(0, 0, doc.page.width, 50).fill('#1E3A8A');
  doc.fillColor('#FFFFFF').fontSize(14).font('Helvetica-Bold').text('APEX INSTITUTE OF TECHNOLOGY & SCIENCE', 30, 15, { align: 'center' });
  doc.fontSize(9).font('Helvetica-Oblique').text(`${title} • Generated on ${new Date().toLocaleDateString()}`, 30, 32, { align: 'center' });

  doc.moveDown(2);
  doc.fillColor('#1E293B');

  let currentY = 75;

  // Table Header
  doc.rect(30, currentY, doc.page.width - 60, 20).fill('#2563EB');
  doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');

  const usableWidth = doc.page.width - 60;
  const colWidth = usableWidth / columns.length;

  columns.forEach((col, i) => {
    doc.text(col.header, 30 + i * colWidth + 4, currentY + 5, {
      width: colWidth - 8,
      align: 'left',
    });
  });

  currentY += 20;

  // Table Rows
  rows.forEach((row, rowIdx) => {
    if (currentY > doc.page.height - 50) {
      doc.addPage();
      currentY = 40;
    }

    if (rowIdx % 2 === 1) {
      doc.rect(30, currentY, doc.page.width - 60, 18).fill('#F8FAFC');
    }

    doc.fillColor('#334155').fontSize(8).font('Helvetica');

    columns.forEach((col, i) => {
      const val = String(row[col.key] ?? '-');
      doc.text(val, 30 + i * colWidth + 4, currentY + 4, {
        width: colWidth - 8,
        align: 'left',
      });
    });

    currentY += 18;
  });

  // Footer
  doc.fontSize(7).fillColor('#94A3B8').text('EduAttend Attendance Management System • Official Institutional Document', 30, doc.page.height - 25, {
    align: 'center',
  });

  doc.end();
}
