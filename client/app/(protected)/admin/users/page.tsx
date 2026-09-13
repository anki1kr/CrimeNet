'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { authClient } from '@/features/auth/lib/auth-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('INSPECTOR');
  const [policeStationId, setPoliceStationId] = useState('');
  
  // 1. Fetch Activated Users via Better Auth Admin Plugin
  const [users, setUsers] = useState<any[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);

  useEffect(() => {
    async function loadUsers() {
      setIsLoadingUsers(true);
      try {
        const res = await authClient.admin.listUsers({ query: { limit: 50 } });
        if (res.data) setUsers(res.data.users);
      } catch (err) {
        console.error('Failed to load users', err);
      } finally {
        setIsLoadingUsers(false);
      }
    }
    loadUsers();
  }, []);

  // 2. Fetch Invited Users via generic endpoint
  const { data: invitedUsers } = useQuery({
    queryKey: ['invited-users'],
    queryFn: async () => {
      const res = await fetch('/api/invited-users');
      if (!res.ok) throw new Error('Failed to load invites');
      return res.json();
    }
  });

  // 3. Create Invite Mutation
  const createInvite = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/invited-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role, policeStationId: policeStationId || null }),
      });
      if (!res.ok) throw new Error('Failed to create invite');
      return res.json();
    },
    onSuccess: () => {
      setEmail('');
      setPoliceStationId('');
      queryClient.invalidateQueries({ queryKey: ['invited-users'] });
    }
  });

  // 4. Ban / Revoke Session actions
  const banUser = async (userId: string) => {
    await authClient.admin.banUser({ userId });
    alert('User banned');
    // ideally reload users list
  };

  const revokeSessions = async (userId: string) => {
    await authClient.admin.revokeUserSessions({ userId });
    alert('User sessions revoked');
  };

  return (
    <div className="flex flex-col gap-8 p-4 md:p-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
        <p className="text-muted-foreground">Administer platform access, roles, and invitations.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* INVITE FORM */}
        <div className="lg:col-span-1 space-y-4">
          <div className="border p-6 rounded-lg bg-card space-y-4">
            <h2 className="text-xl font-semibold">Invite User</h2>
            
            <div className="space-y-2">
              <label className="text-sm font-medium">Email Address</label>
              <Input placeholder="officer@police.gov.in" value={email} onChange={e => setEmail(e.target.value)} />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Role</label>
              <Select value={role} onValueChange={(val) => { if (val) setRole(val); }}>
                <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="INSPECTOR">Inspector</SelectItem>
                  <SelectItem value="ADMIN">Admin</SelectItem>
                  <SelectItem value="AUDIT_LOGGER">Audit Logger</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Police Station ID (Optional)</label>
              <Input placeholder="STATION-123" value={policeStationId} onChange={e => setPoliceStationId(e.target.value)} />
            </div>

            <Button 
              className="w-full" 
              disabled={!email || createInvite.isPending} 
              onClick={() => createInvite.mutate()}
            >
              {createInvite.isPending ? 'Sending...' : 'Send Invitation'}
            </Button>
            {createInvite.isError && <p className="text-sm text-destructive">Failed to invite user.</p>}
          </div>
        </div>

        {/* LISTS */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Active Users */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Active Users</h2>
            <div className="border rounded-lg bg-card divide-y">
              {isLoadingUsers ? (
                <div className="p-4 text-sm text-muted-foreground">Loading users...</div>
              ) : users.length === 0 ? (
                <div className="p-4 text-sm text-muted-foreground">No active users found.</div>
              ) : (
                users.map(u => (
                  <div key={u.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium">{u.name} <span className="text-muted-foreground text-sm">({u.email})</span></p>
                      <p className="text-xs text-muted-foreground mt-1">ID: {u.id}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => revokeSessions(u.id)}>Revoke Sessions</Button>
                      <Button variant="destructive" size="sm" onClick={() => banUser(u.id)}>Ban</Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Pending Invites */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Pending Invitations</h2>
            <div className="border rounded-lg bg-card divide-y">
              {!invitedUsers?.data || invitedUsers.data.length === 0 ? (
                <div className="p-4 text-sm text-muted-foreground">No pending invitations.</div>
              ) : (
                invitedUsers.data.map((inv: any) => (
                  <div key={inv.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium">{inv.email}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-xs">{inv.role}</Badge>
                        {inv.policeStationId && <Badge variant="secondary" className="text-xs">{inv.policeStationId}</Badge>}
                      </div>
                    </div>
                    <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-200" variant="outline">Pending</Badge>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
