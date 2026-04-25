import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import {
  AppBar, Toolbar, Box, Button, IconButton, Avatar,
  Menu, MenuItem, ListItemIcon, Divider, Tooltip, Typography,
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import LogoutIcon from '@mui/icons-material/Logout'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'

const NAV_ITEMS = [
  { to: '/home', label: 'Home' },
  { to: '/hr', label: 'HR' },
  { to: '/projects', label: 'Projects' },
  { to: '/crm', label: 'CRM' },
  { to: '/finance', label: 'Finance' },
  { to: '/billing', label: 'Billing' },
  { to: '/admin', label: 'Admin' },
]

export default function Navbar() {
  const { profile, signOut, getInitials } = useAuthStore()
  const navigate = useNavigate()
  const [userMenuAnchor, setUserMenuAnchor] = useState(null)

  return (
    <AppBar position="sticky" sx={{ zIndex: 1100 }}>
      <Toolbar variant="dense" sx={{ minHeight: 48, px: 2, gap: 0.5 }}>
        <Box
          onClick={() => navigate('/home')}
          sx={{ mx: 1, cursor: 'pointer', display: 'flex', alignItems: 'center' }}
        >
          <Box
            component="img"
            src="/mags-logo.png"
            alt="MAGS"
            sx={{ height: 24, display: 'block' }}
          />
        </Box>

        <Box sx={{ display: 'flex', gap: 0.25, ml: 1 }}>
          {NAV_ITEMS.map(item => (
            <NavLink key={item.to} to={item.to} style={{ textDecoration: 'none' }}>
              {({ isActive }) => (
                <Button
                  size="small"
                  disableRipple
                  sx={{
                    color: isActive ? 'primary.main' : 'text.secondary',
                    fontWeight: isActive ? 600 : 500,
                    px: 1.5,
                    position: 'relative',
                    borderRadius: 0,
                    borderBottom: '2px solid',
                    borderBottomColor: isActive ? 'primary.main' : 'transparent',
                    '&:hover': { background: 'rgba(123,63,184,0.06)', color: 'primary.main' },
                  }}
                >
                  {item.label}
                </Button>
              )}
            </NavLink>
          ))}
        </Box>

        <Box sx={{ flexGrow: 1 }} />

        <Tooltip title="Search">
          <IconButton size="small" sx={{ color: 'text.secondary' }}>
            <SearchIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Notifications">
          <IconButton size="small" sx={{ color: 'text.secondary' }}>
            <NotificationsNoneIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Settings">
          <IconButton size="small" onClick={() => navigate('/admin/settings')} sx={{ color: 'text.secondary' }}>
            <SettingsOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>

        <IconButton size="small" onClick={(e) => setUserMenuAnchor(e.currentTarget)} sx={{ ml: 0.5 }}>
          <Avatar sx={{ width: 28, height: 28, fontSize: '0.75rem', fontWeight: 600, bgcolor: 'primary.main' }}>
            {getInitials()}
          </Avatar>
        </IconButton>

        <Menu
          anchorEl={userMenuAnchor}
          open={Boolean(userMenuAnchor)}
          onClose={() => setUserMenuAnchor(null)}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
          slotProps={{ paper: { sx: { mt: 0.5, minWidth: 240, border: '1px solid', borderColor: 'divider' } } }}
        >
          <Box sx={{ px: 2, py: 1.5 }}>
            <Typography variant="subtitle2">{profile?.name || profile?.first_name || 'User'}</Typography>
            <Typography variant="caption" color="text.secondary">{profile?.email || ''}</Typography>
          </Box>
          <Divider />
          <MenuItem onClick={() => { setUserMenuAnchor(null); navigate('/home') }}>
            <ListItemIcon><PersonOutlineOutlinedIcon fontSize="small" /></ListItemIcon>
            My portal
          </MenuItem>
          <MenuItem onClick={() => { setUserMenuAnchor(null); signOut() }}>
            <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>
            Sign out
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  )
}
