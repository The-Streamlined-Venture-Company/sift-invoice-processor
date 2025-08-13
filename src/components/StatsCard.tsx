import { ReactNode } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
  trend?: string;
  color?: 'blue' | 'green' | 'orange' | 'gray' | 'red';
}

function StatsCard({ title, value, icon, trend, color = 'gray' }: StatsCardProps): JSX.Element {
  const colorClasses = {
    blue: 'bg-secondary-50 text-secondary-600',
    green: 'bg-success-50 text-success-600',
    orange: 'bg-warning-50 text-warning-600',
    gray: 'bg-gray-50 text-gray-600',
    red: 'bg-error-50 text-error-600'
  };

  const trendIsPositive = trend && trend.startsWith('+');

  return (
    <div className="card hover:shadow-medium transition-shadow duration-200">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-2 rounded-soft ${colorClasses[color]}`}>
          {icon}
        </div>
        {trend && (
          <div className={`flex items-center space-x-1 text-xs ${
            trendIsPositive ? 'text-success-600' : 'text-error-600'
          }`}>
            {trendIsPositive ? (
              <TrendingUp className="w-3 h-3" />
            ) : (
              <TrendingDown className="w-3 h-3" />
            )}
            <span>{trend}</span>
          </div>
        )}
      </div>
      <div>
        <p className="text-sm text-gray-600 mb-1">{title}</p>
        <p className="text-2xl font-semibold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

export default StatsCard;