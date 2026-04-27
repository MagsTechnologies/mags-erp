export function required(value, field = 'This field') {
  if (value === null || value === undefined) return `${field} is required`
  if (typeof value === 'string' && !value.trim()) return `${field} is required`
  return null
}

export function email(value) {
  if (!value) return null
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Invalid email address'
  return null
}

export function positiveNumber(value, field = 'Value') {
  const n = Number(value)
  if (Number.isNaN(n)) return `${field} must be a number`
  if (n < 0) return `${field} must be positive`
  return null
}

export function maxLength(value, max, field = 'This field') {
  if (value && String(value).length > max) return `${field} must be ${max} characters or fewer`
  return null
}

export function dateRange(start, end) {
  if (!start || !end) return null
  if (new Date(end) < new Date(start)) return 'End date must be on or after start date'
  return null
}
