import React, { useState } from 'react';
import { Settings as SettingsIcon, FileText, Bot, Bell, Shield, Database } from 'lucide-react';
import CustomFieldsSettings from '../components/CustomFieldsSettings';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('custom-fields');

  const tabs = [
    { id: 'custom-fields', label: 'Custom Fields', icon: FileText },
    { id: 'ai-config', label: 'AI Configuration', icon: Bot },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'data', label: 'Data & Export', icon: Database }
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3">
            <SettingsIcon className="w-8 h-8 text-gray-700" />
            <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
          </div>
          <p className="mt-2 text-gray-600">
            Configure your invoice processing preferences and custom extraction rules
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px">
              {tabs.map(tab => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`
                      flex items-center gap-2 px-6 py-3 border-b-2 font-medium text-sm transition-colors
                      ${activeTab === tab.id
                        ? 'border-indigo-500 text-indigo-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                      }
                    `}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Tab Content */}
        <div className="transition-all">
          {activeTab === 'custom-fields' && <CustomFieldsSettings />}
          
          {activeTab === 'ai-config' && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">AI Configuration</h2>
              <p className="text-gray-600">
                Configure AI model settings, confidence thresholds, and extraction behavior.
              </p>
              <div className="mt-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    AI Model
                  </label>
                  <select className="w-full px-3 py-2 border border-gray-300 rounded-md">
                    <option>Claude 3.5 Sonnet (Default)</option>
                    <option>GPT-4 Vision</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Minimum Confidence Threshold
                  </label>
                  <input 
                    type="number" 
                    defaultValue="85" 
                    min="50" 
                    max="100"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Invoices below this confidence will be flagged for review
                  </p>
                </div>
              </div>
            </div>
          )}
          
          {activeTab === 'notifications' && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Notification Preferences</h2>
              <p className="text-gray-600">
                Configure when and how you receive notifications about processed invoices.
              </p>
              <div className="mt-6 space-y-3">
                <label className="flex items-center gap-3">
                  <input type="checkbox" defaultChecked className="rounded border-gray-300 text-indigo-600" />
                  <span className="text-sm text-gray-700">Email me when invoices fail processing</span>
                </label>
                <label className="flex items-center gap-3">
                  <input type="checkbox" defaultChecked className="rounded border-gray-300 text-indigo-600" />
                  <span className="text-sm text-gray-700">Daily summary of processed invoices</span>
                </label>
                <label className="flex items-center gap-3">
                  <input type="checkbox" className="rounded border-gray-300 text-indigo-600" />
                  <span className="text-sm text-gray-700">Alert for low confidence extractions (&lt;70%)</span>
                </label>
              </div>
            </div>
          )}
          
          {activeTab === 'security' && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Security Settings</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">Allowed Email Senders</h3>
                  <p className="text-sm text-gray-600 mb-3">
                    Only process invoices from these email addresses
                  </p>
                  <textarea 
                    placeholder="zee@thevinylfactory.com&#10;accounts@example.com"
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    defaultValue="zee@thevinylfactory.com"
                  />
                </div>
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">API Keys</h3>
                  <p className="text-sm text-gray-600">
                    Manage your API keys and webhooks
                  </p>
                </div>
              </div>
            </div>
          )}
          
          {activeTab === 'data' && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Data & Export</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">Export Options</h3>
                  <div className="flex gap-3">
                    <button className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700">
                      Export to CSV
                    </button>
                    <button className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700">
                      Export to Excel
                    </button>
                    <button className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700">
                      Sync to Google Sheets
                    </button>
                  </div>
                </div>
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">Data Retention</h3>
                  <p className="text-sm text-gray-600 mb-3">
                    Automatically delete processed emails older than:
                  </p>
                  <select className="px-3 py-2 border border-gray-300 rounded-md">
                    <option>Never</option>
                    <option>30 days</option>
                    <option>90 days</option>
                    <option>1 year</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}