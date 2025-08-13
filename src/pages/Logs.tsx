import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { ProcessedEmail, LogEntry } from '../types'
import {
  Activity,
  Mail,
  Clock,
  CheckCircle,
  XCircle,
  RefreshCw,
  FileText,
  Loader2,
  ChevronDown,
  ChevronRight,
  Zap,
  Brain,
  Inbox
} from 'lucide-react'

function Logs() {
  const [emails, setEmails] = useState<ProcessedEmail[]>([])
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [expandedEmails, setExpandedEmails] = useState<Set<string>>(new Set())
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true)
  const [activeView, setActiveView] = useState<'emails' | 'pdfs'>('emails')
  const navigate = useNavigate()

  // Fetch emails and their logs
  const fetchData = async (): Promise<void> => {
    try {
      setRefreshing(true)
      
      // Fetch ALL emails (not just invoices) directly from emails endpoint
      const response = await fetch('/api/emails?limit=100')
      const emailData = await response.json()
      
      // Fetch detailed processing logs
      const logsResponse = await fetch('/api/logs?limit=500')
      const logsData = await logsResponse.json()
      
      if (logsData.success && logsData.logs) {
        const sortedLogs = (logsData.logs as LogEntry[])
          .filter((log: LogEntry) => log && log.created_at)
          .sort((a: LogEntry, b: LogEntry) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        setLogs(sortedLogs)
      }
      
      if (emailData.emails) {
        const sortedEmails = (emailData.emails as ProcessedEmail[])
          .filter((email: ProcessedEmail) => email && email.created_at)
          .sort((a: ProcessedEmail, b: ProcessedEmail) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        setEmails(sortedEmails)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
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
    fetchData()
    
    // Auto-refresh
    let interval: NodeJS.Timeout | undefined
    if (autoRefresh) {
      interval = setInterval(fetchData, 3000)
    }
    
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [navigate, autoRefresh])

  const toggleEmailExpansion = (emailId: string): void => {
    const newExpanded = new Set(expandedEmails)
    if (newExpanded.has(emailId)) {
      newExpanded.delete(emailId)
    } else {
      newExpanded.add(emailId)
    }
    setExpandedEmails(newExpanded)
  }

  const getEmailStatus = (email: ProcessedEmail) => {
    if (email.processing_status === 'completed') {
      return { label: 'Completed', color: 'text-green-600 bg-green-50', icon: CheckCircle }
    }
    if (email.processing_status === 'failed') {
      return { label: 'Failed', color: 'text-red-600 bg-red-50', icon: XCircle }
    }
    if (email.processing_status === 'processing') {
      return { label: 'Processing', color: 'text-blue-600 bg-blue-50 animate-pulse', icon: Loader2 }
    }
    if (email.extracted_data) {
      return { label: 'Processing', color: 'text-blue-600 bg-blue-50', icon: Brain }
    }
    return { label: 'Just Arrived', color: 'text-gray-600 bg-gray-50', icon: Inbox }
  }

  const getLogIcon = (type: string) => {
    switch (type) {
      case 'email_received':
        return <Mail className="w-4 h-4 text-gray-500" />
      case 'processing_started':
        return <Clock className="w-4 h-4 text-blue-500" />
      case 'ai_processing_started':
      case 'ai_processing_completed':
        return <Brain className="w-4 h-4 text-purple-500" />
      case 'pdf_detected':
      case 'attachment_fetched':
        return <FileText className="w-4 h-4 text-gray-500" />
      case 'processing_completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />
      case 'processing_failed':
        return <XCircle className="w-4 h-4 text-red-500" />
      default:
        return <Activity className="w-4 h-4 text-gray-400" />
    }
  }

  const formatTimestamp = (timestamp: string): string => {
    if (!timestamp) return 'Unknown time'
    const date = new Date(timestamp)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    
    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins} min${diffMins === 1 ? '' : 's'} ago`
    if (diffMins < 1440) return format(date, 'HH:mm')
    return format(date, 'MMM d, HH:mm')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Activity className="w-8 h-8 text-gray-700" />
              <h1 className="text-2xl font-bold text-gray-900">Activity Log</h1>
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
                {autoRefresh ? 'Live' : 'Paused'}
              </button>
              <button
                onClick={fetchData}
                disabled={refreshing}
                className="flex items-center px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="px-6 py-8 max-w-6xl mx-auto">
        {/* View Toggle */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveView('emails')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 ${
              activeView === 'emails' 
                ? 'bg-teal-600 text-white' 
                : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
            }`}
          >
            <Mail className="w-4 h-4" />
            Emails Received
          </button>
          <button
            onClick={() => setActiveView('pdfs')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 ${
              activeView === 'pdfs' 
                ? 'bg-teal-600 text-white' 
                : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
            }`}
          >
            <FileText className="w-4 h-4" />
            Individual PDFs
          </button>
        </div>
        
        {/* Content Section */}
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">
              {activeView === 'emails' ? 'Emails Received' : 'Individual PDF Processing'}
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              {activeView === 'emails' 
                ? 'Click on an email to see processing details' 
                : 'Each PDF processed separately from multi-PDF emails'}
            </p>
          </div>
          
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-gray-400 animate-spin" />
            </div>
          ) : (activeView === 'emails' 
            ? emails.filter(email => {
                // Show only original emails (not the split PDF records)
                const messageId = email.email_message_id || '';
                const isSplitRecord = messageId.includes('_') && messageId.match(/_\d+$/);
                return !isSplitRecord;
              })
            : emails.filter(email => {
                // Show only split PDF records
                const messageId = email.email_message_id || '';
                const isSplitRecord = messageId.includes('_') && messageId.match(/_\d+$/);
                return isSplitRecord;
              })
          ).length === 0 ? (
            <div className="text-center py-12">
              <Mail className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No emails received yet</p>
              <p className="text-sm text-gray-400 mt-2">
                Send invoices to <span className="font-mono bg-gray-100 px-2 py-1 rounded">siftmail@agentmail.to</span>
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {(activeView === 'emails' 
                ? emails.filter(email => {
                    // Show only original emails (not the split PDF records)
                    // Split PDFs have message_id with suffix like "_0", "_1", etc.
                    const messageId = email.email_message_id || '';
                    const isSplitRecord = messageId.includes('_') && messageId.match(/_\d+$/);
                    return !isSplitRecord;
                  })
                : emails.filter(email => {
                    // Show only split PDF records
                    const messageId = email.email_message_id || '';
                    const isSplitRecord = messageId.includes('_') && messageId.match(/_\d+$/);
                    return isSplitRecord;
                  })
              ).map(email => {
                const isExpanded = expandedEmails.has(email.id)
                const status = getEmailStatus(email)
                const StatusIcon = status.icon
                const emailLogs = logs.filter(log => log.email_id === email.id)
                
                return (
                  <div key={email.id} className="transition-colors hover:bg-gray-50">
                    {/* Email Header - Clickable */}
                    <div
                      className="p-4 cursor-pointer flex items-center space-x-3"
                      onClick={() => toggleEmailExpansion(email.id)}
                    >
                      <div className="flex-shrink-0">
                        {isExpanded ? (
                          <ChevronDown className="w-5 h-5 text-gray-400" />
                        ) : (
                          <ChevronRight className="w-5 h-5 text-gray-400" />
                        )}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-3">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {(() => {
                              let subject = email.email_subject || 'No subject';
                              // Remove all 'Fwd: ' prefixes (case insensitive, multiple occurrences)
                              subject = subject.replace(/^(fwd:\s*)+/gi, '');
                              // For PDF view, extract just the filename part after ' - '
                              if (activeView === 'pdfs' && subject.includes(' - ')) {
                                const parts = subject.split(' - ');
                                return parts[parts.length - 1];
                              }
                              return subject;
                            })()}
                          </p>
                        </div>
                        <div className="flex items-center space-x-2 mt-1">
                          <p className="text-xs text-gray-500">
                            {(() => {
                              // Handle different email_from formats
                              const from = email.email_from;
                              if (!from) return 'Unknown sender';
                              
                              // If it's a JSON string array
                              if (from.startsWith('[{')) {
                                try {
                                  const parsed = JSON.parse(from);
                                  return parsed[0]?.email || 'Unknown sender';
                                } catch {
                                  return from;
                                }
                              }
                              
                              // If it contains angle brackets
                              if (from.includes('<')) {
                                return from.split('<')[0].trim();
                              }
                              
                              // Otherwise return as is
                              return from;
                            })()}
                          </p>
                          <span className="text-xs text-gray-400">•</span>
                          <p className="text-xs text-gray-500">
                            {formatTimestamp(email.created_at)}
                          </p>
                          {(email.attachment_count ?? 0) > 0 && (
                            <>
                              <span className="text-xs text-gray-400">•</span>
                              <div className="flex items-center">
                                <FileText className="w-3 h-3 text-gray-400 mr-1" />
                                <span className="text-xs text-gray-500">{email.attachment_count}</span>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-3">
                        <span 
                          className={`px-2.5 py-1 rounded-full text-xs font-medium ${status.color}`}
                          title={email.error_message || (status.label === 'Failed' ? 'Processing failed' : '')}
                        >
                          {status.label}
                        </span>
                        <StatusIcon 
                          className={`w-5 h-5 ${
                            status.label === 'Processing' ? 'text-blue-500 animate-spin' : 
                            status.label === 'Completed' ? 'text-green-500' :
                            status.label === 'Failed' ? 'text-red-500' :
                            'text-gray-400'
                          }`}
                        />
                      </div>
                    </div>
                    
                    {/* Expanded Details */}
                    {isExpanded && (
                      <div className="px-4 pb-4 pl-12 border-t border-gray-100">
                        <div className="mt-4">
                          {/* Processing Timeline */}
                          {emailLogs.length > 0 && (
                            <div className="bg-gray-50 rounded-lg p-4">
                              <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wider mb-3">
                                Processing Timeline ({emailLogs.length} events)
                              </h4>
                              <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                                {emailLogs.map(log => (
                                  <div key={log.id} className="flex items-start space-x-3">
                                    <div className="flex-shrink-0 mt-0.5">
                                      {getLogIcon(log.event_type)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm text-gray-700">{log.message}</p>
                                      <p className="text-xs text-gray-400 mt-0.5">
                                        {format(new Date(log.created_at), 'HH:mm:ss.SSS')}
                                      </p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          
                          {/* Extracted Data */}
                          {email.extracted_data && email.vendor && (
                            <div className="mt-4 bg-blue-50 rounded-lg p-4">
                              <h4 className="text-xs font-semibold text-blue-900 uppercase tracking-wider mb-3">
                                Extracted Invoice Data
                              </h4>
                              <div className="grid grid-cols-2 gap-3 text-sm">
                                <div>
                                  <span className="text-blue-600 text-xs">Vendor</span>
                                  <p className="text-blue-900 font-medium">{email.vendor}</p>
                                </div>
                                <div>
                                  <span className="text-blue-600 text-xs">Total</span>
                                  <p className="text-blue-900 font-medium">
                                    {email.currency} {email.total}
                                  </p>
                                </div>
                                {email.invoice_number && (
                                  <div>
                                    <span className="text-blue-600 text-xs">Invoice #</span>
                                    <p className="text-blue-900 font-medium">{email.invoice_number}</p>
                                  </div>
                                )}
                                <div>
                                  <span className="text-blue-600 text-xs">Confidence</span>
                                  <p className="text-blue-900 font-medium">{email.confidence_score}%</p>
                                </div>
                              </div>
                            </div>
                          )}
                          
                          {/* Error Message - ONLY for actual processing failures */}
                          {email.error_message && email.processing_status === 'failed' && (
                            <div className="mt-4 bg-red-50 rounded-lg p-4">
                              <h4 className="text-xs font-semibold text-red-900 uppercase tracking-wider mb-2">
                                Error Details
                              </h4>
                              <p className="text-sm text-red-700">{email.error_message}</p>
                            </div>
                          )}
                          
                          {/* Confidence Explanation - show different styles based on missing field count */}
                          {email.processing_status === 'completed' && email.confidence_explanation && (() => {
                            // Count how many important fields are missing
                            const missingFields = [];
                            if (!email.account_number) missingFields.push('account number');
                            if (!email.bank) missingFields.push('bank');
                            if (!email.sort_code) missingFields.push('sort code');
                            if (!email.swift_code) missingFields.push('SWIFT code');
                            if (!email.description) missingFields.push('description');
                            if (!email.invoice_date) missingFields.push('invoice date');
                            if (!email.due_date) missingFields.push('due date');
                            
                            const missingCount = missingFields.length;
                            
                            // Show note if any fields are missing
                            if (missingCount > 0) {
                              // Many missing fields (>3) - amber warning
                              if (missingCount > 3) {
                                return (
                                  <div className="mt-4 bg-amber-50 rounded-lg p-4">
                                    <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">
                                      Multiple fields couldn't be extracted ({missingCount} missing)
                                    </h4>
                                    <p className="text-sm text-amber-600">{email.confidence_explanation}</p>
                                    <p className="text-xs text-amber-500 mt-2">Missing: {missingFields.join(', ')}</p>
                                  </div>
                                );
                              }
                              // Few missing fields (1-3) - subtle gray note
                              else {
                                return (
                                  <div className="mt-4 bg-gray-50 rounded-lg p-4">
                                    <h4 className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2">
                                      Note: {missingFields.join(', ')} not found
                                    </h4>
                                    <p className="text-sm text-gray-500">{email.confidence_explanation}</p>
                                  </div>
                                );
                              }
                            }
                            return null;
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Logs