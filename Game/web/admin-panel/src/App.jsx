import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider, createTheme, CssBaseline } from '@mui/material'
import Login from './components/Auth/Login'
import Dashboard from './components/Dashboard/Dashboard'
import PlayerManager from './components/Player/PlayerManager'
import ZoneControl from './components/Zone/ZoneControl'
import ChatModeration from './components/Chat/ChatModeration'
import ErrorLog from './components/Error/ErrorLog'

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#c49a3d' },
    secondary: { main: '#8b7355' },
    background: { default: '#1a1a1a', paper: '#2d2d2d' }
  }
})

function App() {
  const isAuthenticated = localStorage.getItem('admin_token')

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route 
            path="/" 
            element={isAuthenticated ? <Dashboard /> : <Navigate to="/login" />} 
          />
          <Route 
            path="/players" 
            element={isAuthenticated ? <PlayerManager /> : <Navigate to="/login" />} 
          />
          <Route 
            path="/zones" 
            element={isAuthenticated ? <ZoneControl /> : <Navigate to="/login" />} 
          />
          <Route 
            path="/chat" 
            element={isAuthenticated ? <ChatModeration /> : <Navigate to="/login" />} 
          />
          <Route 
            path="/errors" 
            element={isAuthenticated ? <ErrorLog /> : <Navigate to="/login" />} 
          />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  )
}

export default App