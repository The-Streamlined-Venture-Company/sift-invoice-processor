import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../utils/api.js'
import { formatCurrency, calculateCurrencyTotals } from '../utils/currency'
import { ProcessedEmail } from '../types'
import { 
  Clock,
  CheckCircle,
  AlertCircle,
  Activity,
  RefreshCw,
  Mail,
  FileText,
  DollarSign,
  Loader2,
  Info
} from 'lucide-react'
import { format } from 'date-fns'
import InvoiceList from '../components/InvoiceList'

interface DashboardStats {
  total: number;
  processing: number;
  completed: number;
  failed: number;
  totalAmount: number;
  averageConfidence: number;
  currencyTotals?: Record<string, { total: number; count: number }>;
}

function Dashboard() {
  const [emails, setEmails] = useState<ProcessedEmail[]>([])
  const [stats, setStats] = useState<DashboardStats>({
    total: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    totalAmount: 0,
    averageConfidence: 0
  })
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [client, setClient] = useState<any>(null)
  const [viewMode, setViewMode] = useState<'invoices' | 'emails'>('invoices')
  const navigate = useNavigate()

  // Fetch emails from API
  const fetchEmails = async (): Promise<void> => {
    try {
      setRefreshing(true)
      const response = await api.getProcessedEmails(1, 50)
      console.log('Dashboard received response:', response)
      
      if (response.emails && response.emails.length > 0) {
        // Convert Invoice[] to ProcessedEmail[] if needed
        const processedEmails = response.emails.map((email: any) => ({
          ...email,
          email_subject: email.email_subject || email.subject || '',
          email_from: email.email_from || email.from || '',
          email_body: email.email_body || email.body || '',
        })) as ProcessedEmail[]
        setEmails(processedEmails)
        
        // Calculate stats from real data
        const currencyTotals = calculateCurrencyTotals(processedEmails)
        const calculatedStats = processedEmails.reduce((acc, email) => {
          acc.total++
          if (email.processing_status === 'completed') acc.completed++
          if (email.processing_status === 'processing') acc.processing++
          if (email.processing_status === 'failed') acc.failed++
          // Check for total in multiple places based on data structure
          const total = (email.extracted_data as any)?.data?.total || (email.extracted_data as any)?.total
          if (total) {
            acc.totalAmount += parseFloat(String(total))
          }
          if (email.confidence_score) {
            acc.totalConfidence += email.confidence_score
          }
          return acc
        }, { total: 0, completed: 0, processing: 0, failed: 0, totalAmount: 0, totalConfidence: 0 })
        
        const finalStats: DashboardStats = {
          ...calculatedStats,
          averageConfidence: calculatedStats.total > 0 
            ? Math.round(calculatedStats.totalConfidence / calculatedStats.total)
            : 0,
          currencyTotals
        }
          
        setStats(finalStats)
      } else {
        // No emails yet - show empty state
        setEmails([])
        setStats({
          total: 0,
          processing: 0,
          completed: 0,
          failed: 0,
          totalAmount: 0,
          averageConfidence: 0
        })
      }
    } catch (error) {
      console.error('Error fetching emails:', error)
      // If API fails, just show empty state
      setEmails([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    // Check if user is logged in
    const user = localStorage.getItem('user')
    if (!user) {
      navigate('/login')
      return
    }
    
    setClient(JSON.parse(user))
    
    // Fetch real emails
    fetchEmails()
    
    // Set up auto-refresh every 10 seconds
    const interval = setInterval(fetchEmails, 10000)
    
    return () => clearInterval(interval)
  }, [navigate])

  const handleLogout = async (): Promise<void> => {
    try {
      await api.logout()
      localStorage.removeItem('user')
      localStorage.removeItem('authToken')
      navigate('/login')
    } catch (error) {
      console.error('Logout error:', error)
    }
  }

  const handleReprocess = async (emailId: string): Promise<void> => {
    try {
      await api.reprocessEmail(emailId)
      // Refresh the list
      fetchEmails()
    } catch (error) {
      console.error('Reprocess error:', error)
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />
      case 'processing':
        return <Clock className="w-5 h-5 text-blue-500 animate-pulse" />
      case 'failed':
        return <AlertCircle className="w-5 h-5 text-red-500" />
      default:
        return <Clock className="w-5 h-5 text-gray-400" />
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <Mail className="w-8 h-8 text-gray-900" />
              <h1 className="text-xl font-semibold text-gray-900">Sift Dashboard</h1>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={fetchEmails}
                className="p-2 text-gray-500 hover:text-gray-700"
                title="Refresh"
              >
                <RefreshCw className={`w-5 h-5 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <span className="text-sm text-gray-600">
                {client?.email || 'Loading...'}
              </span>
              <button
                onClick={handleLogout}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* View Toggle */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setViewMode('invoices')}
              className={`flex items-center px-4 py-2 rounded-lg font-medium transition-colors ${
                viewMode === 'invoices'
                  ? 'bg-teal-600 text-white'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              <FileText className="w-4 h-4 mr-2" />
              Invoices View
            </button>
            <button
              onClick={() => setViewMode('emails')}
              className={`flex items-center px-4 py-2 rounded-lg font-medium transition-colors ${
                viewMode === 'emails'
                  ? 'bg-teal-600 text-white'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Mail className="w-4 h-4 mr-2" />
              Emails View
            </button>
          </div>
          <div className="flex items-center space-x-2 text-sm text-gray-500">
            {viewMode === 'invoices' ? (
              <>
                <FileText className="w-4 h-4" />
                <span>Invoice-centric view shows extracted invoice data</span>
              </>
            ) : (
              <>
                <Mail className="w-4 h-4" />
                <span>Email-centric view shows all processed emails</span>
              </>
            )}
          </div>
        </div>

        {/* Conditional Content */}
        {viewMode === 'invoices' ? (
          <InvoiceList />
        ) : (
          <>
            {/* Stats Grid - Only show in email view */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-gradient-to-br from-slate-50 to-white rounded-lg p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <FileText className="w-10 h-10 text-slate-600" />
              <span className="text-2xl font-bold text-gray-900">{stats.total}</span>
            </div>
            <p className="text-sm text-slate-600">Total Processed</p>
          </div>
          
          <div className="bg-gradient-to-br from-blue-50 to-white rounded-lg p-6 border border-blue-100">
            <div className="flex items-center justify-between mb-4">
              <Clock className="w-10 h-10 text-blue-500" />
              <span className="text-2xl font-bold text-gray-900">{stats.processing}</span>
            </div>
            <p className="text-sm text-blue-700">Processing</p>
          </div>
          
          <div className="bg-gradient-to-br from-emerald-50 to-white rounded-lg p-6 border border-emerald-100">
            <div className="flex items-center justify-between mb-4">
              <DollarSign className="w-10 h-10 text-emerald-500" />
              <div className="text-right">
                {stats.currencyTotals && Object.keys(stats.currencyTotals).length > 0 ? (
                  Object.entries(stats.currencyTotals).map(([currency, totals]) => (
                    <div key={currency} className="text-2xl font-bold text-gray-900">
                      {formatCurrency(totals.total, currency)}
                    </div>
                  ))
                ) : (
                  <span className="text-2xl font-bold text-gray-900">-</span>
                )}
              </div>
            </div>
            <p className="text-sm text-emerald-700">Total Amount</p>
          </div>
          
          <div className="bg-gradient-to-br from-amber-50 to-white rounded-lg p-6 border border-amber-100">
            <div className="flex items-center justify-between mb-4">
              <Activity className="w-10 h-10 text-amber-600" />
              <span className="text-2xl font-bold text-gray-900">{stats.averageConfidence}%</span>
            </div>
            <p className="text-sm text-amber-700">Avg Confidence</p>
          </div>
        </div>

        {/* Recent Emails */}
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Recent Emails</h2>
          </div>
          
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-gray-400 animate-spin" />
            </div>
          ) : emails.length === 0 ? (
            <div className="text-center py-12">
              <Mail className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No emails processed yet</p>
              <p className="text-sm text-gray-400 mt-2">
                Forward an invoice to <span className="font-mono">siftmail@agentmail.to</span>
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead>
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Subject
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      From
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Confidence
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Time
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {emails.map((email) => (
                    <tr key={email.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusIcon(email.processing_status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {email.email_subject || 'No subject'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {email.email_from || 'Unknown'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {(email.extracted_data as any)?.data?.total || (email.extracted_data as any)?.total
                          ? formatCurrency(
                              (email.extracted_data as any)?.data?.total || (email.extracted_data as any)?.total, 
                              (email.extracted_data as any)?.data?.currency || (email.extracted_data as any)?.currency || 'USD'
                            )
                          : '-'
                        }
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {email.confidence_score ? (
                          <div className="flex items-center gap-1">
                            <span>{email.confidence_score}%</span>
                            {email.error_message && email.confidence_score < 100 && (
                              <div className="group relative inline-flex">
                                <Info className="w-4 h-4 text-gray-400 cursor-help hover:text-gray-600" />
                                <div className="absolute bottom-full left-0 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg invisible group-hover:visible transition-all duration-200 shadow-lg z-50 whitespace-normal" style={{ minWidth: '200px', maxWidth: '400px' }}>
                                  <div className="font-semibold mb-1">Why {email.confidence_score}%?</div>
                                  <div className="break-words">{email.error_message}</div>
                                  <div className="absolute top-full left-4 -mt-1">
                                    <div className="w-0 h-0 border-4 border-transparent border-t-gray-900"></div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        ) : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {format(new Date(email.created_at), 'MMM d, h:mm a')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {email.processing_status === 'failed' && (
                          <button
                            onClick={() => handleReprocess(email.id)}
                            className="text-blue-600 hover:text-blue-800 flex items-center space-x-1"
                          >
                            <RefreshCw className="w-4 h-4" />
                            <span>Retry</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* AgentMail Info */}
        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
          <div className="flex items-start space-x-3">
            <Mail className="w-6 h-6 text-blue-600 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-blue-900">Your AgentMail Inbox</h3>
              <p className="mt-1 text-sm text-blue-700">
                Forward invoices to: <span className="font-mono font-semibold">sift@agentmail.to</span>
              </p>
              <p className="mt-2 text-xs text-blue-600">
                Emails sent to this address will be automatically processed and added to your dashboard.
                {refreshing && ' Checking for new emails...'}
              </p>
            </div>
          </div>
        </div>
          </>
        )}
      </main>
    </div>
  )
}

export default Dashboard