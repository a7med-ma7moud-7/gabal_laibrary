// Exact BigInt integer-cents decimal arithmetic (no JS floating-point math)

export function toCents(value) {
  if (value === null || value === undefined) return 0n;
  const str =
    typeof value === 'object' && typeof value.toFixed === 'function'
      ? value.toFixed(2)
      : String(value).trim();

  if (!/^-?\d+(\.\d{1,2})?$/.test(str)) {
    throw new Error(`Invalid decimal monetary value: ${str}`);
  }

  const negative = str.startsWith('-');
  const unsigned = negative ? str.slice(1) : str;
  const [whole, frac = ''] = unsigned.split('.');
  const cents = BigInt(whole) * 100n + BigInt(frac.padEnd(2, '0'));
  return negative ? -cents : cents;
}

export function centsToDecimalString(cents) {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${frac}`;
}

export function formatDecimalValue(value) {
  if (value === null || value === undefined) return null;
  return centsToDecimalString(toCents(value));
}

export function calculateWeightedAverageCost({
  previousQty,
  previousAverageCost,
  receivedQty,
  receivedUnitCost,
}) {
  const recQty = BigInt(receivedQty);
  const recCostCents = toCents(receivedUnitCost);

  if (previousQty === 0) {
    return { averageCost: centsToDecimalString(recCostCents), warning: null };
  }

  if (previousAverageCost === null || previousAverageCost === undefined) {
    return {
      averageCost: null,
      warning: 'MISSING_PREVIOUS_AVERAGE_COST',
    };
  }

  const prevQty = BigInt(previousQty);
  const prevCostCents = toCents(previousAverageCost);
  const totalQty = prevQty + recQty;

  const numerator = prevQty * prevCostCents + recQty * recCostCents;
  // Half-up rounding in integer cents
  const roundedCents = (numerator + totalQty / 2n) / totalQty;

  return {
    averageCost: centsToDecimalString(roundedCents),
    warning: null,
  };
}
