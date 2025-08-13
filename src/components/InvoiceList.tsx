import React, { useState, useEffect } from 'react';
import { FileText, Calendar, DollarSign, Building, Download, Filter, ChevronDown, CalendarDays } from 'lucide-react';
import { formatCurrency } from '../utils/currency';
import { format, startOfMonth, endOfMonth, subMonths, isWithinInterval } from 'date-fns';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import '../styles/datepicker.css';
import ConfigurableTable from './ConfigurableTable';
import { Invoice, TimeFrame } from '../types';

interface InvoiceListStats {
  total_invoices: number;
  by_currency: Record<string, { total: number; count: number }>;
  by_vendor: Record<string, { total: number; count: number }>;
  recent_30_days: number;
}

interface CurrencyFilter {
  [key: string]: { total: number; count: number };
}

export default function InvoiceList(): JSX.Element {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [filteredInvoices, setFilteredInvoices] = useState<Invoice[]>([]);
  const [stats, setStats] = useState<{ by_currency: CurrencyFilter } | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<string>('all');
  const [timeFrame, setTimeFrame] = useState<TimeFrame>('last-3-months');
  const [showTimeDropdown, setShowTimeDropdown] = useState<boolean>(false);
  const [showExportDropdown, setShowExportDropdown] = useState<boolean>(false);
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<Date | null>(null);

  useEffect(() => {
    fetchInvoices();
    fetchStats();
  }, []);

  useEffect(() => {
    filterInvoicesByTimeFrame();
  }, [invoices, timeFrame, startDate, endDate, selectedMonth]);

  useEffect(() => {
    const handleClickOutside = (): void => {
      setShowTimeDropdown(false);
      setShowExportDropdown(false);
    };
    
    if (showTimeDropdown || showExportDropdown) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showTimeDropdown, showExportDropdown]);

  const filterInvoicesByTimeFrame = (): void => {
    let filtered = [...invoices];
    const now = new Date();
    
    // If custom date range is selected
    if (timeFrame === 'custom' && startDate && endDate) {
      filtered = invoices.filter(inv => {
        if (!inv.invoice_date) return false;
        const invoiceDate = new Date(inv.invoice_date);
        return isWithinInterval(invoiceDate, { start: startDate, end: endDate });
      });
    }
    // If specific month is selected
    else if (timeFrame === 'month' && selectedMonth) {
      filtered = invoices.filter(inv => {
        if (!inv.invoice_date) return false;
        const invoiceDate = new Date(inv.invoice_date);
        return invoiceDate >= startOfMonth(selectedMonth) && invoiceDate <= endOfMonth(selectedMonth);
      });
    }
    // Preset time frames
    else {
      switch(timeFrame) {
        case 'this-month':
          filtered = invoices.filter(inv => {
            if (!inv.invoice_date) return false;
            const invoiceDate = new Date(inv.invoice_date);
            return invoiceDate >= startOfMonth(now) && invoiceDate <= endOfMonth(now);
          });
          break;
        case 'last-month':
          const lastMonth = subMonths(now, 1);
          filtered = invoices.filter(inv => {
            if (!inv.invoice_date) return false;
            const invoiceDate = new Date(inv.invoice_date);
            return invoiceDate >= startOfMonth(lastMonth) && invoiceDate <= endOfMonth(lastMonth);
          });
          break;
        case 'last-3-months':
          const threeMonthsAgo = subMonths(now, 3);
          filtered = invoices.filter(inv => {
            if (!inv.invoice_date) return false;
            const invoiceDate = new Date(inv.invoice_date);
            return invoiceDate >= threeMonthsAgo;
          });
          break;
        case 'last-6-months':
          const sixMonthsAgo = subMonths(now, 6);
          filtered = invoices.filter(inv => {
            if (!inv.invoice_date) return false;
            const invoiceDate = new Date(inv.invoice_date);
            return invoiceDate >= sixMonthsAgo;
          });
          break;
        case 'this-year':
          filtered = invoices.filter(inv => {
            if (!inv.invoice_date) return false;
            const invoiceDate = new Date(inv.invoice_date);
            return invoiceDate.getFullYear() === now.getFullYear();
          });
          break;
        default:
          filtered = invoices;
      }
    }
    
    setFilteredInvoices(filtered);
  };

  const handleExport = (format: string): void => {
    console.log(`Exporting ${filteredInvoices.length} invoices as ${format}`);
    setShowExportDropdown(false);
    // TODO: Implement actual export functionality
    alert(`Export to ${format} functionality coming soon!`);
  };

  const getTimeFrameLabel = (): string => {
    if (timeFrame === 'custom' && startDate && endDate) {
      return `${format(startDate, 'MMM d')} - ${format(endDate, 'MMM d, yyyy')}`;
    }
    if (timeFrame === 'month' && selectedMonth) {
      return format(selectedMonth, 'MMMM yyyy');
    }
    const labels: Record<TimeFrame, string> = {
      'all': 'All Time',
      'today': 'Today',
      'yesterday': 'Yesterday',
      'this-week': 'This Week',
      'last-week': 'Last Week',
      'this-month': 'This Month',
      'last-month': 'Last Month',
      'last-3-months': 'Last 3 Months',
      'last-6-months': 'Last 6 Months',
      'this-year': 'This Year',
      'custom': 'Custom Range',
      'month': 'Select Month'
    };
    return labels[timeFrame] || 'All Time';
  };

  const handleMonthSelect = (date: Date | null): void => {
    if (date) {
      setSelectedMonth(date);
      setTimeFrame('month');
      setShowDatePicker(false);
      setShowTimeDropdown(false);
    }
  };

  const handleDateRangeSelect = (): void => {
    if (startDate && endDate) {
      setTimeFrame('custom');
      setShowDatePicker(false);
      setShowTimeDropdown(false);
    }
  };

  const fetchInvoices = async (): Promise<void> => {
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

  const fetchStats = async (): Promise<void> => {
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

  const currencyFilteredInvoices = filter === 'all' 
    ? filteredInvoices 
    : filteredInvoices.filter(inv => inv.currency === filter);

  // Calculate dynamic stats based on filtered invoices
  const dynamicStats: InvoiceListStats = {
    total_invoices: currencyFilteredInvoices.length,
    by_currency: {},
    by_vendor: {},
    recent_30_days: 0
  };

  // Calculate currency totals
  currencyFilteredInvoices.forEach(invoice => {
    const currency = invoice.currency || 'USD';
    const amount = parseFloat(String(invoice.total)) || 0;
    const vendor = invoice.vendor || 'Unknown';

    if (!dynamicStats.by_currency[currency]) {
      dynamicStats.by_currency[currency] = { total: 0, count: 0 };
    }
    dynamicStats.by_currency[currency].total += amount;
    dynamicStats.by_currency[currency].count += 1;

    if (!dynamicStats.by_vendor[vendor]) {
      dynamicStats.by_vendor[vendor] = { total: 0, count: 0 };
    }
    dynamicStats.by_vendor[vendor].total += amount;
    dynamicStats.by_vendor[vendor].count += 1;
  });

  // Calculate recent 30 days from filtered invoices
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  dynamicStats.recent_30_days = currencyFilteredInvoices.filter(inv => {
    if (!inv.invoice_date) return false;
    const invoiceDate = new Date(inv.invoice_date);
    return invoiceDate >= thirtyDaysAgo;
  }).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters and Actions */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex flex-wrap gap-4 items-center justify-between">
          {/* Left side - Time and Currency Filters */}
          <div className="flex flex-wrap gap-2 items-center">
            {/* Time Frame Filter */}
            <div className="flex gap-2 items-center">
              <Filter className="w-4 h-4 text-gray-500" />
              <div className="relative">
                <button
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                    setShowTimeDropdown(!showTimeDropdown);
                    setShowExportDropdown(false);
                  }}
                  className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 text-gray-700 rounded-md hover:bg-gray-100 text-sm font-medium"
                >
                  {getTimeFrameLabel()}
                  <ChevronDown className="w-4 h-4" />
                </button>
                {showTimeDropdown && (
                  <div className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-md shadow-lg z-10 min-w-[150px]" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
                    <button
                      onClick={() => { setTimeFrame('all'); setShowTimeDropdown(false); }}
                      className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                    >
                      All Time
                    </button>
                    <button
                      onClick={() => { setTimeFrame('this-month'); setShowTimeDropdown(false); }}
                      className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                    >
                      This Month
                    </button>
                    <button
                      onClick={() => { setTimeFrame('last-month'); setShowTimeDropdown(false); }}
                      className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                    >
                      Last Month
                    </button>
                    <button
                      onClick={() => { setTimeFrame('last-3-months'); setShowTimeDropdown(false); }}
                      className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                    >
                      Last 3 Months
                    </button>
                    <button
                      onClick={() => { setTimeFrame('last-6-months'); setShowTimeDropdown(false); }}
                      className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                    >
                      Last 6 Months
                    </button>
                    <button
                      onClick={() => { setTimeFrame('this-year'); setShowTimeDropdown(false); }}
                      className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                    >
                      This Year
                    </button>
                    <div className="border-t border-gray-200 my-1"></div>
                    <button
                      onClick={() => { setShowDatePicker(true); setShowTimeDropdown(false); }}
                      className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50 font-medium"
                    >
                      <div className="flex items-center gap-2">
                        <CalendarDays className="w-4 h-4" />
                        Select Dates...
                      </div>
                    </button>
                  </div>
                )}
              </div>
              
              {/* Date Picker Button */}
              <button
                onClick={() => setShowDatePicker(!showDatePicker)}
                className="flex items-center gap-2 px-3 py-1.5 bg-teal-50 text-teal-700 border border-teal-200 rounded-md hover:bg-teal-100 text-sm font-medium"
              >
                <CalendarDays className="w-4 h-4" />
                Pick Date
              </button>
            </div>

            {/* Divider */}
            <div className="h-6 w-px bg-gray-300"></div>

            {/* Currency Filter */}
            <div className="flex gap-2">
              <button
                onClick={() => setFilter('all')}
                className={`px-3 py-1.5 rounded-md text-sm font-medium ${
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
                  className={`px-3 py-1.5 rounded-md text-sm font-medium ${
                    filter === currency 
                      ? 'bg-teal-600 text-white' 
                      : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {currency} ({stats.by_currency[currency].count})
                </button>
              ))}
            </div>
          </div>

          {/* Right side - Export Actions */}
          <div className="flex gap-2 items-center">
            <div className="relative">
              <button
                onClick={(e: React.MouseEvent) => {
                  e.stopPropagation();
                  setShowExportDropdown(!showExportDropdown);
                  setShowTimeDropdown(false);
                }}
                className="flex items-center gap-2 px-3 py-1.5 bg-teal-600 text-white rounded-md hover:bg-teal-700 text-sm font-medium"
              >
                <Download className="w-4 h-4" />
                Export
              </button>
              {showExportDropdown && (
                <div className="absolute top-full right-0 mt-1 bg-white border border-gray-200 rounded-md shadow-lg z-10 min-w-[150px]" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
                  <button
                    onClick={() => handleExport('Google Sheets')}
                    className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                  >
                    Google Sheets
                  </button>
                  <button
                    onClick={() => handleExport('Excel')}
                    className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                  >
                    Excel (.xlsx)
                  </button>
                  <button
                    onClick={() => handleExport('CSV')}
                    className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                  >
                    CSV
                  </button>
                  <button
                    onClick={() => handleExport('PDF')}
                    className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                  >
                    PDF Report
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Statistics Cards - Using Dynamic Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-blue-50 to-white rounded-lg shadow p-6 border border-blue-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-blue-700">Showing</p>
              <p className="text-2xl font-bold text-gray-900">{dynamicStats.total_invoices}</p>
              <p className="text-xs text-gray-500">invoices</p>
            </div>
            <FileText className="w-8 h-8 text-blue-500" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-50 to-white rounded-lg shadow p-6 border border-emerald-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-emerald-700">Recent (30d)</p>
              <p className="text-2xl font-bold text-gray-900">{dynamicStats.recent_30_days}</p>
              <p className="text-xs text-gray-500">invoices</p>
            </div>
            <Calendar className="w-8 h-8 text-emerald-500" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-50 to-white rounded-lg shadow p-6 border border-amber-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-amber-700">Total Amount</p>
              <div className="space-y-1">
                {Object.entries(dynamicStats.by_currency).map(([currency, data]) => (
                  <p key={currency} className="text-lg font-bold text-gray-900">
                    {formatCurrency(data.total, currency)}
                  </p>
                ))}
                {Object.keys(dynamicStats.by_currency).length === 0 && (
                  <p className="text-lg font-bold text-gray-900">$0</p>
                )}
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
                {Object.keys(dynamicStats.by_vendor).length}
              </p>
              <p className="text-xs text-gray-500">unique</p>
            </div>
            <Building className="w-8 h-8 text-slate-500" />
          </div>
        </div>
      </div>

      {/* Date Picker Modal */}
      {showDatePicker && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowDatePicker(false)}>
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-lg w-full mx-4" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Select Date Range</h3>
            
            {/* Month Picker */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">Select Month</label>
              <DatePicker
                selected={selectedMonth}
                onChange={handleMonthSelect}
                dateFormat="MMMM yyyy"
                showMonthYearPicker
                inline
                className="w-full"
              />
            </div>
            
            <div className="border-t pt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Or Select Custom Range</label>
              <div className="flex gap-4 mb-4">
                <div className="flex-1">
                  <label className="block text-xs text-gray-500 mb-1">Start Date</label>
                  <DatePicker
                    selected={startDate}
                    onChange={setStartDate}
                    selectsStart
                    startDate={startDate}
                    endDate={endDate}
                    dateFormat="MMM d, yyyy"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholderText="Start date"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs text-gray-500 mb-1">End Date</label>
                  <DatePicker
                    selected={endDate}
                    onChange={setEndDate}
                    selectsEnd
                    startDate={startDate}
                    endDate={endDate}
                    minDate={startDate || undefined}
                    dateFormat="MMM d, yyyy"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholderText="End date"
                  />
                </div>
              </div>
              
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setStartDate(null);
                    setEndDate(null);
                    setSelectedMonth(null);
                    setTimeFrame('all');
                    setShowDatePicker(false);
                  }}
                  className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
                >
                  Clear
                </button>
                <button
                  onClick={handleDateRangeSelect}
                  disabled={!startDate || !endDate}
                  className="px-4 py-2 bg-teal-600 text-white rounded-md hover:bg-teal-700 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Apply Range
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Invoice List with Configurable Columns */}
      <ConfigurableTable invoices={currencyFilteredInvoices} />
    </div>
  );
}