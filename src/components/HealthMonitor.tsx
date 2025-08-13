/**
 * Health Monitor Component
 * Displays system health status for all services
 */

import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Database, 
  Brain, 
  Mail, 
  HardDrive, 
  MemoryStick,
  CheckCircle,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Clock
} from 'lucide-react';

interface ServiceHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  latency?: number;
  message?: string;
  lastCheck?: string;
}

interface SystemHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  services: ServiceHealth[];
  version: string;
  environment: string;
}

export default function HealthMonitor(): JSX.Element {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  useEffect(() => {
    fetchHealth();
    
    if (autoRefresh) {
      const interval = setInterval(fetchHealth, 30000); // Refresh every 30 seconds
      return () => clearInterval(interval);
    }
  }, [autoRefresh]);

  const fetchHealth = async (): Promise<void> => {
    try {
      // Use the API URL from environment or default to localhost:3001
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiUrl}/api/health`);
      if (!response.ok) {
        throw new Error(`Health check failed: ${response.status}`);
      }
      const data = await response.json();
      setHealth(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch health status');
    } finally {
      setLoading(false);
    }
  };

  const getServiceIcon = (name: string): JSX.Element => {
    switch (name) {
      case 'database':
        return <Database className="w-5 h-5" />;
      case 'ai-service':
        return <Brain className="w-5 h-5" />;
      case 'email-service':
        return <Mail className="w-5 h-5" />;
      case 'file-storage':
        return <HardDrive className="w-5 h-5" />;
      case 'memory':
        return <MemoryStick className="w-5 h-5" />;
      default:
        return <Activity className="w-5 h-5" />;
    }
  };

  const getStatusIcon = (status: string): JSX.Element => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'degraded':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'unhealthy':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Activity className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'healthy':
        return 'bg-green-50 border-green-200';
      case 'degraded':
        return 'bg-yellow-50 border-yellow-200';
      case 'unhealthy':
        return 'bg-red-50 border-red-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const formatUptime = (seconds: number): string => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (days > 0) {
      return `${days}d ${hours}h ${minutes}m`;
    } else if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else {
      return `${minutes}m`;
    }
  };

  const formatLatency = (ms?: number): string => {
    if (!ms) return 'N/A';
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-center">
          <RefreshCw className="w-6 h-6 animate-spin text-gray-400" />
          <span className="ml-2 text-gray-600">Loading health status...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <div className="flex items-center">
          <XCircle className="w-6 h-6 text-red-500" />
          <span className="ml-2 text-red-700">{error}</span>
          <button
            onClick={fetchHealth}
            className="ml-auto px-4 py-2 bg-red-100 text-red-700 rounded-md hover:bg-red-200"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!health) {
    return <div>No health data available</div>;
  }

  return (
    <div className="space-y-6">
      {/* Overall Status */}
      <div className={`rounded-lg shadow p-6 border ${getStatusColor(health.status)}`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center">
            {getStatusIcon(health.status)}
            <h2 className="text-xl font-semibold ml-2">System Health</h2>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center">
              <Clock className="w-4 h-4 text-gray-500 mr-1" />
              <span className="text-sm text-gray-600">Uptime: {formatUptime(health.uptime)}</span>
            </div>
            <button
              onClick={fetchHealth}
              className="p-2 hover:bg-white/50 rounded-md transition-colors"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm text-gray-600">Auto-refresh</span>
            </label>
          </div>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
          <div>
            <span className="text-gray-500">Status:</span>
            <span className={`ml-2 font-medium capitalize ${
              health.status === 'healthy' ? 'text-green-700' :
              health.status === 'degraded' ? 'text-yellow-700' :
              'text-red-700'
            }`}>
              {health.status}
            </span>
          </div>
          <div>
            <span className="text-gray-500">Version:</span>
            <span className="ml-2 font-medium">v{health.version}</span>
          </div>
          <div>
            <span className="text-gray-500">Environment:</span>
            <span className="ml-2 font-medium capitalize">{health.environment}</span>
          </div>
        </div>
      </div>

      {/* Services */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold">Service Status</h3>
        </div>
        <div className="divide-y divide-gray-200">
          {health.services.map((service) => (
            <div key={service.name} className="px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  {getServiceIcon(service.name)}
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-medium capitalize">
                        {service.name.replace(/-/g, ' ')}
                      </span>
                      {getStatusIcon(service.status)}
                    </div>
                    <p className="text-sm text-gray-600 mt-1">{service.message}</p>
                  </div>
                </div>
                <div className="text-right text-sm">
                  {service.latency !== undefined && (
                    <div className="text-gray-500">
                      Latency: {formatLatency(service.latency)}
                    </div>
                  )}
                  {service.lastCheck && (
                    <div className="text-gray-400 text-xs mt-1">
                      {new Date(service.lastCheck).toLocaleTimeString()}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Last Updated */}
      <div className="text-center text-sm text-gray-500">
        Last updated: {new Date(health.timestamp).toLocaleString()}
      </div>
    </div>
  );
}