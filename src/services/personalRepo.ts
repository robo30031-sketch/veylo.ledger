import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  makeDocId,
  OperationType,
} from '../lib/firebase';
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
import { nextRecurringDate } from '../utils/calculations';
import { todayIso } from '../utils/format';

const BASE = (uid: string) => `personalProfiles/${uid}`;

export async function getPersonalProfile(uid: string): Promise<PersonalProfile | null> {
  const path = BASE(uid);
  try {
    const snap = await getDoc(doc(db, 'personalProfiles', uid));
    return snap.exists() ? (snap.data() as PersonalProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePersonalProfile(
  uid: string,
  profile: Omit<PersonalProfile, 'ownerId' | 'createdAt' | 'updatedAt'>,
  isCreate: boolean
): Promise<void> {
  const path = BASE(uid);
  try {
    const ref = doc(db, 'personalProfiles', uid);
    if (isCreate) {
      await setDoc(ref, {
        ownerId: uid,
        displayName: profile.displayName.trim().slice(0, 120),
        language: profile.language,
        currency: profile.currency.slice(0, 10) || 'INR',
        preferSimpleMode: Boolean(profile.preferSimpleMode),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: profile.displayName.trim().slice(0, 120),
        language: profile.language,
        currency: profile.currency.slice(0, 10) || 'INR',
        preferSimpleMode: Boolean(profile.preferSimpleMode),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

async function listPersonalSub<T>(uid: string, sub: string, maxRows = 300): Promise<T[]> {
  const path = `${BASE(uid)}/${sub}`;
  try {
    const q = query(
      collection(db, 'personalProfiles', uid, sub),
      where('ownerId', '==', uid),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface PersonalWorkspaceSnapshot {
  transactions: PersonalTransaction[];
  budgets: PersonalBudget[];
  goals: PersonalGoal[];
  bills: PersonalBill[];
  recurring: PersonalRecurring[];
  orliMessages: OrliMessage[];
}

export async function loadPersonalWorkspace(uid: string): Promise<PersonalWorkspaceSnapshot> {
  const [transactions, budgets, goals, bills, recurring, orliMessages] = await Promise.all([
    listPersonalSub<PersonalTransaction>(uid, 'transactions', 300),
    listPersonalSub<PersonalBudget>(uid, 'budgets', 50),
    listPersonalSub<PersonalGoal>(uid, 'goals', 50),
    listPersonalSub<PersonalBill>(uid, 'bills', 100),
    listPersonalSub<PersonalRecurring>(uid, 'recurring', 100),
    listPersonalSub<OrliMessage>(uid, 'orliMessages', 100),
  ]);
  transactions.sort((a, b) => b.date.localeCompare(a.date));
  bills.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  recurring.sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
  orliMessages.sort((a, b) => {
    const ta = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
      ? (a.createdAt as { toMillis: () => number }).toMillis()
      : 0;
    const tb = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
      ? (b.createdAt as { toMillis: () => number }).toMillis()
      : 0;
    return ta - tb;
  });
  return { transactions, budgets, goals, bills, recurring, orliMessages };
}

export async function addPersonalTransaction(
  uid: string,
  entry: Omit<PersonalTransaction, 'id' | 'ownerId'>
): Promise<PersonalTransaction> {
  const id = makeDocId('ptx');
  const path = `${BASE(uid)}/transactions/${id}`;
  const payload: Record<string, unknown> = {
    ownerId: uid,
    type: entry.type,
    amount: Math.round(entry.amount * 100) / 100,
    category: entry.category.trim().slice(0, 60),
    description: entry.description.trim().slice(0, 200),
    date: entry.date,
    paymentMode: entry.paymentMode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (entry.linkedBillId) payload.linkedBillId = entry.linkedBillId;
  if (entry.linkedRecurringId) payload.linkedRecurringId = entry.linkedRecurringId;
  try {
    await setDoc(doc(db, 'personalProfiles', uid, 'transactions', id), payload);
    return { ...entry, id, ownerId: uid };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePersonalTransaction(
  uid: string,
  id: string,
  patch: Pick<PersonalTransaction, 'type' | 'amount' | 'category' | 'description' | 'date' | 'paymentMode'>
): Promise<void> {
  const path = `${BASE(uid)}/transactions/${id}`;
  try {
    await updateDoc(doc(db, 'personalProfiles', uid, 'transactions', id), {
      type: patch.type,
      amount: Math.round(patch.amount * 100) / 100,
      category: patch.category.trim().slice(0, 60),
      description: patch.description.trim().slice(0, 200),
      date: patch.date,
      paymentMode: patch.paymentMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePersonalTransaction(uid: string, id: string): Promise<void> {
  const path = `${BASE(uid)}/transactions/${id}`;
  try {
    await deleteDoc(doc(db, 'personalProfiles', uid, 'transactions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertPersonalBudget(
  uid: string,
  existingId: string | null,
  category: string,
  monthlyLimit: number
): Promise<PersonalBudget> {
  const id = existingId || makeDocId('pbud');
  const path = `${BASE(uid)}/budgets/${id}`;
  try {
    const ref = doc(db, 'personalProfiles', uid, 'budgets', id);
    if (existingId) {
      await updateDoc(ref, {
        category: category.trim().slice(0, 60),
        monthlyLimit: Math.round(monthlyLimit),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        category: category.trim().slice(0, 60),
        monthlyLimit: Math.round(monthlyLimit),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ownerId: uid, category: category.trim(), monthlyLimit: Math.round(monthlyLimit) };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deletePersonalBudget(uid: string, id: string): Promise<void> {
  const path = `${BASE(uid)}/budgets/${id}`;
  try {
    await deleteDoc(doc(db, 'personalProfiles', uid, 'budgets', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addPersonalGoal(
  uid: string,
  goal: { name: string; targetAmount: number; targetDate: string }
): Promise<PersonalGoal> {
  const id = makeDocId('pgol');
  const path = `${BASE(uid)}/goals/${id}`;
  try {
    await setDoc(doc(db, 'personalProfiles', uid, 'goals', id), {
      ownerId: uid,
      name: goal.name.trim().slice(0, 100),
      targetAmount: Math.round(goal.targetAmount),
      currentAmount: 0,
      targetDate: goal.targetDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      ownerId: uid,
      name: goal.name.trim(),
      targetAmount: Math.round(goal.targetAmount),
      currentAmount: 0,
      targetDate: goal.targetDate,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function contributePersonalGoal(
  uid: string,
  goal: PersonalGoal,
  amount: number
): Promise<void> {
  const path = `${BASE(uid)}/goals/${goal.id}`;
  try {
    await updateDoc(doc(db, 'personalProfiles', uid, 'goals', goal.id), {
      currentAmount: Math.round(goal.currentAmount + amount),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePersonalGoal(uid: string, id: string): Promise<void> {
  const path = `${BASE(uid)}/goals/${id}`;
  try {
    await deleteDoc(doc(db, 'personalProfiles', uid, 'goals', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addPersonalBill(
  uid: string,
  bill: { title: string; category: string; amount: number; dueDate: string }
): Promise<PersonalBill> {
  const id = makeDocId('pbil');
  const path = `${BASE(uid)}/bills/${id}`;
  try {
    await setDoc(doc(db, 'personalProfiles', uid, 'bills', id), {
      ownerId: uid,
      title: bill.title.trim().slice(0, 120),
      category: bill.category.trim().slice(0, 60),
      amount: Math.round(bill.amount),
      dueDate: bill.dueDate,
      status: 'upcoming',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      ownerId: uid,
      title: bill.title.trim(),
      category: bill.category.trim(),
      amount: Math.round(bill.amount),
      dueDate: bill.dueDate,
      status: 'upcoming',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// Atomic bill payment: creates ONE linked transaction and marks bill paid (never double-counts)
export async function markPersonalBillPaidAtomic(
  uid: string,
  bill: PersonalBill,
  paymentMode: PaymentModePersonal
): Promise<{ txId: string; date: string }> {
  if (bill.status === 'paid' && bill.paymentTxId) {
    throw new Error('This bill is already marked paid.');
  }
  const txId = makeDocId('ptx');
  const date = todayIso();
  const path = `${BASE(uid)}/bills/${bill.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'personalProfiles', uid, 'transactions', txId), {
      ownerId: uid,
      type: 'expense',
      amount: Math.round(bill.amount),
      category: bill.category,
      description: `Bill paid: ${bill.title}`.slice(0, 200),
      date,
      paymentMode,
      linkedBillId: bill.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'personalProfiles', uid, 'bills', bill.id), {
      status: 'paid',
      paymentTxId: txId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { txId, date };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function reversePersonalBillPaymentAtomic(
  uid: string,
  bill: PersonalBill
): Promise<void> {
  const path = `${BASE(uid)}/bills/${bill.id}`;
  try {
    const batch = writeBatch(db);
    if (bill.paymentTxId) {
      batch.delete(doc(db, 'personalProfiles', uid, 'transactions', bill.paymentTxId));
    }
    batch.update(doc(db, 'personalProfiles', uid, 'bills', bill.id), {
      status: 'upcoming',
      paymentTxId: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addPersonalRecurring(
  uid: string,
  rec: Omit<PersonalRecurring, 'id' | 'ownerId' | 'active'>
): Promise<PersonalRecurring> {
  const id = makeDocId('prec');
  const path = `${BASE(uid)}/recurring/${id}`;
  try {
    await setDoc(doc(db, 'personalProfiles', uid, 'recurring', id), {
      ownerId: uid,
      title: rec.title.trim().slice(0, 120),
      type: rec.type,
      amount: Math.round(rec.amount),
      category: rec.category.trim().slice(0, 60),
      frequency: rec.frequency,
      nextDueDate: rec.nextDueDate,
      paymentMode: rec.paymentMode,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...rec, id, ownerId: uid, active: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function togglePersonalRecurring(
  uid: string,
  id: string,
  active: boolean
): Promise<void> {
  const path = `${BASE(uid)}/recurring/${id}`;
  try {
    await updateDoc(doc(db, 'personalProfiles', uid, 'recurring', id), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Atomic confirmed posting of a recurring entry (advances nextDueDate)
export async function confirmPostRecurringAtomic(
  uid: string,
  rec: PersonalRecurring
): Promise<{ tx: PersonalTransaction; nextDueDate: string }> {
  const txId = makeDocId('ptx');
  const date = todayIso();
  const nextDue = nextRecurringDate(rec.nextDueDate || date, rec.frequency);
  const path = `${BASE(uid)}/recurring/${rec.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'personalProfiles', uid, 'transactions', txId), {
      ownerId: uid,
      type: rec.type,
      amount: Math.round(rec.amount),
      category: rec.category,
      description: `${rec.title} (${rec.frequency})`.slice(0, 200),
      date,
      paymentMode: rec.paymentMode,
      linkedRecurringId: rec.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'personalProfiles', uid, 'recurring', rec.id), {
      lastPostedDate: date,
      nextDueDate: nextDue,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      tx: {
        id: txId,
        ownerId: uid,
        type: rec.type,
        amount: Math.round(rec.amount),
        category: rec.category,
        description: `${rec.title} (${rec.frequency})`,
        date,
        paymentMode: rec.paymentMode,
        linkedRecurringId: rec.id,
      },
      nextDueDate: nextDue,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function savePersonalOrliMessage(
  uid: string,
  msg: { role: 'user' | 'assistant'; text: string; source?: 'gemini' | 'ledger-assistant' }
): Promise<OrliMessage> {
  const id = makeDocId('pom');
  const path = `${BASE(uid)}/orliMessages/${id}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      workspace: 'personal',
      role: msg.role,
      text: msg.text.slice(0, 4000),
      createdAt: serverTimestamp(),
    };
    if (msg.source) payload.source = msg.source;
    await setDoc(doc(db, 'personalProfiles', uid, 'orliMessages', id), payload);
    return { id, ownerId: uid, workspace: 'personal', role: msg.role, text: msg.text, source: msg.source };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePersonalWorkspaceAll(uid: string): Promise<void> {
  const subs = ['transactions', 'budgets', 'goals', 'bills', 'recurring', 'orliMessages'];
  const path = BASE(uid);
  try {
    const batch = writeBatch(db);
    for (const sub of subs) {
      const snap = await getDocs(
        query(collection(db, 'personalProfiles', uid, sub), where('ownerId', '==', uid), limit(300))
      );
      snap.docs.forEach((d) => batch.delete(d.ref));
    }
    batch.delete(doc(db, 'personalProfiles', uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
