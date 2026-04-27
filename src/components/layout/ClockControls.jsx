import { useEffect, useState } from 'react'
import {
  Box, Button, IconButton, Tooltip, Dialog, DialogTitle, DialogContent,
  DialogContentText, DialogActions, Typography,
} from '@mui/material'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import StopIcon from '@mui/icons-material/Stop'
import PauseIcon from '@mui/icons-material/Pause'
import { useHRStore } from '../../store/hrStore'

function fmtDuration(ms) {
  if (ms < 0 || !Number.isFinite(ms)) ms = 0
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  const pad = n => String(n).padStart(2, '0')
  return `${pad(h)}:${pad(m)}:${pad(s)}`
}

const ACTION_COPY = {
  in:    { title: 'Clock in?',    body: "You're about to start your shift. The timer will begin running.",          confirm: 'Clock in',   color: 'success' },
  out:   { title: 'Clock out?',   body: 'This ends your shift and logs the entry to your timesheet.',                 confirm: 'Clock out',  color: 'error' },
  break: { title: 'Start break?', body: 'Your shift timer will pause until you end the break.',                       confirm: 'Start break',color: 'warning' },
  resume:{ title: 'End break?',   body: 'Your shift timer will resume.',                                              confirm: 'End break',  color: 'success' },
}

export default function ClockControls() {
  const { clockInAt, breakStartAt, totalBreakMs, clockIn, clockOut, startBreak, endBreak } = useHRStore()
  const [, setTick] = useState(0)
  const [confirmAction, setConfirmAction] = useState(null) // 'in' | 'out' | 'break' | 'resume'

  // Live timer — only ticks while clocked in
  useEffect(() => {
    if (!clockInAt) return
    const id = setInterval(() => setTick(t => t + 1), 1000)
    return () => clearInterval(id)
  }, [clockInAt])

  function runConfirmed() {
    const action = confirmAction
    setConfirmAction(null)
    if (action === 'in')     clockIn()
    else if (action === 'out')    clockOut()
    else if (action === 'break')  startBreak()
    else if (action === 'resume') endBreak()
  }

  const onBreak = !!breakStartAt
  const now = Date.now()
  const breakElapsed = onBreak ? totalBreakMs + (now - breakStartAt) : totalBreakMs
  const workElapsed = clockInAt ? (now - clockInAt) - breakElapsed : 0

  const dialog = confirmAction && (
    <Dialog
      open={!!confirmAction}
      onClose={() => setConfirmAction(null)}
      slotProps={{ paper: { sx: { borderRadius: 2, minWidth: 360 } } }}
    >
      <DialogTitle sx={{ fontWeight: 600 }}>{ACTION_COPY[confirmAction].title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{ACTION_COPY[confirmAction].body}</DialogContentText>
        {confirmAction === 'out' && clockInAt && (
          <Box sx={{ mt: 1.5, p: 1.5, bgcolor: 'grey.50', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 600, letterSpacing: '0.04em', mb: 0.5 }}>
              SHIFT SUMMARY
            </Typography>
            <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
              Worked&nbsp; {fmtDuration(workElapsed)}
            </Typography>
            <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
              Breaks&nbsp;&nbsp; {fmtDuration(breakElapsed)}
            </Typography>
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={() => setConfirmAction(null)} sx={{ color: 'text.secondary' }}>Cancel</Button>
        <Button
          onClick={runConfirmed}
          variant="contained"
          color={ACTION_COPY[confirmAction].color}
          autoFocus
        >
          {ACTION_COPY[confirmAction].confirm}
        </Button>
      </DialogActions>
    </Dialog>
  )

  // Not clocked in
  if (!clockInAt) {
    return (
      <>
        <Button
          variant="contained"
          size="small"
          startIcon={<PlayArrowIcon fontSize="small" />}
          onClick={() => setConfirmAction('in')}
          sx={{ mr: 1, py: 0.5, fontSize: 12 }}
        >
          Clock in
        </Button>
        {dialog}
      </>
    )
  }

  // Clocked in — show timer + break/out controls
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mr: 1 }}>
        <Box sx={{
          px: 1.5, py: 0.5, borderRadius: 999,
          bgcolor: onBreak ? '#FEF3C7' : '#DCFCE7',
          color:   onBreak ? '#92400E' : '#15803D',
          border: '1px solid',
          borderColor: onBreak ? '#FCD34D' : '#86EFAC',
          fontFamily: 'monospace', fontSize: 12, fontWeight: 700,
          display: 'flex', alignItems: 'center', gap: 0.75,
          minWidth: 110,
        }}>
          <Box sx={{
            width: 6, height: 6, borderRadius: 999,
            bgcolor: onBreak ? '#F59E0B' : '#22C55E',
            animation: 'pulse 2s ease-in-out infinite',
            '@keyframes pulse': {
              '0%, 100%': { opacity: 1 },
              '50%':      { opacity: 0.4 },
            },
          }} />
          {onBreak ? `Break ${fmtDuration(now - breakStartAt)}` : fmtDuration(workElapsed)}
        </Box>

        {onBreak ? (
          <Tooltip title="End break">
            <IconButton
              size="small"
              onClick={() => setConfirmAction('resume')}
              sx={{ color: '#15803D' }}
            >
              <PlayArrowIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ) : (
          <Tooltip title="Start break">
            <IconButton
              size="small"
              onClick={() => setConfirmAction('break')}
              sx={{ color: '#92400E' }}
            >
              <PauseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}

        <Tooltip title="Clock out">
          <IconButton
            size="small"
            onClick={() => setConfirmAction('out')}
            sx={{ color: '#B91C1C' }}
          >
            <StopIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      {dialog}
    </>
  )
}
