export type Line = { description: string; qty: number; price: number };

export function lineTotal(line: Line): number {
  return line.qty * line.price;
}

export function invoiceTotal(lines: Line[]): number {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}
