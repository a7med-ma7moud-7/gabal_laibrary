export async function getNextSequenceNumber(tx, key) {
  const seq = await tx.documentSequence.upsert({
    where: { key },
    update: { lastNumber: { increment: 1 } },
    create: { key, lastNumber: 1 },
  });
  return seq.lastNumber;
}

export async function generateSupplierCode(tx) {
  const num = await getNextSequenceNumber(tx, 'SUPPLIER');
  return `SUP-${String(num).padStart(5, '0')}`;
}

export async function generatePurchaseNumber(tx) {
  const year = new Date().getFullYear();
  const num = await getNextSequenceNumber(tx, `PURCHASE_${year}`);
  return `PUR-${year}-${String(num).padStart(5, '0')}`;
}

export async function generateSaleNumber(tx) {
  const year = new Date().getFullYear();
  const num = await getNextSequenceNumber(tx, `SALE_${year}`);
  return `SAL-${year}-${String(num).padStart(5, '0')}`;
}

export async function generateExpenseNumber(tx) {
  const year = new Date().getFullYear();
  const num = await getNextSequenceNumber(tx, `EXPENSE_${year}`);
  return `EXP-${year}-${String(num).padStart(5, '0')}`;
}
