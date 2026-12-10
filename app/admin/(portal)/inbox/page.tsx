import AdminShell from '@/components/admin/AdminShell';
import TodoView from '@/components/admin/TodoView';
import { requireAdmin } from '@/lib/admin/guard';
import { can } from '@/lib/permissions';
import { getTodoFor } from '@/lib/data/todo';

export const metadata = { title: 'To-do · blackcoffee network' };

/** Admin's first screen: only what needs the signed-in person. */
export default async function AdminTodoPage() {
  const session = await requireAdmin();
  const todo = await getTodoFor(session);
  const first = session.name.split(' ')[0];

  return (
    <AdminShell pageTitle={`To-do for ${first}`}>
      <TodoView todo={todo} canStart={can(session.role, 'campaigns.create')} />
    </AdminShell>
  );
}
