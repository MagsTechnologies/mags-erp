// Mirrors CHECK constraints on public.issues (migration 003).

export const ISSUE_TYPES = [
  { value: 'disciplinary',         label: 'Disciplinary'          },
  { value: 'grievance',            label: 'Grievance'             },
  { value: 'complaint',            label: 'Complaint'             },
  { value: 'safety',               label: 'Safety'                },
  { value: 'performance',          label: 'Performance'           },
  { value: 'policy_violation',     label: 'Policy Violation'      },
  { value: 'attendance',           label: 'Attendance'            },
  { value: 'compliance_violation', label: 'Compliance Violation'  },
]

export const ISSUE_PRIORITIES = [
  { value: 'low',      label: 'Low',      cls: 'bg-g50 text-g600 border-g200' },
  { value: 'medium',   label: 'Medium',   cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'high',     label: 'High',     cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'critical', label: 'Critical', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
]

export const ISSUE_STATUSES = [
  { value: 'open',          label: 'Open',           cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'investigating', label: 'Investigating',  cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'action_taken',  label: 'Action taken',   cls: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'resolved',      label: 'Resolved',       cls: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'escalated',     label: 'Escalated',      cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  { value: 'closed',        label: 'Closed',         cls: 'bg-g100 text-g600 border-g200' },
]

export const CONFIDENTIALITY_LEVELS = [
  { value: 'standard',     label: 'Standard',     cls: 'bg-g50 text-g600 border-g200',         desc: 'Visible to admins, the assigned manager, and the reporter.' },
  { value: 'confidential', label: 'Confidential', cls: 'bg-amber-50 text-amber-800 border-amber-200', desc: 'Visible to HR/admins only — managers and reporters are excluded.' },
  { value: 'restricted',   label: 'Restricted',   cls: 'bg-rose-100 text-rose-800 border-rose-300',   desc: 'Admin-only. Used for compliance violations in regulated entities.' },
]

export const RESOLUTION_TYPES = [
  { value: 'verbal_warning',     label: 'Verbal warning'      },
  { value: 'written_warning',    label: 'Written warning'     },
  { value: 'suspension',         label: 'Suspension'          },
  { value: 'termination',        label: 'Termination'         },
  { value: 'no_action',          label: 'No action required'  },
  { value: 'mediation',          label: 'Mediation'           },
  { value: 'training_required',  label: 'Training required'   },
]

export function issueTypeLabel(t)        { return ISSUE_TYPES.find(x => x.value === t)?.label || t }
export function issuePriorityMeta(p)     { return ISSUE_PRIORITIES.find(x => x.value === p) || { label: p, cls: 'bg-g50 text-g600 border-g200' } }
export function issueStatusMeta(s)       { return ISSUE_STATUSES.find(x => x.value === s)   || { label: s, cls: 'bg-g50 text-g600 border-g200' } }
export function confidentialityMeta(c)   { return CONFIDENTIALITY_LEVELS.find(x => x.value === c) || { label: c, cls: 'bg-g50 text-g600 border-g200', desc: '' } }
export function resolutionLabel(r)       { return RESOLUTION_TYPES.find(x => x.value === r)?.label || r }

// Compliance auto-flag: zlend, bsds, juva get critical/restricted automatically (Phase 1 trigger).
export const COMPLIANCE_REGULATED_ENTITIES = ['zlend','bsds','juva']
export function isComplianceAutoFlag(issue) {
  return issue.issue_type === 'compliance_violation'
    && COMPLIANCE_REGULATED_ENTITIES.includes(issue.entity)
}
