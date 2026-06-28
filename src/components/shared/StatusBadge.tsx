import clsx from 'clsx';

type Status = 'available' | 'accepted' | 'in_transit' | 'completed' | 'expired' | 'cancelled' |
              'assigned' | 'en_route' | 'arrived' | 'collected' | 'delivered' | 'open' | 'reviewed' | 'resolved';

const labels: Record<string, string> = {
  available: 'Available',
  accepted: 'Accepted',
  in_transit: 'In Transit',
  completed: 'Completed',
  expired: 'Expired',
  cancelled: 'Cancelled',
  assigned: 'Assigned',
  en_route: 'En Route',
  arrived: 'Arrived',
  collected: 'Collected',
  delivered: 'Delivered',
  open: 'Open',
  reviewed: 'Reviewed',
  resolved: 'Resolved',
};

const styles: Record<string, string> = {
  available: 'bg-green-50 text-green-700 border-green-200',
  accepted: 'bg-blue-50 text-blue-700 border-blue-200',
  in_transit: 'bg-amber-50 text-amber-700 border-amber-200',
  en_route: 'bg-amber-50 text-amber-700 border-amber-200',
  completed: 'bg-gray-100 text-gray-600 border-gray-200',
  delivered: 'bg-gray-100 text-gray-600 border-gray-200',
  expired: 'bg-red-50 text-red-600 border-red-200',
  cancelled: 'bg-gray-50 text-gray-500 border-gray-200',
  assigned: 'bg-purple-50 text-purple-700 border-purple-200',
  arrived: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  collected: 'bg-teal-50 text-teal-700 border-teal-200',
  open: 'bg-orange-50 text-orange-700 border-orange-200',
  reviewed: 'bg-blue-50 text-blue-700 border-blue-200',
  resolved: 'bg-green-50 text-green-700 border-green-200',
};

export function StatusBadge({ status, size = 'sm' }: { status: string; size?: 'xs' | 'sm' }) {
  return (
    <span className={clsx(
      'inline-flex items-center rounded-full border font-medium',
      size === 'xs' ? 'text-xs px-2 py-0.5' : 'text-xs px-2.5 py-1',
      styles[status] || 'bg-gray-100 text-gray-600 border-gray-200'
    )}>
      {labels[status] || status}
    </span>
  );
}

export function UrgentBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-500 text-white text-xs font-bold px-2.5 py-1">
      <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
      URGENT
    </span>
  );
}
