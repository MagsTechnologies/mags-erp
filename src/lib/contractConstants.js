// Mirrors CHECK constraints on public.contracts (migration 003).

export const CONTRACT_TYPES = [
  { value: 'employment',             label: 'Employment'             },
  { value: 'freelance',              label: 'Freelance'              },
  { value: 'consulting',             label: 'Consulting'             },
  { value: 'internship',             label: 'Internship'             },
  { value: 'commission_only_agent',  label: 'Commission-only Agent'  },
  { value: 'affiliate_partner',      label: 'Affiliate Partner'      },
]

export const CONTRACT_STATUSES = [
  { value: 'draft',              label: 'Draft',              cls: 'bg-g50 text-g600 border-g200'         },
  { value: 'pending_signature',  label: 'Pending signature',  cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'active',             label: 'Active',             cls: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'expired',            label: 'Expired',            cls: 'bg-rose-50 text-rose-700 border-rose-200'   },
  { value: 'terminated',         label: 'Terminated',         cls: 'bg-rose-50 text-rose-700 border-rose-200'   },
  { value: 'renewed',            label: 'Renewed',            cls: 'bg-blue-50 text-blue-700 border-blue-200'   },
]

export const CURRENCIES = [
  { value: 'JOD', label: 'JOD' },
  { value: 'USD', label: 'USD' },
  { value: 'AED', label: 'AED' },
]

export const GOVERNING_LAWS = [
  { value: 'Jordanian Law', label: 'Jordanian Law' },
  { value: 'Florida Law',   label: 'Florida Law'   },
  { value: 'UAE Law',       label: 'UAE Law'       },
]

// Default governing law per entity (UI hint; admin can override).
export const ENTITY_DEFAULT_LAW = {
  mags:       'Jordanian Law',
  blackstone: 'Jordanian Law',
  zlend:      'Florida Law',
  bsds:       'Florida Law',
  juva:       'Florida Law',
  zrg:        'UAE Law',
}

export function statusBadgeCls(status) {
  return CONTRACT_STATUSES.find(s => s.value === status)?.cls
    || 'bg-g50 text-g600 border-g200'
}

export function statusLabel(status) {
  return CONTRACT_STATUSES.find(s => s.value === status)?.label || status
}

export function typeLabel(type) {
  return CONTRACT_TYPES.find(t => t.value === type)?.label || type
}

// Days until end_date (negative = past).
export function daysUntil(dateStr) {
  if (!dateStr) return null
  const ms = new Date(dateStr).getTime() - Date.now()
  return Math.ceil(ms / (1000 * 60 * 60 * 24))
}
