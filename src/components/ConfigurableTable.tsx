import { useState, useEffect } from 'react';
import { 
  Info, 
  Settings, 
  GripVertical,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  X,
  Check
} from 'lucide-react';
import { formatCurrency } from '../utils/currency';
import { Invoice, CustomField } from '../types';

interface Column {
  id: string;
  label: string;
  visible: boolean;
  width?: string;
  sortable?: boolean;
  isCustom?: boolean;
  fieldType?: string;
}

interface TablePreferences {
  columns: { id: string; visible: boolean }[];
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

interface ConfigurableTableProps {
  invoices?: Invoice[];
}

export default function ConfigurableTable({ invoices = [] }: ConfigurableTableProps): JSX.Element {
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [columnsLoaded, setColumnsLoaded] = useState<boolean>(false);
  
  // Default column configuration
  const defaultColumns: Column[] = [
    { id: 'confidence', label: 'Confidence', visible: true, width: 'w-24' },
    { id: 'invoice_number', label: 'Number/Ref', visible: true, width: 'w-32' },
    { id: 'vendor', label: 'Payee', visible: true, sortable: true, width: 'w-48' },
    { id: 'invoice_date', label: 'Invoice Date', visible: true, sortable: true, width: 'w-32' },
    { id: 'due_date', label: 'Due Date', visible: true, sortable: true, width: 'w-32' },
    { id: 'processed_date', label: 'Processed Date', visible: true, sortable: true, width: 'w-36' },
    { id: 'total', label: 'Gross', visible: true, sortable: true, width: 'w-32' },
    { id: 'description', label: 'Description', visible: false, width: 'w-40' },
    { id: 'subtotal', label: 'Net', visible: false, width: 'w-32' },
    { id: 'tax', label: 'VAT', visible: false, width: 'w-32' },
    { id: 'account_number', label: 'Account No.', visible: true, width: 'w-32' },
    { id: 'bank', label: 'Bank', visible: true, width: 'w-32' },
    { id: 'customer_name', label: 'Customer', visible: true, width: 'w-40' },
    { id: 'customer_address', label: 'Customer Address', visible: false, width: 'w-48' },
    { id: 'payment_terms', label: 'Terms', visible: false, width: 'w-32' },
  ];

  // Load saved preferences from localStorage
  const loadPreferences = (baseColumns: Column[]): Column[] => {
    const saved = localStorage.getItem('tablePreferences');
    if (saved) {
      try {
        const prefs: TablePreferences = JSON.parse(saved);
        // Merge with base columns to handle new columns
        return baseColumns.map(col => ({
          ...col,
          ...prefs.columns?.find(c => c.id === col.id)
        }));
      } catch (e) {
        console.error('Failed to load preferences:', e);
      }
    }
    return baseColumns;
  };

  const [columns, setColumns] = useState<Column[]>([]);
  const [pendingColumns, setPendingColumns] = useState<Column[] | null>(null); // Track unsaved changes
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [draggedColumn, setDraggedColumn] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<string>('processed_date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  
  // Fetch custom fields and build column configuration
  useEffect(() => {
    const fetchCustomFields = async (): Promise<void> => {
      try {
        const response = await fetch('/api/settings/custom-fields');
        const data = await response.json();
        
        if (data.success && data.customFields) {
          const customFieldColumns: Column[] = data.customFields
            .filter((field: CustomField) => field.enabled)
            .map((field: CustomField) => ({
              id: `custom_${field.id}`,
              label: field.name,
              visible: false,
              width: 'w-32',
              isCustom: true,
              fieldType: field.type
            }));
          
          setCustomFields(data.customFields);
          
          // Combine default columns with custom field columns
          const allColumns = [...defaultColumns, ...customFieldColumns];
          setColumns(loadPreferences(allColumns));
          setColumnsLoaded(true);
        } else {
          // No custom fields, just use default columns
          setColumns(loadPreferences(defaultColumns));
          setColumnsLoaded(true);
        }
      } catch (error) {
        console.error('Error fetching custom fields:', error);
        // Fall back to default columns
        setColumns(loadPreferences(defaultColumns));
        setColumnsLoaded(true);
      }
    };
    
    fetchCustomFields();
  }, []);

  // Save preferences to localStorage (only when explicitly saved)
  const savePreferences = (): void => {
    if (!columnsLoaded) return; // Don't save if columns aren't loaded yet
    
    const columnsToSave = pendingColumns || columns;
    const preferences: TablePreferences = {
      columns: columnsToSave.map(({ id, visible }) => ({ id, visible })),
      sortBy,
      sortOrder
    };
    localStorage.setItem('tablePreferences', JSON.stringify(preferences));
    
    // Apply pending changes
    if (pendingColumns) {
      setColumns(pendingColumns);
      setPendingColumns(null);
    }
    setHasUnsavedChanges(false);
  };
  
  // Cancel unsaved changes
  const cancelChanges = (): void => {
    setPendingColumns(null);
    setHasUnsavedChanges(false);
    setShowSettings(false);
  };

  // Sorting logic
  const handleSort = (field: string): void => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  const sortedInvoices = [...invoices].sort((a, b) => {
    let comparison = 0;
    
    switch (sortBy) {
      case 'invoice_date':
        const dateA = new Date(a.invoice_date || a.created_at);
        const dateB = new Date(b.invoice_date || b.created_at);
        comparison = dateB.getTime() - dateA.getTime();
        break;
      
      case 'due_date':
        const dueA = a.due_date ? new Date(a.due_date) : new Date('9999-12-31');
        const dueB = b.due_date ? new Date(b.due_date) : new Date('9999-12-31');
        comparison = dueB.getTime() - dueA.getTime();
        break;
      
      case 'processed_date':
        const processedA = new Date(a.created_at); // processed_at doesn't exist in Invoice type
        const processedB = new Date(b.created_at);
        comparison = processedB.getTime() - processedA.getTime();
        break;
      
      case 'total':
        comparison = (b.total || 0) - (a.total || 0);
        break;
      
      case 'vendor':
        comparison = (a.vendor || '').localeCompare(b.vendor || '');
        break;
      
      default:
        comparison = 0;
    }
    
    return sortOrder === 'asc' ? -comparison : comparison;
  });

  // Drag and Drop handlers
  const handleDragStart = (e: React.DragEvent, index: number): void => {
    setDraggedColumn(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent): void => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number): void => {
    e.preventDefault();
    if (draggedColumn === null) return;
    
    const columnsToUpdate = pendingColumns || columns;
    const draggedCol = columnsToUpdate[draggedColumn];
    const newColumns = [...columnsToUpdate];
    
    // Remove dragged column
    newColumns.splice(draggedColumn, 1);
    // Insert at new position
    newColumns.splice(dropIndex, 0, draggedCol);
    
    setPendingColumns(newColumns);
    setHasUnsavedChanges(true);
    setDraggedColumn(null);
  };

  const toggleColumnVisibility = (columnId: string): void => {
    const columnsToUpdate = pendingColumns || columns;
    const newColumns = columnsToUpdate.map(col => 
      col.id === columnId ? { ...col, visible: !col.visible } : col
    );
    setPendingColumns(newColumns);
    setHasUnsavedChanges(true);
  };

  const resetToDefaults = (): void => {
    // Reset but keep custom fields
    const customFieldColumns = columns.filter(col => col.isCustom);
    const resetColumns = [...defaultColumns, ...customFieldColumns];
    setPendingColumns(resetColumns);
    setHasUnsavedChanges(true);
    setSortBy('processed_date');
    setSortOrder('desc');
  };

  const getConfidenceColor = (score?: number): string => {
    if (!score) return 'text-gray-400';
    if (score >= 90) return 'text-green-600';
    if (score >= 70) return 'text-yellow-600';
    return 'text-red-600';
  };

  // Use pending columns for preview if they exist
  const displayColumns = pendingColumns || columns;
  const visibleColumns = displayColumns.filter(col => col.visible);
  
  // Don't render until columns are loaded
  if (!columnsLoaded) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-600"></div>
      </div>
    );
  }

  const renderCell = (invoice: Invoice, columnId: string): React.ReactNode => {
    switch (columnId) {
      case 'confidence':
        return (
          <div className="flex items-center gap-1">
            <span className={`text-sm font-medium ${getConfidenceColor(invoice.confidence_score)}`}>
              {invoice.confidence_score || 0}%
            </span>
            {invoice.confidence_score && invoice.confidence_score < 100 && (
              <div className="group relative inline-flex">
                <Info className="w-4 h-4 text-gray-400 cursor-help hover:text-gray-600" />
                <div className="absolute bottom-full left-0 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg invisible group-hover:visible transition-all duration-200 shadow-lg z-50 whitespace-normal" style={{ minWidth: '200px', maxWidth: '400px' }}>
                  <div className="font-semibold mb-1">
                    {`Why ${invoice.confidence_score}%?`}
                  </div>
                  <div className="break-words">
                    Confidence explanation...
                  </div>
                  <div className="absolute top-full left-4 -mt-1">
                    <div className="w-0 h-0 border-4 border-transparent border-t-gray-900"></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      
      case 'invoice_number':
        return <div className="text-sm font-medium text-gray-900">{invoice.invoice_number || 'No number'}</div>;
      
      case 'vendor':
        return <div className="text-sm text-gray-900">{invoice.vendor}</div>;
      
      case 'invoice_date':
        return (
          <div className="text-sm text-gray-900">
            {invoice.invoice_date ? new Date(invoice.invoice_date).toLocaleDateString('en-GB') : '-'}
          </div>
        );
      
      case 'due_date':
        return (
          <div className="text-sm text-gray-900">
            {invoice.due_date ? new Date(invoice.due_date).toLocaleDateString('en-GB') : '-'}
          </div>
        );
      
      case 'processed_date':
        return (
          <div className="text-sm text-gray-900">
            {invoice.created_at ? 
              new Date(invoice.created_at).toLocaleString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              }) : '-'}
          </div>
        );
      
      case 'description':
        return <div className="text-sm text-gray-900">{invoice.description || '-'}</div>;
      
      case 'subtotal':
        return (
          <div className="text-sm text-gray-900">
            {formatCurrency((invoice.total || 0), invoice.currency)}
          </div>
        );
      
      case 'tax':
        return (
          <div className="text-sm text-gray-900">
            {formatCurrency(0, invoice.currency)}
          </div>
        );
      
      case 'total':
        return (
          <div className="text-sm font-medium text-gray-900">
            {formatCurrency(invoice.total, invoice.currency)}
          </div>
        );
      
      case 'account_number':
        return <div className="text-sm text-gray-900">{(invoice.custom_fields as any)?.account_number || '-'}</div>;
      
      case 'bank':
        return <div className="text-sm text-gray-900">{(invoice.custom_fields as any)?.bank || '-'}</div>;
      
      case 'customer_name':
        return <div className="text-sm text-gray-900">{(invoice.custom_fields as any)?.customer_name || '-'}</div>;
      
      case 'customer_address':
        return <div className="text-sm text-gray-900">{(invoice.custom_fields as any)?.customer_address || '-'}</div>;
      
      case 'payment_terms':
        return <div className="text-sm text-gray-900">{(invoice.custom_fields as any)?.payment_terms || '-'}</div>;
      
      default:
        // Handle custom fields
        if (columnId.startsWith('custom_')) {
          const fieldId = columnId.replace('custom_', '');
          const customField = customFields.find(f => f.id === fieldId);
          
          if (customField) {
            // Try to get value from various locations in the data structure
            const fieldKey = customField.name.toLowerCase().replace(/\s+/g, '_');
            const value = (invoice.custom_fields as any)?.[fieldKey];
            
            if (value !== undefined && value !== null && value !== '') {
              // Format based on field type
              switch (customField.type) {
                case 'number':
                  return (
                    <div className="text-sm text-gray-900">
                      {formatCurrency(value, invoice.currency)}
                    </div>
                  );
                case 'date':
                  return (
                    <div className="text-sm text-gray-900">
                      {new Date(value).toLocaleDateString('en-GB')}
                    </div>
                  );
                case 'boolean':
                  return (
                    <div className="text-sm text-gray-900">
                      {value ? <Check className="w-4 h-4 text-green-600" /> : <X className="w-4 h-4 text-gray-400" />}
                    </div>
                  );
                default:
                  return <div className="text-sm text-gray-900">{value}</div>;
              }
            }
            return <div className="text-sm text-gray-400">-</div>;
          }
        }
        return null;
    }
  };

  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      {/* Settings Panel */}
      <div className="border-b border-gray-200 px-4 py-2 flex justify-between items-center">
        <div className="text-sm text-gray-600">
          {sortedInvoices.length} invoice{sortedInvoices.length !== 1 ? 's' : ''} • {visibleColumns.length} columns visible
        </div>
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="flex items-center gap-2 px-3 py-1 text-sm text-gray-700 hover:bg-gray-100 rounded-md transition-colors"
        >
          <Settings className="w-4 h-4" />
          Customize Table
        </button>
      </div>

      {showSettings && (
        <div className="border-b border-gray-200 bg-gray-50 p-4">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-3">Column Visibility</h3>
              <div className="grid grid-cols-3 gap-3">
                {displayColumns.map(col => (
                  <label key={col.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={col.visible}
                      onChange={() => toggleColumnVisibility(col.id)}
                      className="rounded border-gray-300 text-gray-600 focus:ring-gray-500"
                    />
                    <span className="text-sm text-gray-700">{col.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={resetToDefaults}
                className="px-3 py-1 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded-md transition-colors"
              >
                Reset to Defaults
              </button>
              {hasUnsavedChanges && (
                <>
                  <button
                    onClick={cancelChanges}
                    className="px-3 py-1 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded-md transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={savePreferences}
                    className="px-4 py-1 text-sm bg-teal-600 text-white hover:bg-teal-700 rounded-md transition-colors"
                  >
                    Save Changes
                  </button>
                </>
              )}
              {!hasUnsavedChanges && (
                <button
                  onClick={() => setShowSettings(false)}
                  className="p-1 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
          <div className="mt-3 text-xs text-gray-500">
            💡 Tip: Drag column headers to reorder them
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {visibleColumns.map((col, index) => (
                <th
                  key={col.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, index)}
                  className={`px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider ${
                    col.sortable ? 'cursor-pointer hover:bg-gray-100' : ''
                  } ${draggedColumn === index ? 'opacity-50' : ''}`}
                  onClick={col.sortable ? () => handleSort(col.id) : undefined}
                >
                  <div className="flex items-center gap-1">
                    <GripVertical className="w-3 h-3 text-gray-400 cursor-move" />
                    {col.label}
                    {col.sortable && sortBy === col.id && (
                      sortOrder === 'desc' ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />
                    )}
                    {col.sortable && sortBy !== col.id && (
                      <ChevronsUpDown className="w-4 h-4 opacity-50" />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {sortedInvoices.map((invoice) => (
              <tr key={invoice.id} className="hover:bg-gray-50">
                {visibleColumns.map(col => (
                  <td key={col.id} className="px-6 py-4 whitespace-nowrap">
                    {renderCell(invoice, col.id)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sortedInvoices.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          No invoices found
        </div>
      )}
    </div>
  );
}