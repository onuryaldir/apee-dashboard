'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { logs, Log, devices, Device } from '@/lib/api';
import {
  ScrollText,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Folder,
  Clock,
  Laptop,
  Info
} from 'lucide-react';

export default function LogsPage() {
  const [logList, setLogList] = useState<Log[]>([]);
  const [deviceMap, setDeviceMap] = useState<Record<string, Device>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'BLOCK' | 'ALLOW'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<Log | null>(null);
  const [stats, setStats] = useState({ total: 0, blocked: 0, allowed: 0 });

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const params = filter !== 'all' ? { decision: filter, limit: 100 } : { limit: 100 };
      const data = await logs.list(params);
      setLogList(data || []);

      // Calculate stats
      const allLogs = await logs.list({ limit: 1000 });
      const blocked = allLogs.filter(l => l.decision === 'BLOCK').length;
      const allowed = allLogs.filter(l => l.decision === 'ALLOW').length;
      setStats({ total: allLogs.length, blocked, allowed });
    } catch (error) {
      console.error('Failed to fetch logs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchDevices = async () => {
    try {
      const deviceList = await devices.list();
      const map: Record<string, Device> = {};
      deviceList.forEach(d => { map[d.id] = d; });
      setDeviceMap(map);
    } catch (error) {
      console.error('Failed to fetch devices:', error);
    }
  };

  useEffect(() => {
    fetchDevices();
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [filter]);

  const formatTimestamp = (ts: string) => {
    const date = new Date(ts);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const parseArgs = (args: string): string[] => {
    if (!args) return [];
    try {
      const parsed = JSON.parse(args);
      if (Array.isArray(parsed)) return parsed;
      return [String(parsed)];
    } catch {
      return [args];
    }
  };

  // Clean command to hide shim path
  const cleanCommand = (command: string): string => {
    if (!command) return '';
    // Remove shim paths like /Users/.../apee/bash or ~/.local/bin/apee/git
    return command
      .replace(/\/Users\/[^\/]+\/\.local\/bin\/apee\/(\w+)/g, '$1')
      .replace(/\/tmp\/apee-test\/(\w+)/g, '$1')
      .replace(/\.\/apee-shim\s+/g, '');
  };

  const getDeviceName = (deviceId: string) => {
    const device = deviceMap[deviceId];
    return device ? `${device.hostname} (${device.username})` : deviceId.slice(0, 8) + '...';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Activity Logs</h1>
          <p className="text-muted-foreground">Real-time AI agent command monitoring</p>
        </div>
        <Button variant="outline" onClick={fetchLogs} disabled={isLoading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Commands</CardTitle>
            <Terminal className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">Intercepted by APEE</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Blocked</CardTitle>
            <ShieldAlert className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{stats.blocked}</div>
            <p className="text-xs text-muted-foreground">
              {stats.total > 0 ? `${((stats.blocked / stats.total) * 100).toFixed(1)}% of total` : 'No activity'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Allowed</CardTitle>
            <ShieldCheck className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.allowed}</div>
            <p className="text-xs text-muted-foreground">
              {stats.total > 0 ? `${((stats.allowed / stats.total) * 100).toFixed(1)}% of total` : 'No activity'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Filter:</span>
        <div className="flex items-center border rounded-lg p-1">
          <Button
            variant={filter === 'all' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setFilter('all')}
          >
            All
          </Button>
          <Button
            variant={filter === 'BLOCK' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setFilter('BLOCK')}
            className="text-destructive"
          >
            <ShieldAlert className="h-3 w-3 mr-1" />
            Blocked
          </Button>
          <Button
            variant={filter === 'ALLOW' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setFilter('ALLOW')}
            className="text-green-600"
          >
            <ShieldCheck className="h-3 w-3 mr-1" />
            Allowed
          </Button>
        </div>
      </div>

      {/* Logs Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : logList.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <ScrollText className="h-12 w-12 mb-4" />
              <p>No activity logs yet</p>
              <p className="text-sm">Activity will appear here when agents start running</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]"></TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Device</TableHead>
                  <TableHead>Tool</TableHead>
                  <TableHead>Command</TableHead>
                  <TableHead>Decision</TableHead>
                  <TableHead>Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logList.map((log) => (
                  <React.Fragment key={log.id}>
                    <TableRow
                      className={`cursor-pointer hover:bg-muted/50 ${log.decision === 'BLOCK' ? 'bg-red-50/50 dark:bg-red-950/10' : ''}`}
                      onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}
                    >
                      <TableCell className="w-[50px]">
                        <Button variant="ghost" size="icon" className="h-6 w-6">
                          {expandedId === log.id ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell className="text-muted-foreground whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatTimestamp(log.timestamp)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Laptop className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm">{getDeviceName(log.device_id)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono">
                          {log.tool}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-sm max-w-xs">
                        <div className="truncate" title={cleanCommand(log.command)}>
                          {cleanCommand(log.command)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={log.decision === 'BLOCK' ? 'destructive' : 'default'}
                          className={log.decision === 'ALLOW' ? 'bg-green-600 hover:bg-green-700' : ''}
                        >
                          {log.decision === 'BLOCK' ? (
                            <><ShieldAlert className="h-3 w-3 mr-1" />BLOCKED</>
                          ) : (
                            <><ShieldCheck className="h-3 w-3 mr-1" />ALLOWED</>
                          )}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm max-w-[200px]">
                        <div className="truncate" title={log.reason || log.rule_id || '-'}>
                          {log.reason || log.rule_id || '-'}
                        </div>
                      </TableCell>
                    </TableRow>
                    {expandedId === log.id && (
                      <TableRow className="bg-muted/30">
                        <TableCell colSpan={7} className="py-4">
                          <div className="grid grid-cols-2 gap-4 px-4">
                            <div>
                              <h4 className="text-sm font-medium mb-2 flex items-center gap-1">
                                <Terminal className="h-4 w-4" />
                                Full Command
                              </h4>
                              <code className="block bg-slate-900 text-slate-100 p-3 rounded text-sm font-mono overflow-x-auto whitespace-pre-wrap break-all">
                                {cleanCommand(log.command)}
                              </code>
                            </div>
                            <div>
                              <h4 className="text-sm font-medium mb-2">Arguments</h4>
                              <div className="flex flex-wrap gap-1">
                                {parseArgs(log.args).map((arg, i) => (
                                  <Badge key={i} variant="secondary" className="font-mono text-xs">
                                    {arg}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                            <div>
                              <h4 className="text-sm font-medium mb-2 flex items-center gap-1">
                                <Folder className="h-4 w-4" />
                                Working Directory
                              </h4>
                              <code className="text-sm text-muted-foreground font-mono">
                                {log.working_dir || 'N/A'}
                              </code>
                            </div>
                            <div>
                              <h4 className="text-sm font-medium mb-2 flex items-center gap-1">
                                <Info className="h-4 w-4" />
                                Details
                              </h4>
                              <div className="text-sm space-y-1">
                                {log.rule_id && (
                                  <div>
                                    <span className="text-muted-foreground">Rule: </span>
                                    <Badge variant="outline">{log.rule_id}</Badge>
                                  </div>
                                )}
                                {log.reason && (
                                  <div>
                                    <span className="text-muted-foreground">Reason: </span>
                                    <span className={log.decision === 'BLOCK' ? 'text-destructive' : 'text-green-600'}>
                                      {log.reason}
                                    </span>
                                  </div>
                                )}
                                <div>
                                  <span className="text-muted-foreground">Timestamp: </span>
                                  <span>{new Date(log.timestamp).toLocaleString()}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
