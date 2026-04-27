// Mirrors document_type CHECK constraint on public.document_templates / employee_documents (migration 003).

export const DOCUMENT_TYPES = [
  { value: 'nda_crca',                     label: 'NDA / CRCA' },
  { value: 'non_compete',                  label: 'Non-Compete' },
  { value: 'ip_assignment',                label: 'IP Assignment' },
  { value: 'code_of_conduct',              label: 'Code of Conduct' },
  { value: 'handbook_ack',                 label: 'Handbook Acknowledgment' },
  { value: 'data_protection',              label: 'Data Protection / GDPR' },
  { value: 'hipaa_baa',                    label: 'HIPAA BAA' },
  { value: 'tsr_compliance',               label: 'TSR Compliance' },
  { value: 'fdcpa_compliance',             label: 'FDCPA Compliance' },
  { value: 'udaap_compliance',             label: 'UDAAP Compliance' },
  { value: 'dnc_compliance',               label: 'DNC Compliance' },
  { value: 'independent_contractor_ack',   label: 'Independent Contractor Ack' },
  { value: 'acceptable_use',               label: 'Acceptable Use Policy' },
  { value: 'patient_data_confidentiality', label: 'Patient Data Confidentiality' },
  { value: 'custom',                       label: 'Custom' },
]

export const DOCUMENT_STATUSES = [
  { value: 'not_sent', label: 'Not sent', cls: 'bg-g50 text-g600 border-g200' },
  { value: 'sent',     label: 'Sent',     cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'viewed',   label: 'Viewed',   cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'signed',   label: 'Signed',   cls: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'expired',  label: 'Expired',  cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  { value: 'revoked',  label: 'Revoked',  cls: 'bg-g100 text-g600 border-g200' },
]

export function docStatusLabel(s) { return DOCUMENT_STATUSES.find(x => x.value === s)?.label || s }
export function docStatusCls(s)   { return DOCUMENT_STATUSES.find(x => x.value === s)?.cls   || 'bg-g50 text-g600 border-g200' }
export function docTypeLabel(t)   { return DOCUMENT_TYPES.find(x => x.value === t)?.label    || t }

export function daysUntilDoc(dateStr) {
  if (!dateStr) return null
  const ms = new Date(dateStr).getTime() - Date.now()
  return Math.ceil(ms / (1000 * 60 * 60 * 24))
}
