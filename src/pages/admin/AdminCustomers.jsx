import { useMemo, useState } from 'react';
import { Search, ShieldCheck, ShieldOff, Ban, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { AdminHeader } from './AdminLayout';
import { Avatar, EmptyState, ErrorState, StatusBadge } from '../../components/UI';
import { api } from '../../lib/api';
import { useAsync } from '../../hooks/useAsync';
import { errMsg, formatDate, formatINR } from '../../lib/format';

export default function AdminCustomers() {
  const { data: users, loading, error, reload } = useAsync(() => api.admin.customers(), []);
  const [q, setQ] = useState('');
  const list = useMemo(() => (users || []).filter((u) => `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(q.toLowerCase())), [users, q]);

  const update = async (u, patch, msg) => {
    try {
      await api.admin.updateCustomer(u.id, patch);
      toast.success(msg);
      reload(true);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div>
      <AdminHeader title="Customers" text={`${users?.length || 0} registered accounts.`} />
      <div className="relative mb-4 sm:max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or phone" className="input py-2.5 pl-10" />
      </div>
      {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <div className="skeleton h-96" /> : list.length === 0 ? <EmptyState title="No customers found" /> : (
        <div className="card overflow-x-auto">
          <table className="table-x">
            <thead><tr><th>Customer</th><th>Phone</th><th>Role</th><th>Bookings</th><th>Spent</th><th>Joined</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id}>
                  <td><div className="flex items-center gap-3"><Avatar name={u.name || u.email} className="h-8 w-8 text-xs" /><div><p className="text-white">{u.name || '—'}</p><p className="text-xs text-zinc-500">{u.email}</p></div></div></td>
                  <td>{u.phone || '—'}</td>
                  <td><StatusBadge status={u.role} /></td>
                  <td>{u.booking_count}</td>
                  <td className="font-semibold text-white">{formatINR(u.total_spent)}</td>
                  <td className="whitespace-nowrap">{u.created_at ? formatDate(u.created_at, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</td>
                  <td>{u.blocked ? <span className="badge bg-red-500/15 text-red-300">Blocked</span> : <span className="badge bg-emerald-500/15 text-emerald-300">Active</span>}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      {u.role === 'admin' ? (
                        <button onClick={() => update(u, { role: 'customer' }, `${u.name} is now a customer`)} className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white" title="Remove admin"><ShieldOff className="h-4 w-4" /></button>
                      ) : (
                        <button onClick={() => update(u, { role: 'admin' }, `${u.name} is now an admin`)} className="rounded-lg p-2 text-zinc-400 hover:bg-violet-500/10 hover:text-violet-300" title="Make admin"><ShieldCheck className="h-4 w-4" /></button>
                      )}
                      {u.blocked ? (
                        <button onClick={() => update(u, { blocked: false }, `${u.name} unblocked`)} className="rounded-lg p-2 text-zinc-400 hover:bg-emerald-500/10 hover:text-emerald-300" title="Unblock"><CheckCircle2 className="h-4 w-4" /></button>
                      ) : (
                        <button onClick={() => update(u, { blocked: true }, `${u.name} blocked`)} className="rounded-lg p-2 text-zinc-400 hover:bg-red-500/10 hover:text-red-300" title="Block"><Ban className="h-4 w-4" /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
