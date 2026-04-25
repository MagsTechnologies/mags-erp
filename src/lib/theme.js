import { createTheme } from '@mui/material/styles'

// MAGS Group brand theme
// Source: mags-group.com (HSL 270 55% 50% primary, gradient to 280 50% 58%)
// Typography: Google Sans
// Surfaces: soft purple-tinted neutrals, glassmorphism-friendly

const BRAND = {
  primary:        '#7B3FB8',  // hsl(270 55% 50%)
  primaryDark:    '#5E2F8C',  // hsl(270 55% 40%)
  primaryLight:   '#A65EC9',  // hsl(280 50% 58%)
  primarySoft:    '#EFE6F8',  // hsl(270 55% 94%)
  primaryTint:    '#F5EFFA',  // hsl(270 50% 96%)
  accent:         '#1A88E0',  // hsl(210 80% 50%) sapphire
  surface:        '#FAF7FC',  // hsl(270 40% 98%)
  background:     '#F4F0F8',  // hsl(270 30% 96%)
  sidebar:        '#F7F3FA',  // hsl(270 30% 97%)
  selection:      '#EBE3F3',  // hsl(270 30% 94%)
  border:         '#DBD3E5',  // hsl(270 20% 88%)
  borderSoft:     '#E7E0EE',  // hsl(270 20% 92%)
  textPrimary:    '#212129',  // hsl(240 15% 15%)
  textSecondary: '#5C5C70',   // hsl(240 12% 40%)
  textDisabled:   '#9A9AB0',
  destructive:    '#E63946',  // hsl(0 84% 60%)
  success:        '#2BB573',
  warning:        '#F2A93B',
  info:           '#1A88E0',
}

const mags = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: BRAND.primary,
      light: BRAND.primaryLight,
      dark: BRAND.primaryDark,
      contrastText: '#ffffff',
    },
    secondary: {
      main: BRAND.accent,
      light: '#5BA9EC',
      dark: '#0E6BB8',
      contrastText: '#ffffff',
    },
    error:   { main: BRAND.destructive },
    warning: { main: BRAND.warning },
    success: { main: BRAND.success },
    info:    { main: BRAND.info },
    background: {
      default: BRAND.background,
      paper:   '#FFFFFF',
    },
    text: {
      primary:   BRAND.textPrimary,
      secondary: BRAND.textSecondary,
      disabled:  BRAND.textDisabled,
    },
    divider: BRAND.border,
    grey: {
      50:  BRAND.primaryTint,
      100: BRAND.surface,
      200: BRAND.borderSoft,
      300: BRAND.border,
      400: '#BDB6CC',
      500: '#9A92AE',
      600: BRAND.textSecondary,
      700: '#3F3F52',
      800: '#2A2A36',
      900: BRAND.textPrimary,
    },
  },
  shape: {
    borderRadius: 8,
  },
  typography: {
    fontFamily: '"Google Sans", "Outfit", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif',
    h1: { fontWeight: 700, fontSize: '2.25rem', letterSpacing: '-0.02em', color: BRAND.textPrimary },
    h2: { fontWeight: 700, fontSize: '1.625rem', letterSpacing: '-0.015em', color: BRAND.textPrimary },
    h3: { fontWeight: 700, fontSize: '1.3125rem', letterSpacing: '-0.01em', color: BRAND.textPrimary },
    h4: { fontWeight: 600, fontSize: '1.125rem', color: BRAND.textPrimary },
    h5: { fontWeight: 600, fontSize: '1rem' },
    h6: { fontWeight: 600, fontSize: '0.875rem' },
    subtitle1: { fontWeight: 500 },
    subtitle2: { fontWeight: 500, fontSize: '0.8125rem' },
    body1: { fontSize: '0.875rem' },
    body2: { fontSize: '0.8125rem', color: BRAND.textSecondary },
    button: { textTransform: 'none', fontWeight: 600, letterSpacing: '0.005em' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundImage:
            'radial-gradient(1200px 600px at 0% -10%, rgba(123,63,184,0.07), transparent 60%),' +
            'radial-gradient(1000px 500px at 100% 0%, rgba(26,136,224,0.05), transparent 55%)',
          backgroundAttachment: 'fixed',
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 10,
          paddingInline: 18,
          paddingBlock: 8,
          fontWeight: 600,
        },
        containedPrimary: {
          backgroundImage: `linear-gradient(135deg, ${BRAND.primary} 0%, ${BRAND.primaryLight} 100%)`,
          boxShadow: '0 1px 2px rgba(94,47,140,0.18)',
          '&:hover': {
            boxShadow: '0 6px 18px -6px rgba(123,63,184,0.45)',
            backgroundImage: `linear-gradient(135deg, ${BRAND.primaryDark} 0%, ${BRAND.primary} 100%)`,
          },
        },
        outlined: {
          borderColor: BRAND.border,
          color: BRAND.primary,
          '&:hover': { borderColor: BRAND.primary, background: 'rgba(123,63,184,0.06)' },
        },
        text: {
          color: BRAND.primary,
          '&:hover': { background: 'rgba(123,63,184,0.06)' },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          padding: 8,
          '&:hover': { background: 'rgba(123,63,184,0.08)' },
        },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { backgroundImage: 'none' },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          border: `1px solid ${BRAND.border}`,
          borderRadius: 12,
          backgroundColor: '#FFFFFF',
        },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'default' },
      styleOverrides: {
        root: {
          backgroundColor: 'rgba(255,255,255,0.85)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: `1px solid ${BRAND.border}`,
          color: BRAND.textPrimary,
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          borderRight: `1px solid ${BRAND.border}`,
          backgroundColor: BRAND.sidebar,
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          marginInline: 8,
          marginBlock: 2,
          paddingBlock: 8,
          paddingInline: 12,
          '&.Mui-selected': {
            backgroundColor: BRAND.selection,
            color: BRAND.primary,
            fontWeight: 600,
            '&:hover': { backgroundColor: BRAND.primarySoft },
            '& .MuiListItemIcon-root': { color: BRAND.primary },
            '& .MuiListItemText-primary': { fontWeight: 600 },
          },
          '&:hover': { backgroundColor: 'rgba(123,63,184,0.06)' },
        },
      },
    },
    MuiListItemIcon: {
      styleOverrides: { root: { minWidth: 36, color: BRAND.textSecondary } },
    },
    MuiTextField: {
      defaultProps: { size: 'small', variant: 'outlined' },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          fontSize: '0.875rem',
          backgroundColor: '#FFFFFF',
          '& fieldset': { borderColor: BRAND.border },
          '&:hover fieldset': { borderColor: BRAND.primaryLight },
          '&.Mui-focused fieldset': { borderColor: BRAND.primary, borderWidth: 2 },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: 8, fontWeight: 500 },
        colorPrimary: {
          backgroundColor: BRAND.primarySoft,
          color: BRAND.primaryDark,
          border: `1px solid ${BRAND.primaryLight}33`,
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        root: { minHeight: 48, borderBottom: `1px solid ${BRAND.border}` },
        indicator: {
          height: 3,
          backgroundImage: `linear-gradient(90deg, ${BRAND.primary}, ${BRAND.primaryLight})`,
          borderRadius: '3px 3px 0 0',
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
          minHeight: 48,
          fontSize: '0.875rem',
          color: BRAND.textSecondary,
          '&.Mui-selected': { color: BRAND.primary, fontWeight: 600 },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: 16, border: `1px solid ${BRAND.border}` },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontWeight: 600,
          fontSize: '0.75rem',
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: BRAND.textSecondary,
          backgroundColor: BRAND.primaryTint,
          borderBottom: `1px solid ${BRAND.border}`,
        },
        body: {
          borderBottom: `1px solid ${BRAND.borderSoft}`,
          fontSize: '0.875rem',
          color: BRAND.textPrimary,
        },
      },
    },
    MuiDivider: {
      styleOverrides: { root: { borderColor: BRAND.border } },
    },
    MuiAvatar: {
      styleOverrides: {
        root: { fontWeight: 600 },
        colorDefault: {
          backgroundImage: `linear-gradient(135deg, ${BRAND.primaryLight}, ${BRAND.primary})`,
          color: '#fff',
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: BRAND.textPrimary,
          fontSize: '0.75rem',
          borderRadius: 6,
        },
        arrow: { color: BRAND.textPrimary },
      },
    },
  },
})

mags.brand = BRAND

export default mags
