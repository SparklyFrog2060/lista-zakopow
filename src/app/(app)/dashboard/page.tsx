import { DashboardClient } from '@/components/dashboard-client';

export default function DashboardPage() {
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold tracking-tight font-headline">Moje listy zakupów</h1>
      </div>
      <DashboardClient />
    </div>
  );
}
