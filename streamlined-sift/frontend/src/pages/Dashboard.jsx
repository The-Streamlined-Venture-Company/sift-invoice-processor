import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../utils/supabaseClient'
import { 
  TrendingUp,
  Clock,
  CheckCircle,
  AlertCircle,
  ChevronRight,
  Activity,
  RefreshCw
} from 'lucide-react'
import { format } from 'date-fns'

function Dashboard() {
  const [emails, setEmails] = useState([])
  const [stats, setStats] = useState({
    total: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    totalAmount: 0,
    averageConfidence: 0
  })
  const [loading, setLoading] = useState(true)
  const [client, setClient] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    fetchClientData()
    fetchEmails()
    const subscription = subscribeToEmails()
    
    return () => {
      subscription?.unsubscribe()
    }
  }, [])

  const fetchClientData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      const { data: clientData, error } = await supabase
        .from('clients')
        .select('*')
        .eq('id', user.id)
        .single()

      if (error) throw error
      setClient(clientData)
    } catch (error) {
      console.error('Error fetching client:', error)
    }
  }

  const fetchEmails = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      const { data, error } = await supabase
        .from('processed_emails')
        .select('*')
        .eq('client_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20)

      if (error) throw error

      setEmails(data)
      calculateStats(data)
      setLoading(false)
    } catch (error) {
      console.error('Error fetching emails:', error)
      setLoading(false)
    }
  }

  const calculateStats = (emailData) => {
    const stats = {
      total: emailData.length,
      processing: 0,
      completed: 0,
      failed: 0,
      totalAmount: 0,
      averageConfidence: 0
    }

    let totalConfidence = 0
    let confidenceCount = 0

    emailData.forEach(email => {
      switch (email.processing_status) {
        case 'processing':
        case 'reprocessing':
          stats.processing++
          break
        case 'completed':
          stats.completed++
          if (email.extracted_data?.total) {
            stats.totalAmount += parseFloat(email.extracted_data.total)
          }
          if (email.confidence_score) {
            totalConfidence += email.confidence_score
            confidenceCount++
          }
          break
        case 'failed':
          stats.failed++
          break
      }
    })

    if (confidenceCount > 0) {
      stats.averageConfidence = Math.round(totalConfidence / confidenceCount)
    }

    setStats(stats)
  }

  const subscribeToEmails = () => {
    const subscription = supabase
      .channel('email_updates')
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'processed_emails' 
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setEmails(prev => [payload.new, ...prev.slice(0, 19)])
          } else if (payload.eventType === 'UPDATE') {
            setEmails(prev => prev.map(email => 
              email.id === payload.new.id ? payload.new : email
            ))
          }
          fetchEmails()
        }
      )
      .subscribe()

    return subscription
  }

  const handleEmailClick = (emailId) => {
    navigate(`/emails/${emailId}`)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-gray-400">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50/30">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">Welcome back, {client?.name}</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-xl border border-gray-100 p-5 hover-lift">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 bg-gray-50 rounded-lg flex items-center justify-center">
                <Activity className="w-5 h-5 text-gray-600" />
              </div>
              <span className="text-xs text-green-600 font-medium">+12%</span>
            </div>
            <div className="text-2xl font-semibold text-gray-900">{stats.total}</div>
            <div className="text-sm text-gray-500 mt-1">Total processed</div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 p-5 hover-lift">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 bg-green-50 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-green-600" />
              </div>
              <span className="text-xs text-green-600 font-medium">+5%</span>
            </div>
            <div className="text-2xl font-semibold text-gray-900">
              {stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0}%
            </div>
            <div className="text-sm text-gray-500 mt-1">Success rate</div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 p-5 hover-lift">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 bg-gray-50 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-gray-600" />
              </div>
              <span className="text-xs text-green-600 font-medium">+18%</span>
            </div>
            <div className="text-2xl font-semibold text-gray-900">
              ${stats.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <div className="text-sm text-gray-500 mt-1">Total amount</div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 p-5 hover-lift">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 bg-gray-50 rounded-lg flex items-center justify-center">
                <Activity className="w-5 h-5 text-gray-600" />
              </div>
              <span className="text-xs text-green-600 font-medium">+3%</span>
            </div>
            <div className="text-2xl font-semibold text-gray-900">{stats.averageConfidence}%</div>
            <div className="text-sm text-gray-500 mt-1">Avg confidence</div>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Email Feed */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl border border-gray-100">
              <div className="px-6 py-4 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium text-gray-900">Recent emails</h2>
                  <div className="flex items-center space-x-2">
                    <span className="flex items-center text-xs text-gray-500">
                      <div className="w-1.5 h-1.5 bg-green-400 rounded-full mr-1.5 animate-pulse"></div>
                      Live
                    </span>
                    <button className="p-1.5 hover:bg-gray-50 rounded-lg transition-colors">
                      <RefreshCw className="w-4 h-4 text-gray-400" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-gray-50">
                {emails.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <div className="w-12 h-12 bg-gray-50 rounded-xl flex items-center justify-center mx-auto mb-3">
                      <Clock className="w-6 h-6 text-gray-400" />
                    </div>
                    <p className="text-gray-500 text-sm">No emails processed yet</p>
                    <p className="text-gray-400 text-xs mt-1">
                      Forward invoices to {client?.agentmail_inbox}@sift.ai
                    </p>
                  </div>
                ) : (
                  emails.map((email) => (
                    <div
                      key={email.id}
                      onClick={() => handleEmailClick(email.id)}
                      className="px-6 py-4 hover:bg-gray-50/50 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3 flex-1">
                          <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${
                            email.processing_status === 'completed' ? 'bg-green-400' :
                            email.processing_status === 'processing' ? 'bg-blue-400 animate-pulse' :
                            email.processing_status === 'reprocessing' ? 'bg-amber-400 animate-pulse' :
                            'bg-red-400'
                          }`} />
                          
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center space-x-2">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {email.email_subject || 'No subject'}
                              </p>
                            </div>
                            <p className="text-sm text-gray-500 mt-0.5">
                              {email.email_from || 'Unknown sender'}
                            </p>
                            {email.extracted_data && email.processing_status === 'completed' && (
                              <div className="flex items-center space-x-4 mt-2 text-xs text-gray-400">
                                {email.extracted_data.vendor && (
                                  <span>{email.extracted_data.vendor}</span>
                                )}
                                {email.extracted_data.total && (
                                  <span>${email.extracted_data.total}</span>
                                )}
                                {email.extracted_data.invoice_number && (
                                  <span>{email.extracted_data.invoice_number}</span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center space-x-3 ml-4">
                          <div className="text-right">
                            <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium ${
                              email.processing_status === 'completed' 
                                ? 'bg-green-50 text-green-700 border border-green-100' 
                                : email.processing_status === 'processing' || email.processing_status === 'reprocessing'
                                ? 'bg-blue-50 text-blue-700 border border-blue-100'
                                : 'bg-red-50 text-red-700 border border-red-100'
                            }`}>
                              {email.processing_status}
                            </span>
                            <p className="text-xs text-gray-400 mt-1">
                              {format(new Date(email.created_at), 'h:mm a')}
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-gray-400 transition-colors" />
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Quick Stats */}
            <div className="bg-white rounded-xl border border-gray-100 p-5">
              <h3 className="text-sm font-medium text-gray-900 mb-4">Today's activity</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Clock className="w-4 h-4 text-gray-400" />
                    <span className="text-sm text-gray-600">Processing</span>
                  </div>
                  <span className="text-sm font-medium text-gray-900">{stats.processing}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span className="text-sm text-gray-600">Completed</span>
                  </div>
                  <span className="text-sm font-medium text-gray-900">{stats.completed}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 text-red-500" />
                    <span className="text-sm text-gray-600">Failed</span>
                  </div>
                  <span className="text-sm font-medium text-gray-900">{stats.failed}</span>
                </div>
              </div>
            </div>

            {/* Your Inbox */}
            <div className="bg-gray-900 text-white rounded-xl p-5">
              <h3 className="text-sm font-medium mb-3">Your inbox</h3>
              <div className="bg-gray-800 rounded-lg px-3 py-2 font-mono text-sm">
                {client?.agentmail_inbox}@sift.ai
              </div>
              <p className="text-xs text-gray-400 mt-3">
                Forward invoices here for automatic processing
              </p>
            </div>

            {/* Recent Activity */}
            <div className="bg-white rounded-xl border border-gray-100 p-5">
              <h3 className="text-sm font-medium text-gray-900 mb-4">Recent activity</h3>
              <div className="space-y-3">
                {emails.slice(0, 5).map((email) => (
                  <div 
                    key={email.id}
                    className="flex items-start space-x-2 cursor-pointer group"
                    onClick={() => handleEmailClick(email.id)}
                  >
                    <div className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${
                      email.processing_status === 'completed' ? 'bg-green-400' :
                      email.processing_status === 'processing' ? 'bg-blue-400' :
                      'bg-red-400'
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-gray-700 truncate group-hover:text-gray-900">
                        {email.email_subject || 'No subject'}
                      </p>
                      <p className="text-xs text-gray-400">
                        {format(new Date(email.created_at), 'h:mm a')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashboard