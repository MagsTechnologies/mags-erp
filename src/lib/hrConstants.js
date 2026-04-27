// Shared enum values for HR forms / filters / badges.
// Kept in sync with the CHECK constraints from migration 003.

export const ENTITIES = [
  { value: 'mags',       label: 'MAGS Group',          short: 'MAGS' },
  { value: 'blackstone', label: 'Blackstone',          short: 'BLK'  },
  { value: 'zlend',      label: 'Zlend',               short: 'ZL'   },
  { value: 'bsds',       label: 'BSDS',                short: 'BSDS' },
  { value: 'juva',       label: 'Juva Clinic',         short: 'JUV'  },
  { value: 'zrg',        label: 'ZRG',                 short: 'ZRG'  },
]

export const DIVISIONS = [
  { value: 'technologies', label: 'Technologies' },
  { value: 'strategies',   label: 'Strategies'   },
  { value: 'studio',       label: 'Studio'       },
  { value: 'operations',   label: 'Operations'   },
  { value: 'executive',    label: 'Executive'    },
]

export const EMPLOYMENT_TYPES = [
  { value: 'full_time',       label: 'Full-time' },
  { value: 'part_time',       label: 'Part-time' },
  { value: 'contract',        label: 'Contract'  },
  { value: 'freelance',       label: 'Freelance' },
  { value: 'commission_only', label: 'Commission only' },
]

export const WORK_LOCATIONS = [
  { value: 'office_amman', label: 'Amman office' },
  { value: 'remote',       label: 'Remote'       },
  { value: 'hybrid',       label: 'Hybrid'       },
  { value: 'us_remote',    label: 'US Remote'    },
]

export const ROLES = [
  { value: 'admin',    label: 'Admin'    },
  { value: 'manager',  label: 'Manager'  },
  { value: 'employee', label: 'Employee' },
]

export const STATUSES = [
  { value: 'active',     label: 'Active',     cls: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'onboarding', label: 'Onboarding', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'on_leave',   label: 'On Leave',   cls: 'bg-blue-50 text-blue-700 border-blue-200'  },
  { value: 'resigned',   label: 'Resigned',   cls: 'bg-g50 text-g600 border-g200'              },
  { value: 'terminated', label: 'Terminated', cls: 'bg-rose-50 text-rose-700 border-rose-200'  },
]

export const ENTITY_COLORS = {
  mags:       'bg-p100 text-p700 border-p200',
  blackstone: 'bg-gray-100 text-gray-700 border-gray-200',
  zlend:      'bg-blue-50 text-blue-700 border-blue-200',
  bsds:       'bg-indigo-50 text-indigo-700 border-indigo-200',
  juva:       'bg-rose-50 text-rose-700 border-rose-200',
  zrg:        'bg-amber-50 text-amber-700 border-amber-200',
}

export function labelFor(list, value) {
  return list.find(o => o.value === value)?.label || value || '—'
}
