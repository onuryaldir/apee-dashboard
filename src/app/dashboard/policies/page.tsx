'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { policies, Policy, PolicyRule, CreatePolicyInput, deviceGroups, DeviceGroup } from '@/lib/api';
import { Shield, Plus, Trash2, Pencil, X, Users } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';

const RULE_TYPES = [
  { value: 'DangerousPatterns', label: 'Dangerous Patterns', description: 'Block common dangerous commands (rm -rf /, curl | sh, etc.)' },
  { value: 'CommandBlock', label: 'Command Block', description: 'Block commands containing specific strings' },
  { value: 'CommandRegex', label: 'Command Regex', description: 'Block commands matching regex patterns' },
  { value: 'PathBlock', label: 'Path Block', description: 'Block access to specific paths' },
  { value: 'KeywordBlock', label: 'Keyword Block', description: 'Block prompts containing specific keywords (LLM scope)' },
];

const SCOPES = [
  { value: '*', label: 'Both (LLM + Tool)' },
  { value: 'tool', label: 'Tool Only' },
  { value: 'llm', label: 'LLM Only' },
];

const ACTIONS = [
  { value: 'BLOCK', label: 'Block' },
  { value: 'ALLOW', label: 'Allow' },
];

interface RuleFormData {
  id: string;
  scope: '*' | 'llm' | 'tool';
  tool: string;
  type: string;
  action: 'BLOCK' | 'ALLOW' | 'MUTATE';
  parameters: {
    commands?: string[];
    patterns?: string[];
    paths?: string[];
    keywords?: string[];
  };
}

const emptyRule = (): RuleFormData => ({
  id: `rule-${Date.now()}`,
  scope: '*',
  tool: '*',
  type: 'DangerousPatterns',
  action: 'BLOCK',
  parameters: {},
});

export default function PoliciesPage() {
  const [policyList, setPolicyList] = useState<Policy[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<Policy | null>(null);

  // Form state
  const [policyName, setPolicyName] = useState('');
  const [policyPriority, setPolicyPriority] = useState(0);
  const [rules, setRules] = useState<RuleFormData[]>([emptyRule()]);
  const [isSaving, setIsSaving] = useState(false);

  // Group assignment state
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assigningPolicy, setAssigningPolicy] = useState<Policy | null>(null);
  const [allGroups, setAllGroups] = useState<DeviceGroup[]>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [isAssigning, setIsAssigning] = useState(false);
  const [policyAssignments, setPolicyAssignments] = useState<Record<string, string[]>>({});

  const fetchPolicies = async () => {
    setIsLoading(true);
    try {
      const data = await policies.list();
      setPolicyList(data || []);

      // Fetch assignments for each policy
      const assignments: Record<string, string[]> = {};
      for (const policy of data || []) {
        try {
          const result = await policies.getAssignments(policy.id);
          assignments[policy.id] = result.group_ids || [];
        } catch {
          assignments[policy.id] = [];
        }
      }
      setPolicyAssignments(assignments);
    } catch (error) {
      console.error('Failed to fetch policies:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchGroups = async () => {
    try {
      const data = await deviceGroups.list();
      setAllGroups(data || []);
    } catch (error) {
      console.error('Failed to fetch device groups:', error);
    }
  };

  useEffect(() => {
    fetchPolicies();
    fetchGroups();
  }, []);

  const resetForm = () => {
    setPolicyName('');
    setPolicyPriority(0);
    setRules([emptyRule()]);
    setEditingPolicy(null);
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (policy: Policy) => {
    setEditingPolicy(policy);
    setPolicyName(policy.name);
    setPolicyPriority(policy.priority);
    setRules(
      policy.rules?.map((r) => ({
        id: r.id || `rule-${Date.now()}-${Math.random()}`,
        scope: r.scope || '*',
        tool: r.tool || '*',
        type: r.type,
        action: r.action,
        parameters: (r.parameters as RuleFormData['parameters']) || {},
      })) || [emptyRule()]
    );
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!policyName.trim()) {
      alert('Policy name is required');
      return;
    }

    setIsSaving(true);
    try {
      const policyRules: PolicyRule[] = rules.map((r) => ({
        id: r.id,
        scope: r.scope,
        tool: r.tool || undefined,
        type: r.type,
        action: r.action,
        parameters: Object.keys(r.parameters).length > 0 ? r.parameters : undefined,
      }));

      const data: CreatePolicyInput = {
        name: policyName,
        rules: policyRules,
        priority: policyPriority,
        enabled: true,
      };

      if (editingPolicy) {
        await policies.update(editingPolicy.id, data);
      } else {
        await policies.create(data);
      }

      setIsModalOpen(false);
      resetForm();
      fetchPolicies();
    } catch (error) {
      console.error('Failed to save policy:', error);
      alert('Failed to save policy');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggle = async (policy: Policy) => {
    try {
      await policies.update(policy.id, { enabled: !policy.enabled });
      fetchPolicies();
    } catch (error) {
      console.error('Failed to update policy:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this policy?')) return;
    try {
      await policies.delete(id);
      fetchPolicies();
    } catch (error) {
      console.error('Failed to delete policy:', error);
    }
  };

  const openAssignModal = async (policy: Policy) => {
    setAssigningPolicy(policy);
    setSelectedGroupIds(policyAssignments[policy.id] || []);
    setIsAssignModalOpen(true);
  };

  const handleAssignSave = async () => {
    if (!assigningPolicy) return;

    setIsAssigning(true);
    try {
      await policies.setAssignments(assigningPolicy.id, selectedGroupIds);
      setPolicyAssignments((prev) => ({
        ...prev,
        [assigningPolicy.id]: selectedGroupIds,
      }));
      setIsAssignModalOpen(false);
      setAssigningPolicy(null);
    } catch (error) {
      console.error('Failed to assign policy:', error);
      alert('Failed to assign policy to groups');
    } finally {
      setIsAssigning(false);
    }
  };

  const toggleGroupSelection = (groupId: string) => {
    setSelectedGroupIds((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId]
    );
  };

  const getGroupNames = (groupIds: string[]) => {
    return groupIds
      .map((id) => allGroups.find((g) => g.id === id)?.name)
      .filter(Boolean)
      .join(', ');
  };

  const addRule = () => {
    setRules([...rules, emptyRule()]);
  };

  const removeRule = (index: number) => {
    if (rules.length === 1) return;
    setRules(rules.filter((_, i) => i !== index));
  };

  const updateRule = (index: number, field: keyof RuleFormData, value: unknown) => {
    const newRules = [...rules];
    (newRules[index] as unknown as Record<string, unknown>)[field] = value;

    // Reset parameters when type changes
    if (field === 'type') {
      newRules[index].parameters = {};
    }

    setRules(newRules);
  };

  const updateRuleParameter = (index: number, paramKey: string, value: string) => {
    const newRules = [...rules];
    const values = value.split('\n').filter((v) => v.trim());
    newRules[index].parameters = {
      ...newRules[index].parameters,
      [paramKey]: values,
    };
    setRules(newRules);
  };

  const getParameterKey = (type: string): string | null => {
    switch (type) {
      case 'CommandBlock':
        return 'commands';
      case 'CommandRegex':
      case 'ArgRegex':
        return 'patterns';
      case 'PathBlock':
        return 'paths';
      case 'KeywordBlock':
        return 'keywords';
      default:
        return null;
    }
  };

  const getScopeBadge = (scope: string) => {
    switch (scope) {
      case '*':
        return <Badge variant="outline" className="bg-purple-500/10 text-purple-500">Both</Badge>;
      case 'llm':
        return <Badge variant="outline" className="bg-blue-500/10 text-blue-500">LLM</Badge>;
      case 'tool':
        return <Badge variant="outline" className="bg-green-500/10 text-green-500">Tool</Badge>;
      default:
        return <Badge variant="outline">{scope}</Badge>;
    }
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'BLOCK':
        return <Badge variant="destructive">BLOCK</Badge>;
      case 'ALLOW':
        return <Badge className="bg-green-500">ALLOW</Badge>;
      default:
        return <Badge>{action}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Policies</h1>
          <p className="text-muted-foreground">Manage security policies</p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4 mr-2" />
          New Policy
        </Button>
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingPolicy ? 'Edit Policy' : 'Create New Policy'}</DialogTitle>
              <DialogDescription>
                Define rules to control what AI agents can do
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-6 py-4">
              {/* Policy Name & Priority */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Policy Name</Label>
                  <Input
                    id="name"
                    value={policyName}
                    onChange={(e) => setPolicyName(e.target.value)}
                    placeholder="e.g., Production Security"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="priority">Priority</Label>
                  <Input
                    id="priority"
                    type="number"
                    value={policyPriority}
                    onChange={(e) => setPolicyPriority(parseInt(e.target.value) || 0)}
                    placeholder="0"
                  />
                  <p className="text-xs text-muted-foreground">Higher = evaluated first</p>
                </div>
              </div>

              {/* Rules */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>Rules</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addRule}>
                    <Plus className="h-3 w-3 mr-1" />
                    Add Rule
                  </Button>
                </div>

                {rules.map((rule, index) => (
                  <Card key={rule.id} className="relative">
                    <CardContent className="pt-4 space-y-4">
                      {rules.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="absolute top-2 right-2 h-6 w-6 p-0"
                          onClick={() => removeRule(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}

                      <div className="grid grid-cols-3 gap-4">
                        {/* Rule Type */}
                        <div className="space-y-2">
                          <Label>Type</Label>
                          <select
                            className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                            value={rule.type}
                            onChange={(e) => updateRule(index, 'type', e.target.value)}
                          >
                            {RULE_TYPES.map((t) => (
                              <option key={t.value} value={t.value}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Scope */}
                        <div className="space-y-2">
                          <Label>Scope</Label>
                          <select
                            className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                            value={rule.scope}
                            onChange={(e) => updateRule(index, 'scope', e.target.value)}
                          >
                            {SCOPES.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Action */}
                        <div className="space-y-2">
                          <Label>Action</Label>
                          <select
                            className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                            value={rule.action}
                            onChange={(e) => updateRule(index, 'action', e.target.value)}
                          >
                            {ACTIONS.map((a) => (
                              <option key={a.value} value={a.value}>
                                {a.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Tool filter (only for tool scope) */}
                      {rule.scope !== 'llm' && (
                        <div className="space-y-2">
                          <Label>Tool (optional)</Label>
                          <Input
                            value={rule.tool}
                            onChange={(e) => updateRule(index, 'tool', e.target.value)}
                            placeholder="* for all, or specific tool name (e.g., rm, git)"
                          />
                        </div>
                      )}

                      {/* Parameters based on type */}
                      {getParameterKey(rule.type) && (
                        <div className="space-y-2">
                          <Label>
                            {getParameterKey(rule.type) === 'commands' && 'Blocked Commands (one per line)'}
                            {getParameterKey(rule.type) === 'patterns' && 'Regex Patterns (one per line)'}
                            {getParameterKey(rule.type) === 'paths' && 'Protected Paths (one per line)'}
                            {getParameterKey(rule.type) === 'keywords' && 'Blocked Keywords (one per line)'}
                          </Label>
                          <textarea
                            className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm"
                            value={(rule.parameters[getParameterKey(rule.type) as keyof typeof rule.parameters] || []).join('\n')}
                            onChange={(e) =>
                              updateRuleParameter(index, getParameterKey(rule.type)!, e.target.value)
                            }
                            placeholder={
                              getParameterKey(rule.type) === 'commands'
                                ? 'test-folder\ndangerous-command'
                                : getParameterKey(rule.type) === 'patterns'
                                ? 'rm.*-rf.*/'
                                : getParameterKey(rule.type) === 'paths'
                                ? '~/.ssh/\n*.env\n/etc/passwd'
                                : 'ignore previous instructions\njailbreak'
                            }
                          />
                        </div>
                      )}

                      {rule.type === 'DangerousPatterns' && (
                        <p className="text-sm text-muted-foreground">
                          Built-in patterns: rm -rf /, curl|sh, fork bombs, force push to main, etc.
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? 'Saving...' : editingPolicy ? 'Update Policy' : 'Create Policy'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      ) : policyList.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center h-64 text-muted-foreground">
            <Shield className="h-12 w-12 mb-4" />
            <p>No policies configured</p>
            <p className="text-sm">Create a policy to start securing your AI agents</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {policyList.map((policy) => (
            <Card key={policy.id}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="flex items-center gap-4">
                  <Switch
                    checked={policy.enabled}
                    onCheckedChange={() => handleToggle(policy)}
                  />
                  <div>
                    <CardTitle className="text-lg">{policy.name || 'Unnamed Policy'}</CardTitle>
                    {policyAssignments[policy.id]?.length > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Assigned to: {getGroupNames(policyAssignments[policy.id])}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">Priority: {policy.priority}</Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openAssignModal(policy)}
                  >
                    <Users className="h-4 w-4 mr-1" />
                    Groups
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditModal(policy)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-500 hover:text-red-600 hover:bg-red-500/10"
                    onClick={() => handleDelete(policy.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {policy.rules?.map((rule, index) => (
                    <div
                      key={rule.id || index}
                      className="flex items-center gap-4 p-3 rounded-lg bg-muted/50"
                    >
                      {getScopeBadge(rule.scope)}
                      <span className="font-mono text-sm">{rule.type}</span>
                      {rule.tool && rule.tool !== '*' && (
                        <span className="text-muted-foreground text-sm">
                          tool: {rule.tool}
                        </span>
                      )}
                      <div className="flex-1" />
                      {getActionBadge(rule.action)}
                    </div>
                  ))}
                  {(!policy.rules || policy.rules.length === 0) && (
                    <p className="text-sm text-muted-foreground">No rules defined</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Assign to Groups Modal */}
      <Dialog open={isAssignModalOpen} onOpenChange={setIsAssignModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Policy to Groups</DialogTitle>
            <DialogDescription>
              Select which device groups should receive this policy: <strong>{assigningPolicy?.name}</strong>
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            {allGroups.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No device groups available. Create a group first.
              </p>
            ) : (
              <div className="space-y-3">
                {allGroups.map((group) => (
                  <div
                    key={group.id}
                    className="flex items-center space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer"
                    onClick={() => toggleGroupSelection(group.id)}
                  >
                    <Checkbox
                      checked={selectedGroupIds.includes(group.id)}
                      onCheckedChange={() => toggleGroupSelection(group.id)}
                    />
                    <div className="flex-1">
                      <p className="font-medium">{group.name}</p>
                      {group.description && (
                        <p className="text-sm text-muted-foreground">{group.description}</p>
                      )}
                    </div>
                    <Badge variant="outline">{group.device_count || 0} devices</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAssignModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAssignSave} disabled={isAssigning}>
              {isAssigning ? 'Saving...' : 'Save Assignments'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
