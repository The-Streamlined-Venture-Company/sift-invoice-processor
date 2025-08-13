import { ReactNode, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Settings, 
  FileSpreadsheet, 
  LogOut,
  Brain,
  Sparkles,
  ChevronLeft,
  Activity,
  Heart,
  LucideIcon
} from 'lucide-react';
import { api } from '../utils/api.js';

interface LayoutProps {
  children: ReactNode;
}

interface NavigationItem {
  name: string;
  href: string;
  icon: LucideIcon;
}

function Layout({ children }: LayoutProps): JSX.Element {
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState<boolean>(false);

  const handleLogout = async (): Promise<void> => {
    try {
      console.info('Attempting logout...');
      // Call api.logout() which handles token clearing
      await api.logout();
      console.info('Logout successful, navigating to login');
      // Use window.location to force full page reload
      window.location.href = '/login';
    } catch (err) {
      console.error('Unexpected logout error:', err);
      localStorage.clear();
      sessionStorage.clear();
      window.location.href = '/login';
    }
  };

  const navigation: NavigationItem[] = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Logs', href: '/logs', icon: Activity },
    { name: 'AI Config', href: '/ai-config', icon: Brain },
    { name: 'Sheets', href: '/sheet-config', icon: FileSpreadsheet },
    { name: 'Settings', href: '/settings', icon: Settings },
    { name: 'Health', href: '/health', icon: Heart },
  ];

  const isActive = (path: string): boolean => location.pathname === path;

  return (
    <div className="min-h-screen bg-white flex">
      {/* Sidebar */}
      <div className={`${collapsed ? 'w-16' : 'w-56'} transition-all duration-300 bg-gray-50 border-r border-gray-100 flex flex-col`}>
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-gray-100">
          <div className={`flex items-center space-x-2 ${collapsed ? 'justify-center' : ''}`}>
            <div className="w-8 h-8 bg-gray-900 rounded-lg flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            {!collapsed && (
              <span className="text-lg font-semibold tracking-tight">Sift</span>
            )}
          </div>
          {!collapsed && (
            <button
              onClick={() => setCollapsed(true)}
              className="p-1 hover:bg-gray-100 rounded-md transition-colors"
            >
              <ChevronLeft className="w-4 h-4 text-gray-400" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4">
          {collapsed && (
            <button
              onClick={() => setCollapsed(false)}
              className="w-full mb-4 p-2 hover:bg-gray-100 rounded-lg transition-colors flex justify-center"
            >
              <ChevronLeft className="w-4 h-4 text-gray-400 rotate-180" />
            </button>
          )}
          
          <div className="space-y-1">
            {navigation.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  isActive(item.href)
                    ? 'bg-gray-900 text-white'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                } ${collapsed ? 'justify-center' : ''}`}
                title={collapsed ? item.name : ''}
              >
                <item.icon className={`w-4 h-4 ${collapsed ? '' : 'mr-3'}`} />
                {!collapsed && item.name}
              </Link>
            ))}
          </div>
        </nav>

        {/* User section */}
        <div className="p-3 border-t border-gray-100">
          <button
            onClick={handleLogout}
            className={`w-full flex items-center px-3 py-2 text-sm font-medium text-gray-600 rounded-lg hover:bg-gray-100 hover:text-gray-900 transition-all ${
              collapsed ? 'justify-center' : ''
            }`}
            title={collapsed ? 'Sign out' : ''}
          >
            <LogOut className={`w-4 h-4 ${collapsed ? '' : 'mr-3'}`} />
            {!collapsed && 'Sign out'}
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-auto">
        {children}
      </div>
    </div>
  );
}

export default Layout;