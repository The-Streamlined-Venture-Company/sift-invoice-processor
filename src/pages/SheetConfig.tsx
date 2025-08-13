import { useState, useEffect } from 'react'
import { supabase } from '../utils/supabaseClient'
import { Save, Plus, X, Move, FileSpreadsheet, Calendar, DollarSign, Link2 } from 'lucide-react'
import axios from 'axios'

interface Message {
  type: 'success' | 'error';
  text: string;
}

interface SheetConfigData {
  columns: string[];
  sheetName: string;
  dateFormat: string;
  currency: string;
  autoCreateSheets: boolean;
  groupByMonth: boolean;
  includeLineItems: boolean;
}

function SheetConfig() {
  const [config, setConfig] = useState<SheetConfigData>({
    columns: [
      'Date',
      'Invoice Number',
      'Vendor',
      'Category',
      'Subtotal',
      'Tax',
      'Total',
      'Due Date',
      'Payment Terms',
      'Status'
    ],
    sheetName: 'Invoices',
    dateFormat: 'MM/DD/YYYY',
    currency: 'USD',
    autoCreateSheets: true,
    groupByMonth: false,
    includeLineItems: false
  })
  const [googleSheetId, setGoogleSheetId] = useState<string>('')
  const [newColumn, setNewColumn] = useState<string>('')
  const [saving, setSaving] = useState<boolean>(false)
  const [message, setMessage] = useState<Message | null>(null)
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)

  useEffect(() => {
    fetchSheetConfig()
  }, [])

  const fetchSheetConfig = async (): Promise<void> => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) {
        console.error('No user found')
        return
      }
      
      const { data } = await supabase
        .from('clients')
        .select('sheet_settings, google_sheet_id')
        .eq('id', user.id)
        .single()

      if (data) {
        if (data.sheet_settings) {
          setConfig(data.sheet_settings)
        }
        if (data.google_sheet_id) {
          setGoogleSheetId(data.google_sheet_id)
        }
      }
    } catch (error) {
      console.error('Error fetching sheet config:', error)
    }
  }

  const handleSave = async (): Promise<void> => {
    setSaving(true)
    setMessage(null)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) {
        setMessage({ type: 'error', text: 'User not authenticated' })
        return
      }
      
      const token = (await supabase.auth.getSession()).data.session?.access_token

      await axios.put(
        `/api/clients/${user.id}/sheet-config`,
        { sheet_settings: config },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      if (googleSheetId) {
        await supabase
          .from('clients')
          .update({ google_sheet_id: googleSheetId })
          .eq('id', user.id)
      }

      setMessage({ type: 'success', text: 'Sheet configuration saved successfully!' })
      
      setTimeout(() => setMessage(null), 3000)
    } catch (error) {
      console.error('Error saving sheet config:', error)
      setMessage({ type: 'error', text: 'Failed to save configuration' })
    } finally {
      setSaving(false)
    }
  }

  const addColumn = (): void => {
    if (newColumn && !config.columns.includes(newColumn)) {
      setConfig({
        ...config,
        columns: [...config.columns, newColumn]
      })
      setNewColumn('')
    }
  }

  const removeColumn = (index: number): void => {
    setConfig({
      ...config,
      columns: config.columns.filter((_, i) => i !== index)
    })
  }

  const handleDragStart = (index: number): void => {
    setDraggedIndex(index)
  }

  const handleDragOver = (e: React.DragEvent): void => {
    e.preventDefault()
  }

  const handleDrop = (e: React.DragEvent, dropIndex: number): void => {
    e.preventDefault()
    if (draggedIndex === null) return

    const draggedColumn = config.columns[draggedIndex]
    const newColumns = [...config.columns]
    newColumns.splice(draggedIndex, 1)
    newColumns.splice(dropIndex, 0, draggedColumn)

    setConfig({
      ...config,
      columns: newColumns
    })
    setDraggedIndex(null)
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-gray-900">Sheet Designer</h1>
          <p className="text-gray-600 mt-1">Customize your Google Sheets layout and formatting</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-primary flex items-center space-x-2"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Changes'}</span>
        </button>
      </div>

      {message && (
        <div className={`p-4 rounded-soft ${
          message.type === 'success' 
            ? 'bg-success-50 text-success-800 border border-success-200' 
            : 'bg-error-50 text-error-800 border border-error-200'
        }`}>
          {message.text}
        </div>
      )}

      <div className="card">
        <div className="flex items-center space-x-2 mb-6">
          <Link2 className="w-5 h-5 text-secondary-500" />
          <h2 className="text-xl font-semibold text-gray-800">Google Sheet Connection</h2>
        </div>

        <div>
          <label className="label">Google Sheet ID</label>
          <input
            type="text"
            value={googleSheetId}
            onChange={(e) => setGoogleSheetId(e.target.value)}
            placeholder="Enter your Google Sheet ID (from the URL)"
            className="input"
          />
          <p className="text-xs text-gray-500 mt-1">
            Find this in your sheet URL: docs.google.com/spreadsheets/d/<strong>[SHEET_ID]</strong>/edit
          </p>
          {googleSheetId && (
            <a
              href={`https://docs.google.com/spreadsheets/d/${googleSheetId}/edit`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-1 text-secondary-600 hover:text-secondary-700 text-sm mt-2"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Open in Google Sheets</span>
            </a>
          )}
        </div>
      </div>

      <div className="card">
        <div className="flex items-center space-x-2 mb-6">
          <FileSpreadsheet className="w-5 h-5 text-secondary-500" />
          <h2 className="text-xl font-semibold text-gray-800">Column Layout</h2>
        </div>

        <div className="mb-4">
          <div className="flex items-center space-x-2">
            <input
              type="text"
              value={newColumn}
              onChange={(e) => setNewColumn(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addColumn()}
              placeholder="Add custom column (e.g., Department, Project)"
              className="input flex-1"
            />
            <button
              onClick={addColumn}
              className="btn-secondary flex items-center space-x-1"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {config.columns.map((column, index) => (
            <div
              key={index}
              draggable
              onDragStart={() => handleDragStart(index)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, index)}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-soft cursor-move hover:bg-gray-100 transition-colors"
            >
              <div className="flex items-center space-x-3">
                <Move className="w-4 h-4 text-gray-400" />
                <span className="font-medium text-gray-700">Column {index + 1}:</span>
                <span className="text-gray-600">{column}</span>
              </div>
              <button
                onClick={() => removeColumn(index)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <p className="text-sm text-gray-500 mt-4">
          Drag and drop columns to reorder them in your spreadsheet
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center space-x-2 mb-4">
            <Calendar className="w-5 h-5 text-secondary-500" />
            <h3 className="text-lg font-semibold text-gray-800">Date Format</h3>
          </div>
          
          <select
            value={config.dateFormat}
            onChange={(e) => setConfig({ ...config, dateFormat: e.target.value })}
            className="input"
          >
            <option value="MM/DD/YYYY">MM/DD/YYYY (12/31/2024)</option>
            <option value="DD/MM/YYYY">DD/MM/YYYY (31/12/2024)</option>
            <option value="YYYY-MM-DD">YYYY-MM-DD (2024-12-31)</option>
            <option value="MMM DD, YYYY">MMM DD, YYYY (Dec 31, 2024)</option>
          </select>
        </div>

        <div className="card">
          <div className="flex items-center space-x-2 mb-4">
            <DollarSign className="w-5 h-5 text-secondary-500" />
            <h3 className="text-lg font-semibold text-gray-800">Currency</h3>
          </div>
          
          <select
            value={config.currency}
            onChange={(e) => setConfig({ ...config, currency: e.target.value })}
            className="input"
          >
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
            <option value="CAD">CAD (C$)</option>
            <option value="AUD">AUD (A$)</option>
          </select>
        </div>
      </div>

      <div className="card">
        <h2 className="text-xl font-semibold text-gray-800 mb-6">Additional Settings</h2>
        
        <div className="space-y-4">
          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={config.autoCreateSheets}
              onChange={(e) => setConfig({ ...config, autoCreateSheets: e.target.checked })}
              className="w-4 h-4 text-secondary-600 rounded"
            />
            <div>
              <span className="text-gray-700 font-medium">Auto-create monthly sheets</span>
              <p className="text-sm text-gray-500">Automatically create new sheets for each month</p>
            </div>
          </label>

          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={config.groupByMonth}
              onChange={(e) => setConfig({ ...config, groupByMonth: e.target.checked })}
              className="w-4 h-4 text-secondary-600 rounded"
            />
            <div>
              <span className="text-gray-700 font-medium">Group by month</span>
              <p className="text-sm text-gray-500">Add month separators in your spreadsheet</p>
            </div>
          </label>

          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={config.includeLineItems}
              onChange={(e) => setConfig({ ...config, includeLineItems: e.target.checked })}
              className="w-4 h-4 text-secondary-600 rounded"
            />
            <div>
              <span className="text-gray-700 font-medium">Include line items</span>
              <p className="text-sm text-gray-500">Add invoice line items as sub-rows</p>
            </div>
          </label>
        </div>
      </div>

      <div className="card bg-gray-50">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Preview</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-white">
              <tr>
                {config.columns.map((column, index) => (
                  <th
                    key={index}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              <tr>
                {config.columns.map((column, index) => (
                  <td key={index} className="px-4 py-3 text-sm text-gray-600">
                    {getSampleData(column, config)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function getSampleData(column: string, config: any): string {
  const samples: Record<string, string> = {
    'Date': config.dateFormat === 'MM/DD/YYYY' ? '01/15/2024' : 
            config.dateFormat === 'DD/MM/YYYY' ? '15/01/2024' :
            config.dateFormat === 'YYYY-MM-DD' ? '2024-01-15' : 'Jan 15, 2024',
    'Invoice Number': 'INV-001234',
    'Vendor': 'Acme Corporation',
    'Category': 'Software',
    'Subtotal': config.currency === 'USD' ? '$1,125.00' : 
                config.currency === 'EUR' ? '€1,125.00' :
                config.currency === 'GBP' ? '£1,125.00' : '$1,125.00',
    'Tax': config.currency === 'USD' ? '$125.00' : 
           config.currency === 'EUR' ? '€125.00' :
           config.currency === 'GBP' ? '£125.00' : '$125.00',
    'Total': config.currency === 'USD' ? '$1,250.00' : 
             config.currency === 'EUR' ? '€1,250.00' :
             config.currency === 'GBP' ? '£1,250.00' : '$1,250.00',
    'Due Date': config.dateFormat === 'MM/DD/YYYY' ? '02/15/2024' : 
                config.dateFormat === 'DD/MM/YYYY' ? '15/02/2024' :
                config.dateFormat === 'YYYY-MM-DD' ? '2024-02-15' : 'Feb 15, 2024',
    'Payment Terms': 'Net 30',
    'Status': 'Pending'
  }
  
  return samples[column] || 'Sample data'
}

export default SheetConfig