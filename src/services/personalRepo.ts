import { apiFetch, makeDocId } from '../lib/authClient';
import {
  OrliMessage,
  PaymentModePersonal,
  PersonalBill,
  PersonalBudget,
  PersonalGoal,
  PersonalProfile,
  PersonalRecurring,
  PersonalTransaction,
} from '../types/models';

export interface PersonalWorkspaceSnapshot {
  transactions: PersonalTransaction[];
  budgets: PersonalBudget[];
  goals: PersonalGoal[];
  bills: PersonalBill[];
  recurring: PersonalRecurring[];
  orliMessages: OrliMessage[];
}

export async function getPersonalProfile(_uid: string): Promise<PersonalProfile | null> {
  const res = await apiFetch<{ profile: PersonalProfile | null }>('/api/personal/profile');
  return res.profile ?? null;
}

export async function savePersonalProfile(
  _uid: string,
  profile: Omit<PersonalProfile, 'ownerId' | 'createdAt' | 'updatedAt'>,
  _isCreate: boolean
): Promise<void> {
  await apiFetch('/api/personal/profile', {
    method: 'PUT',
    body: JSON.stringify({
      displayName: profile.displayName.trim().slice(0, 120),
      language: profile.language,
      currency: profile.currency.slice(0, 10) || 'INR',
      preferSimpleMode: Boolean(profile.preferSimpleMode),
    }),
  });
}

export async function loadPersonalWorkspace(_uid: string): Promise<PersonalWorkspaceSnapshot> {
  return apiFetch<PersonalWorkspaceSnapshot>('/api/personal/workspace');
}

export async function addPersonalTransaction(
  uid: string,
  entry: Omit<PersonalTransaction, 'id' | 'ownerId'>
): Promise<PersonalTransaction> {
  const id = makeDocId('ptx');
  const payload: Record<string, unknown> = {
    id,
    type: entry.type,
    amount: Math.round(entry.amount * 100) / 100,
    category: entry.category.trim().slice(0, 60),
    description: entry.description.trim().slice(0, 200),
    date: entry.date,
    paymentMode: entry.paymentMode,
  };
  if (entry.linkedBillId) payload.linkedBillId = entry.linkedBillId;
  if (entry.linkedRecurringId) payload.linkedRecurringId = entry.linkedRecurringId;
  await apiFetch('/api/personal/c/transactions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return { ...entry, id, ownerId: uid };
}

export async function updatePersonalTransaction(
  _uid: string,
  id: string,
  patch: Pick<PersonalTransaction, 'type' | 'amount' | 'category' | 'description' | 'date' | 'paymentMode'>
): Promise<void> {
  await apiFetch(`/api/personal/c/transactions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      type: patch.type,
      amount: Math.round(patch.amount * 100) / 100,
      category: patch.category.trim().slice(0, 60),
      description: patch.description.trim().slice(0, 200),
      date: patch.date,
      paymentMode: patch.paymentMode,
    }),
  });
}

export async function deletePersonalTransaction(_uid: string, id: string): Promise<void> {
  await apiFetch(`/api/personal/c/transactions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function upsertPersonalBudget(
  uid: string,
  existingId: string | null,
  category: string,
  monthlyLimit: number
): Promise<PersonalBudget> {
  const cleanCategory = category.trim().slice(0, 60);
  const rounded = Math.round(monthlyLimit);
  if (existingId) {
    await apiFetch(`/api/personal/c/budgets/${encodeURIComponent(existingId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ category: cleanCategory, monthlyLimit: rounded }),
    });
    return { id: existingId, ownerId: uid, category: cleanCategory, monthlyLimit: rounded };
  }
  const id = makeDocId('pbud');
  await apiFetch('/api/personal/c/budgets', {
    method: 'POST',
    body: JSON.stringify({ id, category: cleanCategory, monthlyLimit: rounded }),
  });
  return { id, ownerId: uid, category: cleanCategory, monthlyLimit: rounded };
}

export async function deletePersonalBudget(_uid: string, id: string): Promise<void> {
  await apiFetch(`/api/personal/c/budgets/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function addPersonalGoal(
  uid: string,
  goal: { name: string; targetAmount: number; targetDate: string }
): Promise<PersonalGoal> {
  const id = makeDocId('pgol');
  const cleanName = goal.name.trim().slice(0, 100);
  const targetAmount = Math.round(goal.targetAmount);
  await apiFetch('/api/personal/c/goals', {
    method: 'POST',
    body: JSON.stringify({
      id,
      name: cleanName,
      targetAmount,
      currentAmount: 0,
      targetDate: goal.targetDate,
    }),
  });
  return {
    id,
    ownerId: uid,
    name: cleanName,
    targetAmount,
    currentAmount: 0,
    targetDate: goal.targetDate,
  };
}

export async function contributePersonalGoal(
  _uid: string,
  goal: PersonalGoal,
  amount: number
): Promise<void> {
  await apiFetch(`/api/personal/c/goals/${encodeURIComponent(goal.id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ currentAmount: Math.round(goal.currentAmount + amount) }),
  });
}

export async function deletePersonalGoal(_uid: string, id: string): Promise<void> {
  await apiFetch(`/api/personal/c/goals/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function addPersonalBill(
  uid: string,
  bill: { title: string; category: string; amount: number; dueDate: string }
): Promise<PersonalBill> {
  const id = makeDocId('pbil');
  const title = bill.title.trim().slice(0, 120);
  const category = bill.category.trim().slice(0, 60);
  const amount = Math.round(bill.amount);
  await apiFetch('/api/personal/c/bills', {
    method: 'POST',
    body: JSON.stringify({
      id,
      title,
      category,
      amount,
      dueDate: bill.dueDate,
      status: 'upcoming',
    }),
  });
  return {
    id,
    ownerId: uid,
    title,
    category,
    amount,
    dueDate: bill.dueDate,
    status: 'upcoming',
  };
}

export async function markPersonalBillPaidAtomic(
  _uid: string,
  bill: PersonalBill,
  paymentMode: PaymentModePersonal
): Promise<{ txId: string; date: string }> {
  return apiFetch<{ txId: string; date: string }>(
    `/api/personal/bills/${encodeURIComponent(bill.id)}/pay`,
    {
      method: 'POST',
      body: JSON.stringify({ paymentMode }),
    }
  );
}

export async function reversePersonalBillPaymentAtomic(
  _uid: string,
  bill: PersonalBill
): Promise<void> {
  await apiFetch(`/api/personal/bills/${encodeURIComponent(bill.id)}/reverse`, {
    method: 'POST',
  });
}

export async function addPersonalRecurring(
  uid: string,
  rec: Omit<PersonalRecurring, 'id' | 'ownerId' | 'active'>
): Promise<PersonalRecurring> {
  const id = makeDocId('prec');
  await apiFetch('/api/personal/c/recurring', {
    method: 'POST',
    body: JSON.stringify({
      id,
      title: rec.title.trim().slice(0, 120),
      type: rec.type,
      amount: Math.round(rec.amount),
      category: rec.category.trim().slice(0, 60),
      frequency: rec.frequency,
      nextDueDate: rec.nextDueDate,
      paymentMode: rec.paymentMode,
      active: true,
    }),
  });
  return { ...rec, id, ownerId: uid, active: true };
}

export async function togglePersonalRecurring(
  _uid: string,
  id: string,
  active: boolean
): Promise<void> {
  await apiFetch(`/api/personal/c/recurring/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ active }),
  });
}

export async function confirmPostRecurringAtomic(
  _uid: string,
  rec: PersonalRecurring
): Promise<{ tx: PersonalTransaction; nextDueDate: string }> {
  return apiFetch<{ tx: PersonalTransaction; nextDueDate: string }>(
    `/api/personal/recurring/${encodeURIComponent(rec.id)}/post`,
    { method: 'POST' }
  );
}

export async function savePersonalOrliMessage(
  uid: string,
  msg: { role: 'user' | 'assistant'; text: string; source?: 'groq' | 'ledger-assistant' }
): Promise<OrliMessage> {
  const id = makeDocId('pom');
  const payload: Record<string, unknown> = {
    id,
    workspace: 'personal',
    role: msg.role,
    text: msg.text.slice(0, 4000),
  };
  if (msg.source) payload.source = msg.source;
  await apiFetch('/api/personal/c/orliMessages', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return { id, ownerId: uid, workspace: 'personal', role: msg.role, text: msg.text, source: msg.source };
}

export async function deletePersonalWorkspaceAll(_uid: string): Promise<void> {
  await apiFetch('/api/personal/workspace', { method: 'DELETE' });
}
