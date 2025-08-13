import { useState, useEffect } from 'react';
import { Plus, Trash2, Save, AlertCircle, Check, X, Edit2, Info } from 'lucide-react';
import { CustomField } from '../types';

interface NewFieldForm {
  name: string;
  description: string;
  type: 'text' | 'number' | 'date' | 'boolean';
  required: boolean;
  enabled: boolean;
}

interface PredefinedField {
  name: string;
  description: string;
}

interface FieldType {
  value: 'text' | 'number' | 'date' | 'boolean';
  label: string;
}

export default function CustomFieldsSettings(): JSX.Element {
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [showAddField, setShowAddField] = useState<boolean>(false);
  const [newField, setNewField] = useState<NewFieldForm>({
    name: '',
    description: '',
    type: 'text',
    required: false,
    enabled: true
  });
  const [editingField, setEditingField] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string>('');

  useEffect(() => {
    fetchCustomFields();
  }, []);

  const fetchCustomFields = async (): Promise<void> => {
    try {
      console.info('Fetching custom fields...');
      const response = await fetch('/api/settings/custom-fields');
      console.log('Response status:', response.status);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Fetched data:', data);
      
      if (data.success) {
        setCustomFields(data.customFields || []);
      } else {
        console.error('API returned error:', data.error);
      }
    } catch (error) {
      console.error('Error fetching custom fields:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveCustomFields = async (): Promise<void> => {
    setSaving(true);
    try {
      console.log('Saving custom fields:', customFields);
      
      const response = await fetch('/api/settings/custom-fields', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customFields })
      });
      
      console.log('Save response status:', response.status);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Save response data:', data);
      
      if (data.success) {
        setSuccessMessage('Custom fields saved successfully!');
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        console.error('Save failed:', data.error);
      }
    } catch (error) {
      console.error('Error saving custom fields:', error);
    } finally {
      setSaving(false);
    }
  };

  const addField = (): void => {
    if (!newField.name) return;
    
    const field: CustomField = {
      id: `field_${Date.now()}`,
      name: newField.name,
      type: newField.type,
      required: newField.required,
      enabled: newField.enabled,
      default_value: undefined,
      validation_pattern: undefined
    };
    
    setCustomFields([...customFields, field]);
    setNewField({
      name: '',
      description: '',
      type: 'text',
      required: false,
      enabled: true
    });
    setShowAddField(false);
  };

  const updateField = (id: string, updates: Partial<CustomField>): void => {
    setCustomFields(customFields.map(field => 
      field.id === id ? { ...field, ...updates } : field
    ));
  };

  const deleteField = (id: string): void => {
    setCustomFields(customFields.filter(field => field.id !== id));
  };

  const toggleFieldEnabled = (id: string): void => {
    setCustomFields(customFields.map(field => 
      field.id === id ? { ...field, enabled: !field.enabled } : field
    ));
  };

  const fieldTypes: FieldType[] = [
    { value: 'text', label: 'Text' },
    { value: 'number', label: 'Number' },
    { value: 'date', label: 'Date' },
    { value: 'boolean', label: 'Yes/No' }
  ];

  const predefinedFields: PredefinedField[] = [
    { name: 'Purchase Order', description: 'PO number or reference' },
    { name: 'Cost Center', description: 'Department or cost center code' },
    { name: 'GL Code', description: 'General ledger account code' },
    { name: 'Approval Status', description: 'Whether invoice is approved' },
    { name: 'Contract Number', description: 'Related contract reference' },
    { name: 'Job Code', description: 'Project or job code' },
    { name: 'Location', description: 'Delivery or service location' },
    { name: 'Payment Method', description: 'How payment should be made' }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Custom Fields</h2>
            <p className="mt-1 text-sm text-gray-900">
              Define additional fields for the AI to extract from invoices
            </p>
          </div>
          <button
            onClick={() => setShowAddField(!showAddField)}
            className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-md hover:bg-teal-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Field
          </button>
        </div>

        {/* Info Box */}
        <div className="mt-4 p-4 bg-blue-50 rounded-lg flex gap-3">
          <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-800">
            <p className="font-medium mb-1">How it works:</p>
            <ul className="list-disc list-inside space-y-1 text-blue-700">
              <li>Custom fields will be extracted alongside standard invoice fields</li>
              <li>The AI will look for these fields in PDFs and email content</li>
              <li>Fields marked as required will reduce confidence if not found</li>
              <li>You can enable/disable fields without deleting them</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Add New Field Form */}
      {showAddField && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Add New Field</h3>
          
          {/* Quick Templates */}
          <div className="mb-4">
            <label className="text-sm font-medium text-gray-700">Quick Templates</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {predefinedFields.map((template, idx) => (
                <button
                  key={idx}
                  onClick={() => setNewField({ ...newField, name: template.name, description: template.description })}
                  className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                >
                  {template.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Field Name *
              </label>
              <input
                type="text"
                value={newField.name}
                onChange={(e) => setNewField({ ...newField, name: e.target.value })}
                placeholder="e.g., Purchase Order"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-gray-500 focus:border-gray-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Field Type
              </label>
              <select
                value={newField.type}
                onChange={(e) => setNewField({ ...newField, type: e.target.value as 'text' | 'number' | 'date' | 'boolean' })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-gray-500 focus:border-gray-500"
              >
                {fieldTypes.map(type => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description / AI Instructions
              </label>
              <textarea
                value={newField.description}
                onChange={(e) => setNewField({ ...newField, description: e.target.value })}
                placeholder="Tell the AI what to look for (e.g., 'Look for PO#, Purchase Order, or P.O. followed by numbers')"
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-gray-500 focus:border-gray-500"
              />
            </div>

            <div className="col-span-2 flex items-center gap-6">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={newField.required}
                  onChange={(e) => setNewField({ ...newField, required: e.target.checked })}
                  className="rounded border-gray-300 text-gray-900 focus:ring-gray-500"
                />
                <span className="text-sm text-gray-700">Required field</span>
              </label>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={newField.enabled}
                  onChange={(e) => setNewField({ ...newField, enabled: e.target.checked })}
                  className="rounded border-gray-300 text-gray-900 focus:ring-gray-500"
                />
                <span className="text-sm text-gray-700">Enabled</span>
              </label>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              onClick={addField}
              disabled={!newField.name}
              className="px-4 py-2 bg-teal-600 text-white rounded-md hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Add Field
            </button>
            <button
              onClick={() => {
                setShowAddField(false);
                setNewField({
                  name: '',
                  description: '',
                  type: 'text',
                  required: false,
                  enabled: true
                });
              }}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Custom Fields List */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">
            Configured Fields ({customFields.length})
          </h3>
        </div>

        {customFields.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <AlertCircle className="w-12 h-12 mx-auto mb-3 text-gray-400" />
            <p>No custom fields configured yet</p>
            <p className="text-sm mt-1">Click "Add Field" to get started</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {customFields.map((field) => (
              <div key={field.id} className={`p-4 ${!field.enabled ? 'bg-gray-50' : ''}`}>
                {editingField === field.id ? (
                  // Edit mode
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={field.name}
                        onChange={(e) => updateField(field.id, { name: e.target.value })}
                        className="px-3 py-1 border border-gray-300 rounded-md"
                      />
                      <select
                        value={field.type}
                        onChange={(e) => updateField(field.id, { type: e.target.value as 'text' | 'number' | 'date' | 'boolean' })}
                        className="px-3 py-1 border border-gray-300 rounded-md"
                      >
                        {fieldTypes.map(type => (
                          <option key={type.value} value={type.value}>{type.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setEditingField(null)}
                        className="px-3 py-1 bg-teal-600 text-white rounded-md hover:bg-teal-700"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                ) : (
                  // View mode
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <h4 className={`font-medium ${!field.enabled ? 'text-gray-400' : 'text-gray-900'}`}>
                          {field.name}
                        </h4>
                        <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-900 rounded">
                          {field.type}
                        </span>
                        {field.required && (
                          <span className="px-2 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded">
                            Required
                          </span>
                        )}
                        {!field.enabled && (
                          <span className="px-2 py-0.5 text-xs bg-gray-200 text-gray-500 rounded">
                            Disabled
                          </span>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 ml-4">
                      <button
                        onClick={() => toggleFieldEnabled(field.id)}
                        className={`p-1.5 rounded-md transition-colors ${
                          field.enabled 
                            ? 'text-green-600 hover:bg-green-50' 
                            : 'text-gray-400 hover:bg-gray-100'
                        }`}
                        title={field.enabled ? 'Disable' : 'Enable'}
                      >
                        {field.enabled ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => setEditingField(field.id)}
                        className="p-1.5 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
                        title="Edit"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteField(field.id)}
                        className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Save Button */}
        {customFields.length > 0 && (
          <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-900">
                {customFields.filter(f => f.enabled).length} of {customFields.length} fields enabled
              </div>
              <div className="flex items-center gap-3">
                {successMessage && (
                  <span className="text-sm text-green-600 flex items-center gap-1">
                    <Check className="w-4 h-4" />
                    {successMessage}
                  </span>
                )}
                <button
                  onClick={saveCustomFields}
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-md hover:bg-teal-700 disabled:opacity-50 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}