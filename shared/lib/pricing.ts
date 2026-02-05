/**
 * Calcula el precio final de una entrada incluyendo las comisiones de la plataforma
 * @param ticketPrice - Precio base de la entrada
 * @returns Objeto con el desglose de precios
 */
export function calculatePricing(ticketPrice: number): {
  ticketPrice: number;
  fixedFee: number;
  variableFee: number;
  totalFee: number;
  finalPrice: number;
} {
  const fixedFee = 0.99;
  const variableFee = ticketPrice * 0.03;
  const totalFee = fixedFee + variableFee;
  const finalPrice = ticketPrice + totalFee;
  return {
    ticketPrice: Number(ticketPrice.toFixed(2)),
    fixedFee: Number(fixedFee.toFixed(2)),
    variableFee: Number(variableFee.toFixed(2)),
    totalFee: Number(totalFee.toFixed(2)),
    finalPrice: Number(finalPrice.toFixed(2)),
  };
}

