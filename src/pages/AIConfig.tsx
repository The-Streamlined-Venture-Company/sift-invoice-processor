import { useState, useEffect } from 'react'
import { supabase } from '../utils/supabaseClient'
import { Save, Plus, X, Info, Brain, Sliders } from 'lucide-react'
import axios from 'axios'

interface Message {
  type: 'success' | 'error';
  text: string;
}

interface AIConfigData {
  extraction_rules: Record<string, string>;
  custom_categories: string[];
  confidence_threshold: number;
  model: string;
  temperature: number;
}

function AIConfig() {
  const [config, setConfig] = useState<AIConfigData>({
    extraction_rules: {},
    custom_categories: [],
    confidence_threshold: 85,
    model: 'claude-3-sonnet',
    temperature: 0.3
  })
  const [newCategory, setNewCategory] = useState<string>('')
  const [newRule, setNewRule] = useState({ field: '', rule: '' })
  const [saving, setSaving] = useState<boolean>(false)
  const [message, setMessage] = useState<Message | null>(null)

  useEffect(() => {
    fetchAIConfig()
  }, [])

  const fetchAIConfig = async (): Promise<void> => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) {
        console.error('No user found')
        return
      }
      
      const { data } = await supabase
        .from('ai_configs')
        .select('*')
        .eq('client_id', user.id)
        .single()

      if (data) {
        setConfig(data)
      }
    } catch (error) {
      console.error('Error fetching AI config:', error)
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
        `/api/clients/${user.id}/ai-config`,
        config,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      setMessage({ type: 'success', text: 'AI configuration saved successfully!' })
      
      setTimeout(() => setMessage(null), 3000)
    } catch (error) {
      console.error('Error saving AI config:', error)
      setMessage({ type: 'error', text: 'Failed to save configuration' })
    } finally {
      setSaving(false)
    }
  }

  const addCategory = (): void => {
    if (newCategory && !config.custom_categories.includes(newCategory)) {
      setConfig({
        ...config,
        custom_categories: [...config.custom_categories, newCategory]
      })
      setNewCategory('')
    }
  }

  const removeCategory = (category: string): void => {
    setConfig({
      ...config,
      custom_categories: config.custom_categories.filter(c => c !== category)
    })
  }

  const addExtractionRule = (): void => {
    if (newRule.field && newRule.rule) {
      setConfig({
        ...config,
        extraction_rules: {
          ...config.extraction_rules,
          [newRule.field]: newRule.rule
        }
      })
      setNewRule({ field: '', rule: '' })
    }
  }

  const removeExtractionRule = (field: string): void => {
    const rules = { ...config.extraction_rules }
    delete rules[field]
    setConfig({
      ...config,
      extraction_rules: rules
    })
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-gray-900">AI Configuration</h1>
          <p className="text-gray-600 mt-1">Customize how AI processes your documents</p>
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
          <Brain className="w-5 h-5 text-secondary-500" />
          <h2 className="text-xl font-semibold text-gray-800">Model Settings</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="label">AI Model</label>
            <select
              value={config.model}
              onChange={(e) => setConfig({ ...config, model: e.target.value })}
              className="input"
            >
              <option value="claude-3-sonnet">Sift AI Standard (Balanced)</option>
              <option value="claude-3-opus">Sift AI Premium (Most Capable)</option>
              <option value="claude-3-haiku">Sift AI Express (Fastest)</option>
            </select>
            <p className="text-xs text-gray-500 mt-1">
              Choose based on accuracy vs speed requirements
            </p>
          </div>

          <div>
            <label className="label">Temperature</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={config.temperature}
              onChange={(e) => setConfig({ ...config, temperature: parseFloat(e.target.value) })}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>Precise (0)</span>
              <span className="font-medium">{config.temperature}</span>
              <span>Creative (1)</span>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="flex items-center space-x-2 mb-6">
          <Sliders className="w-5 h-5 text-secondary-500" />
          <h2 className="text-xl font-semibold text-gray-800">Confidence Threshold</h2>
        </div>

        <div>
          <label className="label">Minimum Confidence Score</label>
          <div className="flex items-center space-x-4">
            <input
              type="range"
              min="50"
              max="100"
              value={config.confidence_threshold}
              onChange={(e) => setConfig({ ...config, confidence_threshold: parseInt(e.target.value) })}
              className="flex-1"
            />
            <div className="px-3 py-1 bg-gray-100 rounded-soft min-w-[60px] text-center">
              <span className="font-medium">{config.confidence_threshold}%</span>
            </div>
          </div>
          <p className="text-sm text-gray-600 mt-2">
            Documents below this threshold will be flagged for manual review
          </p>
        </div>
      </div>

      <div className="card">
        <h2 className="text-xl font-semibold text-gray-800 mb-6">Custom Categories</h2>
        
        <div className="flex items-center space-x-2 mb-4">
          <input
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && addCategory()}
            placeholder="Add custom category (e.g., Marketing, Legal)"
            className="input flex-1"
          />
          <button
            onClick={addCategory}
            className="btn-secondary flex items-center space-x-1"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {config.custom_categories.map((category) => (
            <div
              key={category}
              className="inline-flex items-center px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
            >
              <span>{category}</span>
              <button
                onClick={() => removeCategory(category)}
                className="ml-2 text-gray-500 hover:text-gray-700"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          {config.custom_categories.length === 0 && (
            <p className="text-gray-500 text-sm">No custom categories added yet</p>
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="text-xl font-semibold text-gray-800 mb-6">Extraction Rules</h2>
        
        <div className="bg-blue-50 border border-blue-200 rounded-soft p-4 mb-6">
          <div className="flex items-start space-x-2">
            <Info className="w-5 h-5 text-blue-600 mt-0.5" />
            <div className="text-sm text-blue-800">
              <p className="font-medium mb-1">Custom extraction rules help the AI understand your specific needs</p>
              <p>Example: For "payment_terms", specify "Always extract payment terms from footer section"</p>
            </div>
          </div>
        </div>

        <div className="space-y-4 mb-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              value={newRule.field}
              onChange={(e) => setNewRule({ ...newRule, field: e.target.value })}
              placeholder="Field name (e.g., payment_terms)"
              className="input"
            />
            <div className="flex space-x-2">
              <input
                type="text"
                value={newRule.rule}
                onChange={(e) => setNewRule({ ...newRule, rule: e.target.value })}
                placeholder="Extraction rule"
                className="input flex-1"
              />
              <button
                onClick={addExtractionRule}
                className="btn-secondary"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          {Object.entries(config.extraction_rules).map(([field, rule]) => (
            <div
              key={field}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-soft"
            >
              <div>
                <span className="font-medium text-gray-700">{field}:</span>
                <span className="ml-2 text-gray-600">{rule}</span>
              </div>
              <button
                onClick={() => removeExtractionRule(field)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
          {Object.keys(config.extraction_rules).length === 0 && (
            <p className="text-gray-500 text-sm">No custom extraction rules defined</p>
          )}
        </div>
      </div>
    </div>
  )
}

export default AIConfig