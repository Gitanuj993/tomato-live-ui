import {Link, useParams} from 'react-router-dom';
import {ArrowLeft} from 'lucide-react';
import {PageHeader} from '../../components/Primitives';
import {OrderDetailView} from './OrderDetailView';

export function OrderDetailPage() {
  const {orderId = ''} = useParams();
  const decoded = decodeURIComponent(orderId);

  return (
    <div className="flex flex-col gap-5">
      <Link
        to="/orders"
        className="inline-flex w-fit items-center gap-1.5 text-[12px] font-medium text-ink-secondary hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to orders
      </Link>
      <PageHeader
        title={decoded || 'Order detail'}
        meta="Authoritative snapshot from GET /api/orders/{order_id}"
      />
      <OrderDetailView orderId={decoded} />
    </div>
  );
}
