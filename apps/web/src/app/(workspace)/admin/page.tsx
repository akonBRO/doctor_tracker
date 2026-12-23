import type { Metadata } from 'next';
import { AdminManagementPage } from '../../../features/admin/admin-management';

export const metadata: Metadata = { title: 'Administrators' };

export default function Page() {
  return <AdminManagementPage />;
}
