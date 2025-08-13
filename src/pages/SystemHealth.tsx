/**
 * System Health Page
 * Page for monitoring system health and service status
 */

import React from 'react';
import HealthMonitor from '../components/HealthMonitor';
import { Activity } from 'lucide-react';

export default function SystemHealth(): JSX.Element {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center">
            <Activity className="w-8 h-8 text-teal-600 mr-3" />
            <h1 className="text-3xl font-bold text-gray-900">System Health Monitor</h1>
          </div>
          <p className="mt-2 text-gray-600">
            Monitor the health and performance of all system services
          </p>
        </div>

        {/* Health Monitor Component */}
        <HealthMonitor />

        {/* Additional Information */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Endpoints</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <code className="bg-gray-100 px-2 py-1 rounded">/api/health</code>
                <span className="text-gray-600 ml-2">Full health check</span>
              </li>
              <li>
                <code className="bg-gray-100 px-2 py-1 rounded">/api/health/live</code>
                <span className="text-gray-600 ml-2">Liveness probe</span>
              </li>
              <li>
                <code className="bg-gray-100 px-2 py-1 rounded">/api/health/ready</code>
                <span className="text-gray-600 ml-2">Readiness probe</span>
              </li>
            </ul>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Status Indicators</h3>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center">
                <div className="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
                <span className="text-gray-600">Healthy - All systems operational</span>
              </li>
              <li className="flex items-center">
                <div className="w-3 h-3 bg-yellow-500 rounded-full mr-2"></div>
                <span className="text-gray-600">Degraded - Reduced performance</span>
              </li>
              <li className="flex items-center">
                <div className="w-3 h-3 bg-red-500 rounded-full mr-2"></div>
                <span className="text-gray-600">Unhealthy - Service unavailable</span>
              </li>
            </ul>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Monitoring Tips</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>• Auto-refresh updates every 30 seconds</li>
              <li>• High memory usage may indicate a memory leak</li>
              <li>• Database latency should be under 1 second</li>
              <li>• AI service latency varies by model complexity</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}