import type { PublicUser } from "../../types/identity";
import { Badge } from "../atoms/Badge";

interface UsersTableProps {
  users: PublicUser[];
}

export function UsersTable({ users }: UsersTableProps) {
  if (users.length === 0) {
    return (
      <div className="rounded-md border border-outline-variant bg-surface-subtle p-6 text-center font-body text-body-md text-on-surface-muted">
        No users found matching your filter.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-md border border-outline-variant">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="bg-surface-subtle border-b border-outline-variant font-label text-label-md text-on-surface-muted">
            <th className="py-3 px-4">Full Name</th>
            <th className="py-3 px-4">Email</th>
            <th className="py-3 px-4">Role</th>
            <th className="py-3 px-4">Email Verified</th>
            <th className="py-3 px-4">Joined</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant font-body text-body-md text-on-surface-card">
          {users.map((user) => (
            <tr key={user.id} className="hover:bg-surface-subtle/60 transition-colors">
              <td className="py-3.5 px-4 font-medium">{user.fullName}</td>
              <td className="py-3.5 px-4 text-on-surface-muted">{user.email}</td>
              <td className="py-3.5 px-4">
                <Badge tone="subtle">{user.role}</Badge>
              </td>
              <td className="py-3.5 px-4">
                <Badge tone={user.isEmailVerified ? "primary" : "accent"}>
                  {user.isEmailVerified ? "Verified" : "Pending"}
                </Badge>
              </td>
              <td className="py-3.5 px-4 text-on-surface-muted">
                {new Date(user.createdAt).toLocaleDateString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
