export interface CurrencyDefinition {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
}

export const CURRENCIES: readonly CurrencyDefinition[] = [
  { code: "USD", symbol: "$", name: "US Dollar", decimals: 2 },
  { code: "EUR", symbol: "€", name: "Euro", decimals: 2 },
  { code: "GBP", symbol: "£", name: "British Pound", decimals: 2 },
  { code: "INR", symbol: "₹", name: "Indian Rupee", decimals: 2 },
  { code: "NGN", symbol: "₦", name: "Nigerian Naira", decimals: 0 },
  { code: "KES", symbol: "KSh", name: "Kenyan Shilling", decimals: 0 },
  { code: "BRL", symbol: "R$", name: "Brazilian Real", decimals: 2 },
  { code: "MXN", symbol: "$", name: "Mexican Peso", decimals: 2 },
  { code: "PHP", symbol: "₱", name: "Philippine Peso", decimals: 2 },
  { code: "IDR", symbol: "Rp", name: "Indonesian Rupiah", decimals: 0 },
  { code: "THB", symbol: "฿", name: "Thai Baht", decimals: 2 },
  { code: "VND", symbol: "₫", name: "Vietnamese Dong", decimals: 0 },
  { code: "EGP", symbol: "E£", name: "Egyptian Pound", decimals: 2 },
  { code: "ZAR", symbol: "R", name: "South African Rand", decimals: 2 },
  { code: "BDT", symbol: "৳", name: "Bangladeshi Taka", decimals: 2 },
] as const;

export const CURRENCY_MAP: Record<string, CurrencyDefinition> = Object.fromEntries(
  CURRENCIES.map((c) => [c.code, c])
);

export function getCurrency(code: string): CurrencyDefinition {
  return CURRENCY_MAP[code] ?? CURRENCY_MAP["USD"];
}

export function formatCurrency(
  amount: number,
  currencyCode: string = "USD",
  customSymbol?: string
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const isNegative = safeAmount < 0;
  const abs = Math.abs(safeAmount);
  const currency = getCurrency(currencyCode);
  const symbol =
    customSymbol && customSymbol.trim().length > 0
      ? customSymbol.trim()
      : currency.symbol;

  const decimals = currency.decimals;
  const formattedNumber = abs.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const needsSpace = symbol.length > 1 && /^[A-Za-z]/.test(symbol);
  const joined = needsSpace ? `${symbol} ${formattedNumber}` : `${symbol}${formattedNumber}`;
  return isNegative ? `-${joined}` : joined;
}
