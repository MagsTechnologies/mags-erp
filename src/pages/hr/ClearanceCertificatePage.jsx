import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { ENTITIES, labelFor } from '../../lib/hrConstants'

const ENTITY_LEGAL_NAME = {
  mags:       'Tungsten for Software Development and Artificial Intelligence LLC (MAGS Group)',
  blackstone: 'Blackstone',
  zlend:      'Zlend',
  bsds:       'BSDS',
  juva:       'Juva Clinic',
  zrg:        'ZRG',
}

function fmtDate(d) {
  if (!d) return '—'
  const dt = new Date(d)
  return isNaN(dt) ? d : dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

function fmtTenure(start, end) {
  if (!start) return ''
  const s = new Date(start)
  const e = end ? new Date(end) : new Date()
  let years = e.getFullYear() - s.getFullYear()
  let months = e.getMonth() - s.getMonth()
  if (months < 0) { years--; months += 12 }
  if (years === 0 && months === 0) return 'less than one month'
  const parts = []
  if (years > 0)  parts.push(`${years} year${years !== 1 ? 's' : ''}`)
  if (months > 0) parts.push(`${months} month${months !== 1 ? 's' : ''}`)
  return parts.join(' and ')
}

export default function ClearanceCertificatePage() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState(null)

  useEffect(() => { load() }, [id])

  async function load() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('clearances')
        .select(`
          id, status, initiated_date, last_working_date, completed_date,
          employees:employee_id (
            id, first_name, last_name, full_name_ar, job_title, job_title_ar,
            entity, division, hire_date, status, employment_type
          )
        `).eq('id', id).single()
      if (error) throw error
      setData(data)
    } catch (e) {
      setErr(e.message)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <div className="p-12 text-center text-sm text-g400">Loading certificate…</div>
  if (err || !data) return <div className="p-12 text-center text-sm text-rose-600">{err || 'Not found'}</div>

  const emp = data.employees
  const fullName = `${emp?.first_name || ''} ${emp?.last_name || ''}`.trim()
  const tenure = fmtTenure(emp?.hire_date, data.last_working_date)
  const entityName = ENTITY_LEGAL_NAME[emp?.entity] || labelFor(ENTITIES, emp?.entity)
  const issueDate = data.completed_date || new Date().toISOString()

  return (
    <>
      {/* Print-only styles */}
      <style>{`
        @page { size: A4; margin: 20mm; }
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
        }
        .cert-bg {
          background:
            radial-gradient(circle at 20% 0%, rgba(123,63,184,0.06), transparent 40%),
            radial-gradient(circle at 80% 100%, rgba(166,94,201,0.06), transparent 40%),
            white;
        }
      `}</style>

      <div className="min-h-screen bg-g50 py-8 px-4">
        {/* Toolbar */}
        <div className="no-print max-w-[210mm] mx-auto mb-4 flex justify-between items-center">
          <button onClick={() => window.close()} className="text-sm text-g600 hover:text-p700 cursor-pointer">
            ← Close
          </button>
          <button
            onClick={() => window.print()}
            className="px-5 py-2 bg-p600 text-white rounded-xl text-sm font-medium hover:bg-p700 transition cursor-pointer flex items-center gap-1.5"
          >
            <Printer size={14} /> Print / Save as PDF
          </button>
        </div>

        {/* Certificate */}
        <div className="cert-bg max-w-[210mm] mx-auto bg-white shadow-xl border border-g200 p-16 relative" style={{ minHeight: '297mm' }}>
          {/* Decorative corner ornaments */}
          <div className="absolute top-6 left-6 w-20 h-20 border-l-4 border-t-4 border-p600 opacity-80" />
          <div className="absolute top-6 right-6 w-20 h-20 border-r-4 border-t-4 border-p600 opacity-80" />
          <div className="absolute bottom-6 left-6 w-20 h-20 border-l-4 border-b-4 border-p600 opacity-80" />
          <div className="absolute bottom-6 right-6 w-20 h-20 border-r-4 border-b-4 border-p600 opacity-80" />

          <div className="text-center mb-12">
            <img src="/mags-logo.png" alt="MAGS" style={{ height: 36, margin: '0 auto 24px', display: 'block' }} />
            <div className="text-xs text-g500 uppercase tracking-[0.3em] font-semibold">{entityName}</div>
            <div className="text-xs text-g500 mt-1">Amman, Hashemite Kingdom of Jordan</div>
          </div>

          <div className="text-center mb-10">
            <h1 className="text-4xl font-bold text-p800 tracking-tight mb-3">Certificate of Service</h1>
            <div className="text-sm text-g500 italic">شهادة خبرة وممارسة</div>
            <div className="w-24 h-1 bg-gradient-to-r from-p400 to-p600 mx-auto mt-5 rounded-full" />
          </div>

          <div className="text-center mb-10">
            <p className="text-base text-g700 leading-relaxed mb-6">
              This is to certify that
            </p>
            <p className="text-3xl font-bold text-p900 mb-1 tracking-tight">{fullName}</p>
            {emp?.full_name_ar && (
              <p className="text-lg text-g600 mb-4" dir="rtl">{emp.full_name_ar}</p>
            )}
            <p className="text-base text-g700 leading-relaxed mt-6 max-w-2xl mx-auto">
              was employed by <strong className="text-p800">{entityName}</strong>
              {emp?.job_title && (<> in the position of <strong className="text-p800">{emp.job_title}</strong></>)}
              {emp?.hire_date && (<> from <strong>{fmtDate(emp.hire_date)}</strong></>)}
              {data.last_working_date && (<> to <strong>{fmtDate(data.last_working_date)}</strong></>)}
              {tenure && (<>, completing a tenure of <strong>{tenure}</strong></>)}.
            </p>
            <p className="text-sm text-g600 leading-relaxed mt-6 max-w-2xl mx-auto">
              During this period, all employer obligations under the Jordanian Labour Law have been fulfilled,
              and the employee has completed the offboarding clearance process satisfactorily.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-12 mt-20 pt-10 border-t border-g200">
            <div>
              <div className="text-sm text-g700 mb-1">Date issued</div>
              <div className="text-base font-semibold text-p900">{fmtDate(issueDate)}</div>
            </div>
            <div className="text-right">
              <div className="border-t-2 border-p800 pt-2 inline-block min-w-[180px]">
                <div className="text-xs text-g500 uppercase tracking-wider font-semibold">Authorized Signatory</div>
                <div className="text-sm text-g600 mt-0.5">Human Resources</div>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-4 border-t border-g100 text-center text-[10px] text-g400 tracking-wider">
            CERTIFICATE ID · {String(data.id).slice(0, 8).toUpperCase()} · ISSUED {fmtDate(issueDate).toUpperCase()}
          </div>
        </div>
      </div>
    </>
  )
}
