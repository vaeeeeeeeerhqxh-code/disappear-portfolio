export function countLabel(value: number, forms: readonly [string, string, string]) {
  const tens = Math.abs(value) % 100
  const units = tens % 10
  return tens > 10 && tens < 20 ? forms[2] : units === 1 ? forms[0] : units >= 2 && units <= 4 ? forms[1] : forms[2]
}
