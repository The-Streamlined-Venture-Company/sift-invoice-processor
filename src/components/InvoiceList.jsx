import React, { useState, useEffect } from 'react';
import { FileText, Calendar, DollarSign, Building } from 'lucide-react';
import { formatCurrency } from '../utils/currency';
import ConfigurableTable from './ConfigurableTable';

export default function InvoiceList() {
  const [invoices, setInvoices] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchInvoices();
    fetchStats();
  }, []);

  const fetchInvoices = async () => {
    try {
      const response = await fetch('/api/invoices');
      const data = await response.json();
      if (data.success) {
        setInvoices(data.invoices);
      }
    } catch (error) {
      console.error('Error fetching invoices:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await fetch('/api/invoices/stats');
      const data = await response.json();
      if (data.success) {
        setStats(data.stats);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const filteredInvoices = filter === 'all' 
    ? invoices 
    : invoices.filter(inv => inv.currency === filter);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-blue-50 to-white rounded-lg shadow p-6 border border-blue-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-700">Total Invoices</p>
                <p className="text-2xl font-bold text-gray-900">{stats.total_invoices}</p>
              </div>
              <FileText className="w-8 h-8 text-blue-500" />
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-50 to-white rounded-lg shadow p-6 border border-emerald-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-emerald-700">Last 30 Days</p>
                <p className="text-2xl font-bold text-gray-900">{stats.recent_30_days}</p>
              </div>
              <Calendar className="w-8 h-8 text-emerald-500" />
            </div>
          </div>

          <div className="bg-gradient-to-br from-amber-50 to-white rounded-lg shadow p-6 border border-amber-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-amber-700">Total Amount</p>
                <div className="space-y-1">
                  {Object.entries(stats.by_currency).map(([currency, data]) => (
                    <p key={currency} className="text-lg font-bold text-gray-900">
                      {formatCurrency(data.total, currency)}
                    </p>
                  ))}
                </div>
              </div>
              <DollarSign className="w-8 h-8 text-amber-500" />
            </div>
          </div>

          <div className="bg-gradient-to-br from-slate-50 to-white rounded-lg shadow p-6 border border-slate-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-700">Vendors</p>
                <p className="text-2xl font-bold text-gray-900">
                  {Object.keys(stats.by_vendor).length}
                </p>
              </div>
              <Building className="w-8 h-8 text-slate-500" />
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex flex-wrap gap-4 items-center justify-between">
          <div className="flex gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-md text-sm font-medium ${
                filter === 'all' 
                  ? 'bg-teal-600 text-white' 
                  : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
              }`}
            >
              All Currencies
            </button>
            {stats && Object.keys(stats.by_currency).map(currency => (
              <button
                key={currency}
                onClick={() => setFilter(currency)}
                className={`px-3 py-1 rounded-md text-sm font-medium ${
                  filter === currency 
                    ? 'bg-teal-600 text-white' 
                    : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                }`}
              >
                {currency} ({stats.by_currency[currency].count})
              </button>
            ))}
          </div>

          <div className="text-sm text-gray-500">
            Click column headers to sort
          </div>
        </div>
      </div>

      {/* Invoice List with Configurable Columns */}
      <ConfigurableTable invoices={filteredInvoices} />
    </div>
  );
}