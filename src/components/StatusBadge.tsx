import { ORDER_STATUS_META, DELIVERY_STATUS_META, SUPPLY_STATUS_META, COMPLAINT_STATUS_META, TX_STATUS_META, cx } from '../lib/utils';

type Kind = 'order' | 'delivery' | 'supply' | 'complaint' | 'tx';

const MAPS: Record<Kind, Record<string, { label: string; badge: string }>> = {
  order: ORDER_STATUS_META,
  delivery: DELIVERY_STATUS_META,
  supply: SUPPLY_STATUS_META,
  complaint: COMPLAINT_STATUS_META,
  tx: TX_STATUS_META,
};

export default function StatusBadge({ status, kind = 'order', className }: { status: string | null | undefined; kind?: Kind; className?: string }) {
  const meta = (status && MAPS[kind][status]) || { label: status || '—', badge: 'badge-gray' };
  return <span className={cx('badge', meta.badge, className)}>{meta.label}</span>;
}
