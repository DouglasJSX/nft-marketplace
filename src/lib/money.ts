import Big from 'big.js'

// Decimal strings in, decimal strings out. Keeps every digit the API sent and pads to at least 2 decimals ("1.2" -> "1.20").
export function formatEth(value: string): string {
  const [int = '0', frac = ''] = new Big(value).toFixed().split('.')
  return `${int}.${frac.padEnd(2, '0')}`
}

export const withUnit = (value: string) => `${formatEth(value)} ETH`

// Slider positions are integer cents: a UI coordinate only, converted back to a decimal string before it reaches the URL/API.
export const toCents = (value: string) => Number(new Big(value).times(100).round(0, Big.roundDown).toFixed(0))
export const fromCents = (cents: number) => new Big(cents).div(100).toFixed(2)
