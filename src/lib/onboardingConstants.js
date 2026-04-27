// Mirrors CHECK constraints on public.onboardings + onboarding_items + onboarding_templates.

export const ONBOARDING_CATEGORIES = [
  { value: 'hr',         label: 'HR',         icon: 'Users',       cls: 'bg-p100 text-p700 border-p200' },
  { value: 'it',         label: 'IT',         icon: 'Monitor',     cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'compliance', label: 'Compliance', icon: 'ShieldCheck', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  { value: 'department', label: 'Department', icon: 'Briefcase',   cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'finance',    label: 'Finance',    icon: 'Banknote',    cls: 'bg-green-50 text-green-700 border-green-200' },
]

export const ONBOARDING_STATUSES = [
  { value: 'in_progress', label: 'In progress', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'completed',   label: 'Completed',   cls: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'cancelled',   label: 'Cancelled',   cls: 'bg-g100 text-g600 border-g200' },
]

export const ONBOARDING_ITEM_STATUSES = [
  { value: 'pending',         label: 'Pending',   cls: 'bg-g50 text-g600 border-g200' },
  { value: 'completed',       label: 'Completed', cls: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'waived',          label: 'Waived',    cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'not_applicable',  label: 'N/A',       cls: 'bg-g100 text-g500 border-g200' },
]

export function onbCategoryMeta(c) {
  return ONBOARDING_CATEGORIES.find(x => x.value === c) || { label: c, cls: 'bg-g50 text-g600 border-g200' }
}

export function onbStatusMeta(s) {
  return ONBOARDING_STATUSES.find(x => x.value === s) || { label: s, cls: 'bg-g50 text-g600 border-g200' }
}

export function onbItemStatusMeta(s) {
  return ONBOARDING_ITEM_STATUSES.find(x => x.value === s) || { label: s, cls: 'bg-g50 text-g600 border-g200' }
}
