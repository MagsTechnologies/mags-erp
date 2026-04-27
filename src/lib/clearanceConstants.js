// Mirrors CHECK constraints on public.clearances + clearance_items + clearance_templates.

export const CLEARANCE_CATEGORIES = [
  { value: 'it',         label: 'IT',         icon: 'Monitor',      cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'finance',    label: 'Finance',    icon: 'Banknote',     cls: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'hr',         label: 'HR',         icon: 'Users',        cls: 'bg-p100 text-p700 border-p200' },
  { value: 'department', label: 'Department', icon: 'Briefcase',    cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'compliance', label: 'Compliance', icon: 'ShieldCheck',  cls: 'bg-rose-50 text-rose-700 border-rose-200' },
]

export const CLEARANCE_STATUSES = [
  { value: 'in_progress', label: 'In progress', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'completed',   label: 'Completed',   cls: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'cancelled',   label: 'Cancelled',   cls: 'bg-g100 text-g600 border-g200' },
]

export const ITEM_STATUSES = [
  { value: 'pending',         label: 'Pending',         cls: 'bg-g50 text-g600 border-g200' },
  { value: 'completed',       label: 'Completed',       cls: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'waived',          label: 'Waived',          cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'not_applicable',  label: 'N/A',             cls: 'bg-g100 text-g500 border-g200' },
]

export function categoryMeta(c) {
  return CLEARANCE_CATEGORIES.find(x => x.value === c) || { label: c, cls: 'bg-g50 text-g600 border-g200' }
}

export function clearanceStatusMeta(s) {
  return CLEARANCE_STATUSES.find(x => x.value === s) || { label: s, cls: 'bg-g50 text-g600 border-g200' }
}

export function itemStatusMeta(s) {
  return ITEM_STATUSES.find(x => x.value === s) || { label: s, cls: 'bg-g50 text-g600 border-g200' }
}
