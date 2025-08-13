import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../utils/supabaseClient'
import { ProcessedEmail } from '../types'
import { 
  ArrowLeft, 
  RefreshCw, 
  CheckCircle, 
  AlertCircle,
  FileText,
  Calendar,
  DollarSign,
  Tag,
  Edit,
  Save,
  X
} from 'lucide-react'
import { format } from 'date-fns'
import axios from 'axios'

function EmailDetails() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [email, setEmail] = useState<ProcessedEmail | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [editing, setEditing] = useState<boolean>(false)
  const [editedData, setEditedData] = useState<any>({})
  const [saving, setSaving] = useState<boolean>(false)
  const [reprocessing, setReprocessing] = useState<boolean>(false)

  useEffect(() => {
    fetchEmailDetails()
  }, [id])

  const fetchEmailDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('processed_emails')
        .select('*')
        .eq('id', id)
        .single()

      if (error) throw error

      setEmail(data)
      setEditedData(data.extracted_data || {})
      setLoading(false)
    } catch (error) {
      console.error('Error fetching email details:', error)
      setLoading(false)
    }
  }

  const handleReprocess = async () => {
    setReprocessing(true)
    
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const token = (await supabase.auth.getSession()).data.session?.access_token

      if (!user) throw new Error('User not authenticated')
      
      await axios.post(
        `/api/clients/${user.id}/reprocess`,
        { emailId: id },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      setTimeout(() => {
        fetchEmailDetails()
        setReprocessing(false)
      }, 2000)
    } catch (error) {
      console.error('Error reprocessing email:', error)
      setReprocessing(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    
    try {
      const { error } = await supabase
        .from('processed_emails')
        .update({ 
          extracted_data: editedData,
          processing_status: 'completed'
        })
        .eq('id', id)

      if (error) throw error

      if (email) {
        setEmail({ ...email, extracted_data: editedData })
      }
      setEditing(false)
    } catch (error) {
      console.error('Error saving changes:', error)
    } finally {
      setSaving(false)
    }
  }

  const getStatusIcon = () => {
    switch (email?.processing_status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-success-500" />
      case 'processing':
      case 'reprocessing':
        return <RefreshCw className="w-5 h-5 text-secondary-500 animate-spin" />
      case 'failed':
        return <AlertCircle className="w-5 h-5 text-error-500" />
      default:
        return null
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading email details...</div>
      </div>
    )
  }

  if (!email) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Email not found</p>
        <button
          onClick={() => navigate('/dashboard')}
          className="btn-primary mt-4"
        >
          Back to Dashboard
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/dashboard')}
            className="p-2 hover:bg-gray-100 rounded-soft transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </button>
          <div>
            <h1 className="text-3xl font-semibold text-gray-900">Email Details</h1>
            <p className="text-gray-600 mt-1">{email.email_subject || 'No subject'}</p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          {email.processing_status === 'completed' && !editing && (
            <button
              onClick={() => setEditing(true)}
              className="btn-secondary flex items-center space-x-2"
            >
              <Edit className="w-4 h-4" />
              <span>Edit</span>
            </button>
          )}
          {editing && (
            <>
              <button
                onClick={() => {
                  setEditing(false)
                  setEditedData(email.extracted_data || {})
                }}
                className="btn-secondary flex items-center space-x-2"
              >
                <X className="w-4 h-4" />
                <span>Cancel</span>
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="btn-success flex items-center space-x-2"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save'}</span>
              </button>
            </>
          )}
          <button
            onClick={handleReprocess}
            disabled={reprocessing}
            className="btn-primary flex items-center space-x-2"
          >
            <RefreshCw className={`w-4 h-4 ${reprocessing ? 'animate-spin' : ''}`} />
            <span>{reprocessing ? 'Reprocessing...' : 'Reprocess'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-800">Email Information</h2>
              <div className="flex items-center space-x-2">
                {getStatusIcon()}
                <span className={`status-badge ${
                  email.processing_status === 'completed' ? 'status-completed' :
                  email.processing_status === 'processing' ? 'status-processing' :
                  email.processing_status === 'reprocessing' ? 'status-processing' :
                  'status-failed'
                }`}>
                  {email.processing_status}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-500">From</label>
                <p className="text-gray-900">{email.email_from || 'Unknown'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">Subject</label>
                <p className="text-gray-900">{email.email_subject || 'No subject'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">Received</label>
                <p className="text-gray-900">
                  {format(new Date(email.created_at), 'PPpp')}
                </p>
              </div>
              {email.confidence_score && (
                <div>
                  <label className="text-sm font-medium text-gray-500">Confidence Score</label>
                  <div className="flex items-center space-x-2 mt-1">
                    <div className="flex-1 bg-gray-200 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full ${
                          email.confidence_score >= 85 ? 'bg-success-500' :
                          email.confidence_score >= 70 ? 'bg-warning-500' :
                          'bg-error-500'
                        }`}
                        style={{ width: `${email.confidence_score}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium text-gray-700">
                      {email.confidence_score}%
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {email.extracted_data && (
            <div className="card">
              <h2 className="text-xl font-semibold text-gray-800 mb-6">Extracted Data</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label">Vendor</label>
                  {editing ? (
                    <input
                      type="text"
                      value={editedData.vendor || ''}
                      onChange={(e) => setEditedData({ ...editedData, vendor: e.target.value })}
                      className="input"
                    />
                  ) : (
                    <p className="text-gray-900">{email.extracted_data.vendor || 'N/A'}</p>
                  )}
                </div>

                <div>
                  <label className="label">Invoice Number</label>
                  {editing ? (
                    <input
                      type="text"
                      value={editedData.invoice_number || ''}
                      onChange={(e) => setEditedData({ ...editedData, invoice_number: e.target.value })}
                      className="input"
                    />
                  ) : (
                    <p className="text-gray-900">{email.extracted_data.invoice_number || 'N/A'}</p>
                  )}
                </div>

                <div>
                  <label className="label">Date</label>
                  {editing ? (
                    <input
                      type="date"
                      value={editedData.date || ''}
                      onChange={(e) => setEditedData({ ...editedData, date: e.target.value })}
                      className="input"
                    />
                  ) : (
                    <p className="text-gray-900">
                      {email.extracted_data.date ? 
                        format(new Date(email.extracted_data.date), 'PP') : 'N/A'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="label">Due Date</label>
                  {editing ? (
                    <input
                      type="date"
                      value={editedData.due_date || ''}
                      onChange={(e) => setEditedData({ ...editedData, due_date: e.target.value })}
                      className="input"
                    />
                  ) : (
                    <p className="text-gray-900">
                      {email.extracted_data.due_date ? 
                        format(new Date(email.extracted_data.due_date), 'PP') : 'N/A'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="label">Total Amount</label>
                  {editing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedData.total || ''}
                      onChange={(e) => setEditedData({ ...editedData, total: parseFloat(e.target.value) })}
                      className="input"
                    />
                  ) : (
                    <p className="text-gray-900 text-lg font-semibold">
                      ${email.extracted_data.total?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '0.00'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="label">Tax</label>
                  {editing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedData.tax || ''}
                      onChange={(e) => setEditedData({ ...editedData, tax: parseFloat(e.target.value) })}
                      className="input"
                    />
                  ) : (
                    <p className="text-gray-900">
                      ${email.extracted_data.tax?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || '0.00'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="label">Category</label>
                  {editing ? (
                    <input
                      type="text"
                      value={editedData.category || ''}
                      onChange={(e) => setEditedData({ ...editedData, category: e.target.value })}
                      className="input"
                    />
                  ) : (
                    <p className="text-gray-900">{email.extracted_data.category || 'N/A'}</p>
                  )}
                </div>

                <div>
                  <label className="label">Payment Terms</label>
                  {editing ? (
                    <input
                      type="text"
                      value={editedData.payment_terms || ''}
                      onChange={(e) => setEditedData({ ...editedData, payment_terms: e.target.value })}
                      className="input"
                    />
                  ) : (
                    <p className="text-gray-900">{email.extracted_data.payment_terms || 'N/A'}</p>
                  )}
                </div>
              </div>

              {email.extracted_data.line_items && email.extracted_data.line_items.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold text-gray-800 mb-4">Line Items</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                            Description
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                            Qty
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                            Rate
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-100">
                        {email.extracted_data.line_items.map((item, index) => (
                          <tr key={index}>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              {item.description}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              {item.quantity}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              ${item.rate?.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              ${item.amount?.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Quick Actions</h3>
            <div className="space-y-3">
              <button className="w-full text-left px-4 py-3 bg-gray-50 hover:bg-gray-100 rounded-soft transition-colors flex items-center space-x-3">
                <FileText className="w-4 h-4 text-gray-600" />
                <span className="text-sm text-gray-700">View Original Email</span>
              </button>
              <button className="w-full text-left px-4 py-3 bg-gray-50 hover:bg-gray-100 rounded-soft transition-colors flex items-center space-x-3">
                <FileText className="w-4 h-4 text-gray-600" />
                <span className="text-sm text-gray-700">Download Attachment</span>
              </button>
              <button className="w-full text-left px-4 py-3 bg-gray-50 hover:bg-gray-100 rounded-soft transition-colors flex items-center space-x-3">
                <FileText className="w-4 h-4 text-gray-600" />
                <span className="text-sm text-gray-700">Export to CSV</span>
              </button>
            </div>
          </div>

          <div className="card">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Processing History</h3>
            <div className="space-y-3">
              <div className="flex items-start space-x-3">
                <div className="w-2 h-2 bg-success-500 rounded-full mt-1.5"></div>
                <div className="flex-1">
                  <p className="text-sm text-gray-700">Email received</p>
                  <p className="text-xs text-gray-500">
                    {format(new Date(email.created_at), 'PP p')}
                  </p>
                </div>
              </div>
              {email.processing_status === 'completed' && (
                <div className="flex items-start space-x-3">
                  <div className="w-2 h-2 bg-success-500 rounded-full mt-1.5"></div>
                  <div className="flex-1">
                    <p className="text-sm text-gray-700">Processing completed</p>
                    <p className="text-xs text-gray-500">
                      {format(new Date(email.created_at), 'PP p')}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {email.extracted_data && (
            <div className="card bg-secondary-50 border-secondary-200">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Summary</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <DollarSign className="w-4 h-4 text-secondary-600" />
                    <span className="text-sm text-gray-700">Total</span>
                  </div>
                  <span className="text-lg font-semibold text-gray-900">
                    ${typeof email.extracted_data.total === 'number' ? email.extracted_data.total.toFixed(2) : email.extracted_data.total || '0.00'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Calendar className="w-4 h-4 text-secondary-600" />
                    <span className="text-sm text-gray-700">Due</span>
                  </div>
                  <span className="text-sm font-medium text-gray-900">
                    {email.extracted_data.due_date ? 
                      format(new Date(email.extracted_data.due_date), 'PP') : 'N/A'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Tag className="w-4 h-4 text-secondary-600" />
                    <span className="text-sm text-gray-700">Category</span>
                  </div>
                  <span className="text-sm font-medium text-gray-900">
                    {email.extracted_data.category || 'Uncategorized'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default EmailDetails