import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { useAuthStore } from './authStore'

const DEFAULT_SHIFT = { start: '09:00', end: '17:00', label: '9:00 AM - 5:00 PM' }

const TEAM = []

function fmtTime(d) {
  let h = d.getHours(), m = d.getMinutes(), s = d.getSeconds()
  const ampm = h >= 12 ? 'PM' : 'AM'
  h = h % 12 || 12
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s} ${ampm}`
}
function fmtDate(d) {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function isLateForShift(clockInTime, shiftStart) {
  const inDate = new Date(clockInTime)
  const [sh, sm] = shiftStart.split(':').map(Number)
  const shiftMinutes = sh * 60 + sm
  const inMinutes = inDate.getHours() * 60 + inDate.getMinutes()
  return inMinutes > shiftMinutes + 15
}

export { TEAM, DEFAULT_SHIFT }

function currentEmployeeId() {
  return useAuthStore.getState().profile?.id || null
}

// Persist the live shift across page reloads.
const SHIFT_KEY = 'mags:active-shift'
function loadShift() {
  try {
    const raw = localStorage.getItem(SHIFT_KEY)
    if (!raw) return { clockInAt: null, breakStartAt: null, totalBreakMs: 0 }
    const parsed = JSON.parse(raw)
    return {
      clockInAt: parsed.clockInAt ?? null,
      breakStartAt: parsed.breakStartAt ?? null,
      totalBreakMs: parsed.totalBreakMs ?? 0,
    }
  } catch {
    return { clockInAt: null, breakStartAt: null, totalBreakMs: 0 }
  }
}
function saveShift(s) {
  try {
    localStorage.setItem(SHIFT_KEY, JSON.stringify({
      clockInAt: s.clockInAt,
      breakStartAt: s.breakStartAt,
      totalBreakMs: s.totalBreakMs,
    }))
  } catch {}
}

const _initialShift = loadShift()

export const useHRStore = create((set, get) => ({
  // Live shift state — persisted to localStorage.
  clockInAt:    _initialShift.clockInAt,
  breakStartAt: _initialShift.breakStartAt,
  totalBreakMs: _initialShift.totalBreakMs,

  clockIn: () => {
    set({ clockInAt: Date.now(), breakStartAt: null, totalBreakMs: 0 })
    saveShift(get())
  },
  startBreak: () => {
    if (!get().clockInAt || get().breakStartAt) return
    set({ breakStartAt: Date.now() })
    saveShift(get())
  },
  endBreak: () => {
    const { breakStartAt, totalBreakMs } = get()
    if (!breakStartAt) return
    set({ totalBreakMs: totalBreakMs + (Date.now() - breakStartAt), breakStartAt: null })
    saveShift(get())
  },
  clockOut: async () => {
    const { clockInAt, breakStartAt, totalBreakMs } = get()
    if (!clockInAt) return
    const now = Date.now()
    const finalBreak = breakStartAt ? totalBreakMs + (now - breakStartAt) : totalBreakMs
    await get().addClockEntry(clockInAt, now, finalBreak)
    set({ clockInAt: null, breakStartAt: null, totalBreakMs: 0 })
    saveShift(get())
  },

  history: [],
  leaveBalances: { annual: 0, sick: 0, public: 0 },
  shifts: [],
  team: [],
  loadedTeam: false,

  fetchTeam: async () => {
    try {
      const { data, error } = await supabase
        .from('employees')
        .select('id, first_name, last_name, job_title, departments(name)')
        .eq('status', 'active')
        .order('first_name')
      if (error) throw error
      const team = (data || []).map(e => ({
        id: e.id,
        initials: ((e.first_name?.[0] || '') + (e.last_name?.[0] || '')).toUpperCase() || '??',
        name: `${e.first_name || ''} ${e.last_name || ''}`.trim(),
        role: e.job_title || '',
        dept: e.departments?.name || '',
      }))
      set({ team, loadedTeam: true })
      return team
    } catch {
      set({ team: [], loadedTeam: true })
      return []
    }
  },

  fetchShifts: async () => {
    try {
      const [{ data: employees }, { data: assignments }, { data: shiftDefs }] = await Promise.all([
        supabase.from('employees').select('id, first_name, last_name, job_title').eq('status', 'active'),
        supabase.from('employee_shifts').select('*').gte('shift_date', new Date().toISOString().slice(0, 10)),
        supabase.from('shifts').select('*'),
      ])
      const defaultShift = (shiftDefs || []).find(s => s.is_default) || { start_time: DEFAULT_SHIFT.start, end_time: DEFAULT_SHIFT.end }
      const shifts = (employees || []).map(e => {
        const assigned = (assignments || []).find(a => a.employee_id === e.id)
        const shiftDef = (shiftDefs || []).find(s => s.id === assigned?.shift_id) || defaultShift
        const start = assigned?.custom_start || shiftDef.start_time
        const end = assigned?.custom_end || shiftDef.end_time
        return {
          id: e.id,
          initials: ((e.first_name?.[0] || '') + (e.last_name?.[0] || '')).toUpperCase() || '??',
          name: `${e.first_name || ''} ${e.last_name || ''}`.trim(),
          role: e.job_title || '',
          shift: {
            start: (start || '').slice(0, 5),
            end: (end || '').slice(0, 5),
            label: `${(start || '').slice(0, 5)} - ${(end || '').slice(0, 5)}`,
          },
        }
      })
      set({ shifts })
      return shifts
    } catch {
      set({ shifts: [] })
      return []
    }
  },

  updateShift: async (employeeId, newShift) => {
    set(state => ({
      shifts: state.shifts.map(s => (s.id === employeeId || s.initials === employeeId) ? { ...s, shift: newShift } : s),
    }))
    const today = new Date().toISOString().slice(0, 10)
    try {
      await supabase.from('employee_shifts').upsert({
        employee_id: employeeId,
        shift_date: today,
        custom_start: newShift.start,
        custom_end: newShift.end,
      }, { onConflict: 'employee_id,shift_date' })
    } catch (err) {
      console.error('updateShift failed', err)
    }
  },

  fetchLeaveBalances: async () => {
    const employeeId = currentEmployeeId()
    if (!employeeId) { set({ leaveBalances: { annual: 0, sick: 0, public: 0 } }); return }
    try {
      const year = new Date().getFullYear()
      const { data, error } = await supabase
        .from('leave_balances')
        .select('leave_type, total_days, used_days, pending_days')
        .eq('employee_id', employeeId)
        .eq('year', year)
      if (error) throw error
      const balances = { annual: 0, sick: 0, public: 0 }
      ;(data || []).forEach(b => {
        const remaining = Number(b.total_days) - Number(b.used_days) - Number(b.pending_days)
        if (b.leave_type === 'annual') balances.annual = remaining
        else if (b.leave_type === 'sick') balances.sick = remaining
        else if (b.leave_type === 'other' || b.leave_type === 'bereavement') balances.public = remaining
      })
      set({ leaveBalances: balances })
    } catch {
      set({ leaveBalances: { annual: 0, sick: 0, public: 0 } })
    }
  },

  fetchHistory: async () => {
    const employeeId = currentEmployeeId()
    if (!employeeId) { set({ history: [] }); return }
    try {
      const [{ data: att }, { data: leaves }] = await Promise.all([
        supabase.from('attendance_logs')
          .select('*').eq('employee_id', employeeId)
          .order('clock_in', { ascending: false }).limit(50),
        supabase.from('leave_requests')
          .select('*').eq('employee_id', employeeId)
          .order('start_date', { ascending: false }).limit(50),
      ])

      const attRows = (att || []).map(r => {
        const inDate = new Date(r.clock_in)
        const outDate = r.clock_out ? new Date(r.clock_out) : null
        const workMs = outDate ? (outDate - inDate - (r.break_minutes || 0) * 60000) : 0
        const hours = outDate ? `${Math.floor(workMs / 3600000)}h ${Math.floor((workMs % 3600000) / 60000)}m` : '--'
        return {
          id: r.id,
          date: fmtDate(inDate),
          type: 'Attendance',
          in: fmtTime(inDate),
          out: outDate ? fmtTime(outDate) : '--',
          hours,
          breakTime: r.break_minutes ? `${r.break_minutes}m` : '--',
          status: r.status === 'late' ? 'Late' : 'On Time',
          shift: r.shift_label || '--',
          _ts: inDate.getTime(),
        }
      })

      const leaveRows = (leaves || []).map(r => ({
        id: r.id,
        date: fmtDate(new Date(r.start_date)),
        type: r.leave_type.charAt(0).toUpperCase() + r.leave_type.slice(1) + ' Leave',
        in: '--', out: '--',
        hours: `${r.total_days} day${Number(r.total_days) !== 1 ? 's' : ''}`,
        breakTime: '--',
        status: r.status.charAt(0).toUpperCase() + r.status.slice(1),
        shift: '--',
        _ts: new Date(r.start_date).getTime(),
      }))

      const merged = [...attRows, ...leaveRows].sort((a, b) => b._ts - a._ts)
      set({ history: merged })
    } catch (err) {
      console.error('fetchHistory failed', err)
      set({ history: [] })
    }
  },

  getMyShift: () => DEFAULT_SHIFT,

  addClockEntry: async (clockInTime, clockOutTime, totalBreakMs) => {
    const inDate = new Date(clockInTime)
    const outDate = new Date(clockOutTime)
    const workMs = clockOutTime - clockInTime - totalBreakMs
    const workH = Math.floor(workMs / 3600000)
    const workM = Math.floor((workMs % 3600000) / 60000)
    const breakM = Math.floor(totalBreakMs / 60000)
    const myShift = get().getMyShift()
    const late = isLateForShift(clockInTime, myShift.start)

    const entry = {
      id: 'h' + Date.now(),
      date: fmtDate(inDate),
      type: 'Attendance',
      in: fmtTime(inDate),
      out: fmtTime(outDate),
      hours: `${workH}h ${workM}m`,
      breakTime: breakM > 0 ? `${breakM}m` : '--',
      status: late ? 'Late' : 'On Time',
      shift: myShift.label,
    }
    set(state => ({ history: [entry, ...state.history] }))

    const employeeId = currentEmployeeId()
    if (!employeeId) return
    try {
      await supabase.from('attendance_logs').insert({
        employee_id: employeeId,
        clock_in: inDate.toISOString(),
        clock_out: outDate.toISOString(),
        break_minutes: breakM,
        shift_label: myShift.label,
        status: late ? 'late' : 'on_time',
      })
    } catch (err) {
      console.error('addClockEntry failed', err)
    }
  },

  addLeaveEntry: async (type, fromDate, toDate, duration) => {
    const entry = {
      id: 'h' + Date.now(),
      date: fmtDate(new Date(fromDate)),
      type,
      in: '--', out: '--',
      hours: `${duration} day${duration !== 1 ? 's' : ''}`,
      breakTime: '--',
      status: 'Pending',
      shift: '--',
    }
    set(state => {
      const balances = { ...state.leaveBalances }
      if (type === 'Annual Leave') balances.annual = Math.max(0, balances.annual - duration)
      else if (type === 'Sick Leave') balances.sick = Math.max(0, balances.sick - duration)
      return { history: [entry, ...state.history], leaveBalances: balances }
    })

    const employeeId = currentEmployeeId()
    if (!employeeId) return
    try {
      const leaveType = type.toLowerCase().replace(' leave', '').trim() || 'annual'
      await supabase.from('leave_requests').insert({
        employee_id: employeeId,
        leave_type: leaveType,
        start_date: fromDate,
        end_date: toDate || fromDate,
        total_days: duration,
        status: 'pending',
      })
    } catch (err) {
      console.error('addLeaveEntry failed', err)
    }
  },
}))
