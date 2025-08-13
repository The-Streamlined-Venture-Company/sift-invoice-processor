import { Link, useLocation, useNavigate } from 'react-router-dom'
import { 
  LayoutDashboard, 
  Settings, 
  FileSpreadsheet, 
  LogOut,
  Brain,
  Sparkles,
  ChevronLeft,
  Activity,
  LucideIcon
} from 'lucide-react'
import { useState, ReactNode } from 'react'
import { supabase } from '../utils/supabaseClient'

interface LayoutProps {
  children: ReactNode;
}

interface NavigationItem {
  name: string;
  href: string;
  icon: LucideIcon;
}

function Layout({ children }: LayoutProps): JSX.Element {
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState<boolean>(false)

  const handleLogout = async (): Promise<void> => {
    try {
      console.log('Attempting logout...')
      const { error } = await supabase.auth.signOut()
      if (error) {
        console.error('Logout error:', error)
        localStorage.clear()
        sessionStorage.clear()
      }
      console.log('Logout successful, navigating to login')
      navigate('/login')
    } catch (err) {
      console.error('Unexpected logout error:', err)
      localStorage.clear()
      sessionStorage.clear()
      navigate('/login')
    }
  }

  const navigation: NavigationItem[] = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Logs', href: '/logs', icon: Activity },
    { name: 'AI Config', href: '/ai-config', icon: Brain },
    { name: 'Sheets', href: '/sheet-config', icon: FileSpreadsheet },
    { name: 'Settings', href: '/settings', icon: Settings },
  ]

  const isActive = (path: string): boolean => location.pathname === path

  return (
    <div className="min-h-screen bg-white flex">
      {/* Sidebar */}
      <div className={`${
        collapsed ? 'w-16' : 'w-64'
      } bg-gray-900 transition-all duration-300 flex flex-col`}>
        {/* Header */}
        <div className="p-4 border-b border-gray-700">
          <div className="flex items-center justify-between">
            {!collapsed && (
              <div className="flex items-center space-x-2">
                <Sparkles className="h-8 w-8 text-blue-400" />
                <span className="text-xl font-bold text-white">Sift</span>
              </div>
            )}
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-gray-700"
            >
              <ChevronLeft className={`h-5 w-5 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
        
        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-2">
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.name}
                to={item.href}
                className={`flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors ${
                  isActive(item.href)
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-300 hover:text-white hover:bg-gray-700'
                }`}
              >
                <Icon className="h-5 w-5" />
                {!collapsed && <span>{item.name}</span>}
              </Link>
            )
          })}
        </nav>
        
        {/* Logout */}
        <div className="p-4 border-t border-gray-700">
          <button
            onClick={handleLogout}
            className="flex items-center space-x-3 w-full px-3 py-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-700 transition-colors"
          >
            <LogOut className="h-5 w-5" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </div>
      
      {/* Main content */}
      <div className="flex-1 flex flex-col">
        <main className="flex-1 p-6">
          {children}
        </main>
      </div>
    </div>
  )
}

export default Layout