import { useEffect, useState } from "react";
import axiosInstance from "../api/axios";
import toast from "react-hot-toast";

import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "../components/ui/Table";
import DashboardLayout from "../layouts/DashboardLayout";

const UserManagementPage = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  
  // Edit Role State
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [editingRole, setEditingRole] = useState<string>("");

  const fetchUsers = async () => {
    try {
      const response = await axiosInstance.get("/admin/users");
      setUsers(response.data.data);
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to fetch users");
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleDelete = async (id: number) => {
    try {
      await axiosInstance.delete(`/admin/users/${id}`);
      toast.success("User deleted successfully");
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Delete failed");
    }
  };

  const handleUpdateRole = async (id: number) => {
    try {
      await axiosInstance.put(`/admin/users/${id}/role`, { role: editingRole });
      toast.success("User role updated successfully");
      setEditingUserId(null);
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Role update failed");
    }
  };

  return (
    <DashboardLayout>
      <div>
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
          <p className="text-gray-400 mt-1 text-sm">
            View and manage all registered users
          </p>
        </div>

        <Card className="overflow-x-auto !p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>{user.id}</TableCell>
                  <TableCell>{user.name}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    {editingUserId === user.id ? (
                      <select
                        className="border border-gray-300 rounded px-2 py-1 text-sm outline-none"
                        value={editingRole}
                        onChange={(e) => setEditingRole(e.target.value)}
                      >
                        <option value="CUSTOMER">CUSTOMER</option>
                        <option value="ADVISOR">ADVISOR</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    ) : (
                      user.role
                    )}
                  </TableCell>
                  <TableCell className="flex gap-2">
                    {editingUserId === user.id ? (
                      <>
                        <Button
                          variant="success"
                          className="py-1 px-3 text-xs"
                          onClick={() => handleUpdateRole(user.id)}
                        >
                          Save
                        </Button>
                        <Button
                          variant="outline"
                          className="py-1 px-3 text-xs"
                          onClick={() => setEditingUserId(null)}
                        >
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="primary"
                          className="py-1 px-3 text-xs"
                          onClick={() => {
                            setEditingUserId(user.id);
                            setEditingRole(user.role);
                          }}
                        >
                          ✏️ Edit Role
                        </Button>
                        <Button
                          variant="danger"
                          className="py-1 px-3 text-xs"
                          onClick={() => setDeleteId(user.id)}
                        >
                          🗑 Delete
                        </Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>

        <ConfirmDialog
          isOpen={deleteId !== null}
          title="Delete User"
          message="Are you sure you want to delete this user? This action cannot be undone and will delete all their retirement plans."
          onConfirm={() => {
            if (deleteId !== null) {
              handleDelete(deleteId);
              setDeleteId(null);
            }
          }}
          onClose={() => setDeleteId(null)}
        />
      </div>
    </DashboardLayout>
  );
};

export default UserManagementPage;