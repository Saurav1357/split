'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useOrganization, useOrganizationList, useUser } from '@clerk/nextjs';
import React, { useEffect, useState } from 'react';
import { addExpense } from '../actions';

// ... (rest of the code remains unchanged)

interface Organization {
  id: string;
  name: string;
}

interface Member {
  id: string;
  name: string;
}

interface SplitMember {
  id: string;
  name: string;
  percentage: string;
}

export default function AddExpense() {
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [group, setGroup] = useState('');
  const [splitWith, setSplitWith] = useState<SplitMember[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [hasManualSplitOverride, setHasManualSplitOverride] = useState(false);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [members, setMembers] = useState<Member[]>([]);

  const { user, isLoaded: isUserLoaded } = useUser();
  const { userMemberships, isLoaded: isOrgListLoaded } = useOrganizationList({
    userMemberships: true,
  });
  const { isLoaded: isOrgLoaded } = useOrganization();
  const { toast } = useToast();

  useEffect(() => {
    if (isOrgListLoaded && userMemberships.data) {
      const orgs = userMemberships.data.map((membership) => ({
        id: membership.organization.id,
        name: membership.organization.name,
      }));
      console.log('Organizations fetched:', orgs);
      setOrganizations(orgs);

      // Set the first organization as default and fetch its members
      if (orgs.length > 0 && !group) {
        const defaultOrgId = orgs[0].id;
        setGroup(defaultOrgId);
        fetchMembers(defaultOrgId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOrgListLoaded, userMemberships.data, group]);

  const fetchMembers = async (orgId: string) => {
    try {
      const org = await userMemberships.data?.find(
        (membership) => membership.organization.id === orgId
      )?.organization;
      if (org) {
        const memberships = await org.getMemberships();
        const membersList = memberships.data.map((membership) => ({
          id: membership.publicUserData.userId ?? '',
          name: `${membership.publicUserData.firstName ?? ''} ${
            membership.publicUserData.lastName ?? ''
          }`.trim(),
        }));
        setMembers(membersList);
        console.log('Members fetched:', membersList);
      }
    } catch (error) {
      console.error('Error fetching members:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch group members. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleGroupChange = (orgId: string) => {
    setGroup(orgId);
    fetchMembers(orgId);
    setSplitWith([]); // Reset split with when group changes
    setSelectedMemberId('');
    setHasManualSplitOverride(false);
  };

  const distributeEqualPercentages = (members: SplitMember[]) => {
    const count = members.length;
    if (count === 0) return members;

    const totalBasis = 10000; // represents 100.00%
    const base = Math.floor(totalBasis / count);
    const remainder = totalBasis - base * count;

    return members.map((member, index) => {
      const basis = base + (index < remainder ? 1 : 0);
      return {
        ...member,
        percentage: (basis / 100).toFixed(2),
      };
    });
  };

  const handleAddMember = (memberId: string) => {
    if (!memberId) return;
    const selectedMember = members.find((member) => member.id === memberId);
    if (!selectedMember) return;
    if (splitWith.some((member) => member.id === selectedMember.id)) {
      setSelectedMemberId('');
      return;
    }

    setSplitWith((prev) => {
      const updated = [
        ...prev,
        {
          id: selectedMember.id,
          name: selectedMember.name || 'Member',
          percentage: '',
        },
      ];
      return hasManualSplitOverride
        ? updated
        : distributeEqualPercentages(updated);
    });
    setSelectedMemberId('');
  };

  const handleRemoveMember = (memberId: string) => {
    setSplitWith((prev) => {
      const filtered = prev.filter((member) => member.id !== memberId);
      return hasManualSplitOverride
        ? filtered
        : distributeEqualPercentages(filtered);
    });
  };

  const handlePercentageChange = (memberId: string, value: string) => {
    setHasManualSplitOverride(true);
    setSplitWith((prev) =>
      prev.map((member) =>
        member.id === memberId ? { ...member, percentage: value } : member
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isUserLoaded || !user) {
      toast({
        title: 'Oops! 😅',
        description:
          "You need to be logged in to add an expense. Let's get you signed in!",
        variant: 'destructive',
      });
      return;
    }

    const amountValue = parseFloat(amount);
    if (Number.isNaN(amountValue) || amountValue <= 0) {
      toast({
        title: 'Invalid amount',
        description: 'Please enter a valid amount greater than zero.',
        variant: 'destructive',
      });
      return;
    }

    if (!group) {
      toast({
        title: 'Select a group',
        description: 'Choose a group to assign this expense to.',
        variant: 'destructive',
      });
      return;
    }

    if (splitWith.length === 0) {
      toast({
        title: 'No participants selected',
        description: 'Add at least one member to split this expense with.',
        variant: 'destructive',
      });
      return;
    }

    const percentages = splitWith.map((member) => parseFloat(member.percentage));
    if (percentages.some((percentage) => Number.isNaN(percentage) || percentage <= 0)) {
      toast({
        title: 'Invalid split percentages',
        description: 'Each participant must have a percentage greater than zero.',
        variant: 'destructive',
      });
      return;
    }

    const totalPercentage = percentages.reduce((sum, percentage) => sum + percentage, 0);
    if (Math.abs(totalPercentage - 100) > 0.01) {
      toast({
        title: 'Split percentages must total 100%',
        description: `Current total: ${totalPercentage.toFixed(2)}%. Adjust the percentages so they add up to 100%.`,
        variant: 'destructive',
      });
      return;
    }

    const expenseData = {
      amount: amountValue,
      description,
      groupId: group,
      splitWith: splitWith.map((member) => ({
        id: member.id,
        name: member.name,
        percentage: parseFloat(member.percentage),
      })),
      createdBy: user.id,
      createdByName:
        user.fullName ||
        user.primaryEmailAddress?.emailAddress ||
        user.username ||
        'Unknown user',
    };

    try {
      const result = await addExpense(expenseData);
      if (result.success) {
        toast({
          title: 'Expense Added! 🎉',
          description:
            'Your expense has been successfully recorded. Great job!',
        });

        // Reset form
        setAmount('');
        setDescription('');
        setSplitWith([]);
        setSelectedMemberId('');
        setHasManualSplitOverride(false);
      } else {
        throw new Error('Failed to add expense');
      }
    } catch (error: unknown) {
      console.error('Error adding expense:', error);
      toast({
        title: 'Uh-oh! 😟',
        description: "We couldn't add your expense. Let's give it another try!",
        variant: 'destructive',
      });
    }
  };

  if (!isUserLoaded || !isOrgListLoaded || !isOrgLoaded) {
    return <div>Loading...</div>;
  }

  const availableMembers = members.filter(
    (member) => member.id && !splitWith.some((selected) => selected.id === member.id)
  );

  const totalPercentage = splitWith.reduce((sum, member) => {
    const value = parseFloat(member.percentage);
    if (Number.isNaN(value)) {
      return sum;
    }
    return sum + value;
  }, 0);

  return (
    <div className="container mx-auto px-4 py-8 sm:px-6 lg:px-8 max-w-2xl">
      <h1 className="text-2xl font-bold mb-2">Add an expense</h1>
      <p className="text-gray-600 mb-6">
        Record your expenses and split them with your group.
      </p>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <Label
            htmlFor="amount"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Amount
          </Label>
          <Input
            id="amount"
            type="number"
            placeholder="₹0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            className="w-full"
          />
        </div>

        <div>
          <Label
            htmlFor="description"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Description
          </Label>
          <Input
            id="description"
            placeholder="What did you pay for?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            className="w-full"
          />
        </div>

        <div>
          <Label
            htmlFor="group"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Group
          </Label>
          {organizations.length > 0 ? (
            <Select onValueChange={handleGroupChange} value={group} required>
              <SelectTrigger id="group" className="w-full">
                <SelectValue placeholder="Select a group" />
              </SelectTrigger>
              <SelectContent>
                {organizations.map((org) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-sm text-gray-500">
              No groups available. Please create or join a group first.
            </p>
          )}
        </div>

        <div>
          <Label
            htmlFor="splitWith"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Split with
          </Label>
          {members.length > 0 ? (
            <>
              <Select
                value={selectedMemberId || undefined}
                onValueChange={(value) => {
                  setSelectedMemberId(value);
                  handleAddMember(value);
                }}
                disabled={!group || availableMembers.length === 0}
              >
                <SelectTrigger id="splitWith" className="w-full">
                  <SelectValue placeholder="Add a member to the split" />
                </SelectTrigger>
                <SelectContent>
                  {availableMembers.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.name || 'Member'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {availableMembers.length === 0 && splitWith.length > 0 && (
                <p className="text-sm text-gray-500 mt-2">
                  All group members have been added to this split.
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-gray-500">
              No members found in this group yet.
            </p>
          )}
          {splitWith.length > 0 ? (
            <div className="mt-4 space-y-3">
              {splitWith.map((member) => (
                <div key={member.id} className="flex items-center gap-3">
                  <span className="flex-1 text-sm font-medium">
                    {member.name || 'Member'}
                  </span>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      className="w-28"
                      value={member.percentage}
                      onChange={(e) =>
                        handlePercentageChange(member.id, e.target.value)
                      }
                      placeholder="0"
                    />
                    <span className="text-sm text-gray-500">%</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveMember(member.id)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <p
                className={`text-sm ${
                  Math.abs(totalPercentage - 100) < 0.01
                    ? 'text-green-600'
                    : 'text-red-500'
                }`}
              >
                Total percentage: {totalPercentage.toFixed(2)}%
              </p>
            </div>
          ) : (
            <p className="text-sm text-gray-500 mt-2">
              No participants added yet.
            </p>
          )}
        </div>

        <Button type="submit" className="w-full">
          Save Expense
        </Button>
      </form>
    </div>
  );
}
