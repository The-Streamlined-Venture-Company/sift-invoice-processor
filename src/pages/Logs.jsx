import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../utils/api'
import { format } from 'date-fns'
import {
  Activity,
  Mail,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  RefreshCw,
  FileText,
  Loader2,
  ChevronDown,
  ChevronRight,
  Zap,
  Database,
  Brain,
  Send,
  Eye
} from 'lucide-react'

function Logs() {
  const [logs, setLogs] = useState([])
  const [emails, setEmails] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [expandedEmails, setExpandedEmails] = useState(new Set())
  const [autoRefresh, setAutoRefresh] = useState(true)
  const navigate = useNavigate()

  // Fetch logs and emails
  const fetchLogs = async () => {
    try {
      setRefreshing(true)
      
      // Fetch processed emails with their status
      const response = await api.getProcessedEmails(1, 100)
      
      // Also fetch detailed processing logs
      const logsResponse = await fetch('/api/logs?limit=200')
      const logsData = await logsResponse.json()
      
      if (logsData.success && logsData.logs) {
        // Use real logs instead of generated ones
        const sortedLogs = logsData.logs
          .filter(log => log && log.created_at)
          .sort((a, b) => {
            try {
              return new Date(b.created_at) - new Date(a.created_at)
            } catch (err) {
              return 0
            }
          })
        setLogs(sortedLogs)
      }
      
      if (response.emails) {
        // Sort by created_at descending (newest first)
        const sortedEmails = response.emails
          .filter(email => email && email.created_at) // Filter out emails without timestamps
          .sort((a, b) => {
            try {
              return new Date(b.created_at) - new Date(a.created_at)
            } catch (err) {
              return 0 // Keep original order if date parsing fails
            }
          })
        setEmails(sortedEmails)
        
        // Skip generated logs - we're using real logs from the API now
        /*
        // Generate logs from email processing stages
        const generatedLogs = []
        sortedEmails.forEach(email => {
          // Skip if no valid timestamp
          if (!email.created_at) return
          
          // Email received log
          generatedLogs.push({
            id: `${email.id}-received`,
            timestamp: email.created_at,
            type: 'email_received',
            message: `Email received: ${email.email_subject || 'No subject'}`,
            details: {
              from: email.email_from,
              subject: email.email_subject,
              attachments: email.attachment_count || 0
            },
            status: 'success',
            email_id: email.id
          })
          
          // Processing started log
          if (email.processing_started_at) {
            generatedLogs.push({
              id: `${email.id}-processing`,
              timestamp: email.processing_started_at,
              type: 'processing_started',
              message: `Processing started for: ${email.email_subject}`,
              status: 'info',
              email_id: email.id
            })
          }
          
          // AI extraction log
          if (email.extracted_data) {
            generatedLogs.push({
              id: `${email.id}-extraction`,
              timestamp: email.extraction_completed_at || email.updated_at,
              type: 'ai_extraction',
              message: `AI extracted invoice data with ${email.confidence_score}% confidence`,
              details: {
                vendor: email.vendor,
                total: email.total,
                currency: email.currency,
                confidence: email.confidence_score
              },
              status: email.confidence_score >= 80 ? 'success' : 'warning',
              email_id: email.id
            })
          }
          
          // Completion or error log
          if (email.processing_status === 'completed') {
            generatedLogs.push({
              id: `${email.id}-completed`,
              timestamp: email.updated_at,
              type: 'processing_completed',
              message: `Successfully processed invoice from ${email.vendor}`,
              status: 'success',
              email_id: email.id
            })
          } else if (email.processing_status === 'failed') {
            generatedLogs.push({
              id: `${email.id}-failed`,
              timestamp: email.updated_at,
              type: 'processing_failed',
              message: `Failed to process: ${email.error_message || 'Unknown error'}`,
              status: 'error',
              email_id: email.id
            })
          }
        })
        
        // Sort logs by timestamp descending
        generatedLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        setLogs(generatedLogs)
        */
      }
    } catch (error) {
      console.error('Error fetching logs:', error)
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
    
    // Initial fetch
    fetchLogs()
    
    // Set up auto-refresh if enabled
    let interval
    if (autoRefresh) {
      interval = setInterval(fetchLogs, 3000) // Refresh every 3 seconds
    }
    
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [navigate, autoRefresh])

  const toggleEmailExpansion = (emailId) => {
    const newExpanded = new Set(expandedEmails)
    if (newExpanded.has(emailId)) {
      newExpanded.delete(emailId)
    } else {
      newExpanded.add(emailId)
    }
    setExpandedEmails(newExpanded)
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-500" />
      case 'error':
        return <XCircle className="w-5 h-5 text-red-500" />
      case 'warning':
        return <AlertCircle className="w-5 h-5 text-yellow-500" />
      case 'info':
        return <Clock className="w-5 h-5 text-blue-500" />
      default:
        return <Activity className="w-5 h-5 text-gray-400" />
    }
  }

  const getTypeIcon = (type) => {
    switch (type) {
      case 'email_received':
        return <Mail className="w-5 h-5 text-blue-600" />
      case 'processing_started':
        return <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
      case 'ai_processing_started':
      case 'ai_processing_completed':
        return <Brain className="w-5 h-5 text-purple-600" />
      case 'pdf_detected':
      case 'attachment_fetched':
        return <FileText className="w-5 h-5 text-blue-500" />
      case 'multiple_invoices_detected':
        return <FileText className="w-5 h-5 text-orange-600" />
      case 'invoice_saved':
      case 'database_saved':
        return <Database className="w-5 h-5 text-green-600" />
      case 'webhook_received':
      case 'webhook_sent':
        return <Send className="w-5 h-5 text-orange-600" />
      case 'processing_completed':
        return <CheckCircle className="w-5 h-5 text-green-600" />
      case 'processing_failed':
        return <XCircle className="w-5 h-5 text-red-600" />
      case 'duplicate_detected':
        return <AlertCircle className="w-5 h-5 text-yellow-600" />
      case 'polling_check':
        return <Activity className="w-5 h-5 text-gray-600" />
      default:
        return <Activity className="w-5 h-5 text-gray-600" />
    }
  }

  const getProcessingStage = (email) => {
    if (email.processing_status === 'completed') return 'Completed'
    if (email.processing_status === 'failed') return 'Failed'
    if (email.processing_status === 'processing') return 'Processing'
    if (email.extracted_data) return 'Extracting'
    return 'Received'
  }

  const getStageColor = (stage) => {
    switch (stage) {
      case 'Completed': return 'text-green-600 bg-green-50'
      case 'Failed': return 'text-red-600 bg-red-50'
      case 'Processing': return 'text-blue-600 bg-blue-50'
      case 'Extracting': return 'text-purple-600 bg-purple-50'
      case 'Received': return 'text-gray-600 bg-gray-50'
      default: return 'text-gray-600 bg-gray-50'
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Activity className="w-8 h-8 text-indigo-600" />
              <h1 className="text-2xl font-bold text-gray-900">Processing Logs</h1>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  autoRefresh 
                    ? 'bg-green-100 text-green-700 hover:bg-green-200' 
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Zap className={`w-4 h-4 mr-2 ${autoRefresh ? 'animate-pulse' : ''}`} />
                {autoRefresh ? 'Auto-refresh ON' : 'Auto-refresh OFF'}
              </button>
              <button
                onClick={fetchLogs}
                disabled={refreshing}
                className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="px-6 py-8 max-w-7xl mx-auto">
        {/* Status Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-lg p-4 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Emails</p>
                <p className="text-2xl font-bold text-gray-900">{emails.length}</p>
              </div>
              <Mail className="w-8 h-8 text-gray-400" />
            </div>
          </div>
          
          <div className="bg-white rounded-lg p-4 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Processing</p>
                <p className="text-2xl font-bold text-blue-600">
                  {emails.filter(e => e.processing_status === 'processing').length}
                </p>
              </div>
              <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
            </div>
          </div>
          
          <div className="bg-white rounded-lg p-4 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Completed</p>
                <p className="text-2xl font-bold text-green-600">
                  {emails.filter(e => e.processing_status === 'completed').length}
                </p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-400" />
            </div>
          </div>
          
          <div className="bg-white rounded-lg p-4 border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Failed</p>
                <p className="text-2xl font-bold text-red-600">
                  {emails.filter(e => e.processing_status === 'failed').length}
                </p>
              </div>
              <XCircle className="w-8 h-8 text-red-400" />
            </div>
          </div>
        </div>

        {/* Email Processing Pipeline */}
        <div className="bg-white rounded-lg border border-gray-200 mb-8">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Email Processing Pipeline</h2>
            <p className="text-sm text-gray-500 mt-1">Real-time view of emails being processed</p>
          </div>
          
          <div className="divide-y divide-gray-200">
            {emails.length === 0 ? (
              <div className="text-center py-12">
                <Mail className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">No emails received yet</p>
                <p className="text-sm text-gray-400 mt-2">
                  Forward invoices to <span className="font-mono">siftmail@agentmail.to</span>
                </p>
              </div>
            ) : (
              emails.slice(0, 10).map(email => {
                const isExpanded = expandedEmails.has(email.id)
                const stage = getProcessingStage(email)
                const emailLogs = logs.filter(log => log.email_id === email.id)
                
                return (
                  <div key={email.id} className="hover:bg-gray-50">
                    <div
                      className="p-4 cursor-pointer"
                      onClick={() => toggleEmailExpansion(email.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          {isExpanded ? (
                            <ChevronDown className="w-5 h-5 text-gray-400" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-gray-400" />
                          )}
                          <div className="flex-1">
                            <div className="flex items-center space-x-3">
                              <p className="font-medium text-gray-900">
                                {email.email_subject || 'No subject'}
                              </p>
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStageColor(stage)}`}>
                                {stage}
                              </span>
                            </div>
                            <p className="text-sm text-gray-500 mt-1">
                              From: {email.email_from} • {email.created_at ? format(new Date(email.created_at), 'MMM d, HH:mm:ss') : 'Unknown time'}
                            </p>
                          </div>
                        </div>
                        
                        {email.processing_status === 'processing' && (
                          <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
                        )}
                        {email.processing_status === 'completed' && (
                          <CheckCircle className="w-5 h-5 text-green-500" />
                        )}
                        {email.processing_status === 'failed' && (
                          <XCircle className="w-5 h-5 text-red-500" />
                        )}
                      </div>
                    </div>
                    
                    {isExpanded && (
                      <div className="px-4 pb-4 pl-12">
                        <div className="bg-gray-50 rounded-lg p-4">
                          <h4 className="text-sm font-medium text-gray-700 mb-3">Processing Timeline</h4>
                          <div className="space-y-2">
                            {emailLogs.map(log => (
                              <div key={log.id} className="flex items-start space-x-3">
                                <div className="flex-shrink-0 mt-1">
                                  {getTypeIcon(log.type)}
                                </div>
                                <div className="flex-1">
                                  <p className="text-sm text-gray-900">{log.message}</p>
                                  {log.details && (
                                    <div className="text-xs text-gray-500 mt-1">
                                      {log.details.vendor && <span>Vendor: {log.details.vendor} • </span>}
                                      {log.details.total && <span>Total: {log.details.currency} {log.details.total} • </span>}
                                      {log.details.confidence && <span>Confidence: {log.details.confidence}%</span>}
                                    </div>
                                  )}
                                  <p className="text-xs text-gray-400 mt-1">
                                    {log.created_at ? format(new Date(log.created_at), 'HH:mm:ss.SSS') : 'Unknown time'}
                                  </p>
                                </div>
                                <div className="flex-shrink-0">
                                  {getStatusIcon(log.status)}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                        
                        {email.extracted_data && (
                          <div className="mt-4 bg-blue-50 rounded-lg p-4">
                            <h4 className="text-sm font-medium text-blue-900 mb-2">Extracted Data</h4>
                            <div className="grid grid-cols-2 gap-2 text-sm">
                              <div>
                                <span className="text-blue-700">Vendor:</span>
                                <span className="text-blue-900 ml-2">{email.vendor}</span>
                              </div>
                              <div>
                                <span className="text-blue-700">Invoice #:</span>
                                <span className="text-blue-900 ml-2">{email.invoice_number}</span>
                              </div>
                              <div>
                                <span className="text-blue-700">Total:</span>
                                <span className="text-blue-900 ml-2">{email.currency} {email.total}</span>
                              </div>
                              <div>
                                <span className="text-blue-700">Confidence:</span>
                                <span className="text-blue-900 ml-2">{email.confidence_score}%</span>
                              </div>
                            </div>
                          </div>
                        )}
                        
                        {email.error_message && (
                          <div className="mt-4 bg-red-50 rounded-lg p-4">
                            <h4 className="text-sm font-medium text-red-900 mb-1">Error Details</h4>
                            <p className="text-sm text-red-700">{email.error_message}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Activity Log */}
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Activity Log</h2>
            <p className="text-sm text-gray-500 mt-1">Detailed system activity</p>
          </div>
          
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-gray-400 animate-spin" />
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12">
              <Activity className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No activity yet</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
              {logs.map(log => (
                <div key={log.id} className="p-4 hover:bg-gray-50">
                  <div className="flex items-start space-x-3">
                    <div className="flex-shrink-0 mt-1">
                      {getTypeIcon(log.type)}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-gray-900">{log.message}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {log.created_at ? format(new Date(log.created_at), 'MMM d, yyyy HH:mm:ss') : 'Unknown time'}
                      </p>
                    </div>
                    <div className="flex-shrink-0">
                      {getStatusIcon(log.status)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Logs