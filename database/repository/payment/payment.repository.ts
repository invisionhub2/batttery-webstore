import { eq } from 'drizzle-orm';
import { getDb } from '../../client';
import { paymentTable } from '../../schema/payment.schema';
import { NewPayment, Payment } from '../../types';

export interface PaymentRepository {
  createPayment(payment: NewPayment): Promise<Payment[]>;
  getAllPayments(): Promise<Payment[]>;
  findById(id: string): Promise<Payment[]>;
  findByOrderId(orderId: string): Promise<Payment[]>;
  findByProviderReference(providerReference: string): Promise<Payment[]>;
  updatePaymentStatus(
    id: string,
    status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'CANCELLED'
  ): Promise<Payment[]>;
}

// Preserved repository for historical payment records in PostgreSQL (no silent in-memory fallback)
export const paymentRepository: PaymentRepository = {
  createPayment: async (payment) => {
    const db = getDb();
    return await db.insert(paymentTable).values(payment).returning();
  },

  getAllPayments: async () => {
    const db = getDb();
    return await db.select().from(paymentTable);
  },

  findById: async (id) => {
    const db = getDb();
    return await db.select().from(paymentTable).where(eq(paymentTable.id, id));
  },

  findByOrderId: async (orderId) => {
    const db = getDb();
    return await db.select().from(paymentTable).where(eq(paymentTable.orderId, orderId));
  },

  findByProviderReference: async (providerReference) => {
    const db = getDb();
    return await db
      .select()
      .from(paymentTable)
      .where(eq(paymentTable.providerReference, providerReference));
  },

  updatePaymentStatus: async (id, status) => {
    const db = getDb();
    return await db
      .update(paymentTable)
      .set({ status, updatedAt: new Date() })
      .where(eq(paymentTable.id, id))
      .returning();
  },
};
