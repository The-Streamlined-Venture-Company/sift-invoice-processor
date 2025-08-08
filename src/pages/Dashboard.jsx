import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../utils/api'
import { 
  TrendingUp,
  Clock,
  CheckCircle,
  AlertCircle,
  ChevronRight,
  Activity,
  RefreshCw,
  Mail,
  FileText,
  DollarSign
} from 'lucide-react'
import { format } from 'date-fns'

function Dashboard() {
  const [emails, setEmails] = useState([])
  const [stats, setStats] = useState({
    total: 12,
    processing: 2,
    completed: 9,
    failed: 1,
    totalAmount: 45230.50,
    averageConfidence: 94
  })
  const [loading, setLoading] = useState(false)
  const [client, setClient] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    // Check if user is logged in
    const user = localStorage.getItem('user')
    if (!user) {
      navigate('/login')
      return
    }
    
    // Set mock data for testing
    setClient(JSON.parse(user))
    
    // Set mock emails for testing
    setEmails([
      {
        id: 1,
        email_subject: 'Invoice #2024-001 from Acme Corp',
        email_from: 'billing@acmecorp.com',
        processing_status: 'completed',
        confidence_score: 98,
        created_at: new Date().toISOString(),
        extracted_data: {
          invoice_number: '2024-001',
          amount: 12500.00,
          vendor: 'Acme Corp'
        }
      },
      {
        id: 2,
        email_subject: 'Payment Receipt - Order #78945',
        email_from: 'accounts@techsupply.com',
        processing_status: 'completed',
        confidence_score: 95,
        created_at: new Date(Date.now() - 3600000).toISOString(),
        extracted_data: {
          invoice_number: '78945',
          amount: 8750.00,
          vendor: 'Tech Supply Co'
        }
      },
      {
        id: 3,
        email_subject: 'Monthly Service Invoice',
        email_from: 'invoice@cloudservices.io',
        processing_status: 'processing',
        confidence_score: null,
        created_at: new Date(Date.now() - 7200000).toISOString(),
        extracted_data: null
      }
    ])
  }, [navigate])

  const handleLogout = async () => {
    try {
      await api.logout()
      localStorage.removeItem('user')
      navigate('/login')
    } catch (error) {
      console.error('Logout error:', error)
    }
  }

  const handleReprocess = async (emailId) => {
    console.log('Reprocessing email:', emailId)
    // Mock reprocess action
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />
      case 'processing':
        return <Clock className="w-5 h-5 text-blue-500" />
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
              <span className="text-sm text-gray-600">
                {client?.email || 'test@example.com'}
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
        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <FileText className="w-10 h-10 text-gray-900" />
              <span className="text-2xl font-bold text-gray-900">{stats.total}</span>
            </div>
            <p className="text-sm text-gray-600">Total Processed</p>
          </div>
          
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <Clock className="w-10 h-10 text-blue-500" />
              <span className="text-2xl font-bold text-gray-900">{stats.processing}</span>
            </div>
            <p className="text-sm text-gray-600">Processing</p>
          </div>
          
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <DollarSign className="w-10 h-10 text-green-500" />
              <span className="text-2xl font-bold text-gray-900">
                ${stats.totalAmount.toLocaleString()}
              </span>
            </div>
            <p className="text-sm text-gray-600">Total Amount</p>
          </div>
          
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <Activity className="w-10 h-10 text-purple-500" />
              <span className="text-2xl font-bold text-gray-900">{stats.averageConfidence}%</span>
            </div>
            <p className="text-sm text-gray-600">Avg Confidence</p>
          </div>
        </div>

        {/* Recent Emails */}
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Recent Emails</h2>
          </div>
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
                      {email.email_subject}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {email.email_from}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {email.extracted_data?.amount 
                        ? `$${email.extracted_data.amount.toLocaleString()}`
                        : '-'
                      }
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {email.confidence_score ? `${email.confidence_score}%` : '-'}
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
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default Dashboard