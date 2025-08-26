import { ListClient } from '@/components/list-client';

export default function ListPage({ params }: { params: { listId: string } }) {
  return <ListClient listId={params.listId} />;
}
