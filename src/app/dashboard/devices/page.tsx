'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { devices, Device, deviceGroups, DeviceGroup } from '@/lib/api';
import { Monitor, Trash2, RefreshCw, Users } from 'lucide-react';

export default function DevicesPage() {
  const [deviceList, setDeviceList] = useState<Device[]>([]);
  const [groups, setGroups] = useState<DeviceGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Group assignment modal
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [isAssigning, setIsAssigning] = useState(false);

  const fetchDevices = async () => {
    setIsLoading(true);
    try {
      const data = await devices.list();
      setDeviceList(data || []);
    } catch (error) {
      console.error('Failed to fetch devices:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchGroups = async () => {
    try {
      const data = await deviceGroups.list();
      setGroups(data || []);
    } catch (error) {
      console.error('Failed to fetch groups:', error);
    }
  };

  useEffect(() => {
    fetchDevices();
    fetchGroups();
  }, []);

  const handleRevoke = async (id: string) => {
    if (!confirm('Are you sure you want to revoke this device?')) return;
    try {
      await devices.revoke(id);
      fetchDevices();
    } catch (error) {
      console.error('Failed to revoke device:', error);
    }
  };

  const openGroupModal = (device: Device) => {
    setSelectedDevice(device);
    setSelectedGroupId(device.group_id || 'none');
    setIsGroupModalOpen(true);
  };

  const handleAssignGroup = async () => {
    if (!selectedDevice) return;

    setIsAssigning(true);
    try {
      const groupId = selectedGroupId === 'none' ? null : selectedGroupId;
      await devices.assignToGroup(selectedDevice.id, groupId);
      setIsGroupModalOpen(false);
      fetchDevices();
    } catch (error) {
      console.error('Failed to assign group:', error);
      alert('Failed to assign device to group');
    } finally {
      setIsAssigning(false);
    }
  };

  const getGroupName = (groupId: string | null) => {
    if (!groupId) return 'No Group';
    const group = groups.find((g) => g.id === groupId);
    return group?.name || 'Unknown';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'inactive':
        return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
      case 'revoked':
        return 'bg-red-500/10 text-red-500 border-red-500/20';
      default:
        return '';
    }
  };

  const formatLastSeen = (date: string) => {
    const now = new Date();
    const lastSeen = new Date(date);
    const diff = now.getTime() - lastSeen.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Devices</h1>
          <p className="text-muted-foreground">Manage enrolled devices</p>
        </div>
        <Button variant="outline" onClick={fetchDevices} disabled={isLoading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : deviceList.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <Monitor className="h-12 w-12 mb-4" />
              <p>No devices enrolled yet</p>
              <p className="text-sm">Create an enrollment token to get started</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Hostname</TableHead>
                  <TableHead>OS</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Group</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Seen</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deviceList.map((device) => (
                  <TableRow key={device.id}>
                    <TableCell className="font-medium">{device.hostname}</TableCell>
                    <TableCell>{device.os} {device.os_version}</TableCell>
                    <TableCell>{device.username}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={device.group_id ? 'bg-blue-500/10 text-blue-500' : 'text-muted-foreground'}
                      >
                        <Users className="h-3 w-3 mr-1" />
                        {getGroupName(device.group_id)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={getStatusColor(device.status)}>
                        {device.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatLastSeen(device.last_seen)}</TableCell>
                    <TableCell className="text-right space-x-1">
                      {device.status !== 'revoked' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openGroupModal(device)}
                          >
                            <Users className="h-4 w-4 mr-1" />
                            Group
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-500 hover:text-red-600 hover:bg-red-500/10"
                            onClick={() => handleRevoke(device.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Assign Group Modal */}
      <Dialog open={isGroupModalOpen} onOpenChange={setIsGroupModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Device to Group</DialogTitle>
            <DialogDescription>
              Select a group for <strong>{selectedDevice?.hostname}</strong>
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <Select value={selectedGroupId} onValueChange={setSelectedGroupId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a group" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Group (use all policies)</SelectItem>
                {groups.map((group) => (
                  <SelectItem key={group.id} value={group.id}>
                    {group.name}
                    {group.description && (
                      <span className="text-muted-foreground ml-2">- {group.description}</span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground mt-2">
              Devices in a group only receive policies assigned to that group.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsGroupModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAssignGroup} disabled={isAssigning}>
              {isAssigning ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
