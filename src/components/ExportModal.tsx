/**
 * Export Modal Component
 * Allows users to select export format and options
 */

import React, { useState, useEffect } from 'react';
import { X, FileSpreadsheet, FileText, FileJson, Cloud, AlertCircle } from 'lucide-react';
import { api } from '../utils/api';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDocumentIds?: string[];
  filters?: any;
}

interface ExportFormat {
  format: string;
  label: string;
  available: boolean;
  icon: React.ReactNode;
  description: string;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  selectedDocumentIds = [],
  filters = {}
}) => {
  const [formats, setFormats] = useState<ExportFormat[]>([]);
  const [selectedFormat, setSelectedFormat] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string>('');
  const [filename, setFilename] = useState('');

  // Format icons and descriptions
  const formatDetails: Record<string, { icon: React.ReactNode; description: string }> = {
    excel: {
      icon: <FileSpreadsheet className="w-5 h-5" />,
      description: 'Best for manual review and editing in Excel'
    },
    csv: {
      icon: <FileText className="w-5 h-5" />,
      description: 'Universal format for spreadsheets and data analysis'
    },
    json: {
      icon: <FileJson className="w-5 h-5" />,
      description: 'Machine-readable format for API integrations'
    },
    google_sheets: {
      icon: <Cloud className="w-5 h-5" />,
      description: 'Export directly to Google Sheets'
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchFormats();
    }
  }, [isOpen]);

  const fetchFormats = async () => {
    try {
      const response = await api.get('/export/formats');
      const formatsWithDetails = response.formats.map((f: any) => ({
        ...f,
        icon: formatDetails[f.format]?.icon || <FileText className="w-5 h-5" />,
        description: formatDetails[f.format]?.description || ''
      }));
      setFormats(formatsWithDetails);
      
      // Select first available format by default
      const firstAvailable = formatsWithDetails.find((f: ExportFormat) => f.available);
      if (firstAvailable) {
        setSelectedFormat(firstAvailable.format);
      }
    } catch (err) {
      console.error('Failed to fetch export formats:', err);
      setError('Failed to load export formats');
    }
  };

  const handleExport = async () => {
    if (!selectedFormat) {
      setError('Please select an export format');
      return;
    }

    setIsExporting(true);
    setError('');

    try {
      const endpoint = `/export/${selectedFormat.replace('_', '-')}`;
      const payload = {
        document_ids: selectedDocumentIds.length > 0 ? selectedDocumentIds : undefined,
        filters: Object.keys(filters).length > 0 ? filters : undefined,
        filename: filename || undefined
      };

      // For file downloads, we need to handle the response differently
      const response = await fetch(`${api.defaults.baseURL}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token') || ''}`
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      // Check if response is a file download
      const contentType = response.headers.get('content-type');
      if (contentType && (
        contentType.includes('application/vnd.openxmlformats') ||
        contentType.includes('text/csv') ||
        contentType.includes('application/json')
      )) {
        // Handle file download
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        
        // Get filename from Content-Disposition header or use default
        const disposition = response.headers.get('content-disposition');
        let downloadFilename = `export.${selectedFormat}`;
        if (disposition) {
          const filenameMatch = disposition.match(/filename="(.+)"/);
          if (filenameMatch) {
            downloadFilename = filenameMatch[1];
          }
        }
        
        a.download = downloadFilename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        // Close modal after successful export
        onClose();
      } else {
        // Handle API response (e.g., Google Sheets)
        const result = await response.json();
        if (result.success) {
          alert(`Export successful! ${result.recordsExported} documents exported.`);
          onClose();
        } else {
          throw new Error(result.error || 'Export failed');
        }
      }
    } catch (err: any) {
      console.error('Export failed:', err);
      setError(err.message || 'Export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Export Documents</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Export info */}
          <div className="mb-6 p-3 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-800">
              {selectedDocumentIds.length > 0
                ? `Exporting ${selectedDocumentIds.length} selected document${selectedDocumentIds.length === 1 ? '' : 's'}`
                : 'Exporting all documents'}
            </p>
          </div>

          {/* Format selection */}
          <div className="space-y-3 mb-6">
            <label className="block text-sm font-medium text-gray-700">
              Select Export Format
            </label>
            {formats.map((format) => (
              <div
                key={format.format}
                className={`
                  border rounded-lg p-3 cursor-pointer transition-all
                  ${format.available ? 'hover:border-blue-400' : 'opacity-50 cursor-not-allowed'}
                  ${selectedFormat === format.format ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}
                `}
                onClick={() => format.available && setSelectedFormat(format.format)}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 text-gray-600">
                    {format.icon}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-900">
                        {format.label}
                      </span>
                      {!format.available && (
                        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                          Coming Soon
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mt-0.5">
                      {format.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Custom filename */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Custom Filename (Optional)
            </label>
            <input
              type="text"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              placeholder={`export_${new Date().toISOString().split('T')[0]}`}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">
              Leave empty for auto-generated filename
            </p>
          </div>

          {/* Error message */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t bg-gray-50">
          <button
            onClick={onClose}
            disabled={isExporting}
            className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleExport}
            disabled={isExporting || !selectedFormat}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isExporting ? 'Exporting...' : 'Export'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExportModal;