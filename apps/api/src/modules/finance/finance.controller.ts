import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { LedgerStatus, NotificationCategory, PaymentStatus } from '@prisma/client';
import * as crypto from 'crypto';
import { AuthUser, PERMISSIONS } from '@schoolos/types';
import { AuditService } from '../../common/audit.service';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { NotificationDispatcherService } from '../../common/notifications.service';
import { PrismaService } from '../../common/prisma.service';
import { RelationshipService } from '../../common/relationship.service';

@ApiTags('Accounts, Fees, Payments & Reconciliation')
@ApiBearerAuth()
@Controller('finance')
export class FinanceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly rel: RelationshipService,
    private readonly notifications: NotificationDispatcherService,
  ) {}

  private webhookSecret() {
    return process.env.PAYMENT_WEBHOOK_SECRET || 'schoolos_test_razorpay_hmac_secret_2026';
  }

  private signOrder(orderId: string, refId: string) {
    return crypto.createHmac('sha256', this.webhookSecret()).update(`${orderId}|${refId}`).digest('hex');
  }

  @Get('fee-structures')
  @RequirePermissions(PERMISSIONS.FEES_READ)
  async listStructures(@CurrentUser() user: AuthUser) {
    return this.prisma.feeStructure.findMany({
      where: { institutionId: user.institutionId },
      include: { schoolClass: true, academicYear: true, components: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('fee-structures')
  @RequirePermissions(PERMISSIONS.FEES_WRITE)
  async createStructure(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.prisma.feeStructure.create({
      data: {
        institutionId: user.institutionId,
        academicYearId: body.academicYearId,
        classId: body.classId,
        name: body.name,
        description: body.description || null,
        components: {
          create: (body.components || []).map((c: any) => ({
            headType: c.headType || 'TUITION',
            name: c.name,
            amount: Number(c.amount),
            instalmentNo: Number(c.instalmentNo || 1),
            dueDate: c.dueDate ? new Date(c.dueDate) : null,
            isOptional: Boolean(c.isOptional),
          })),
        },
      },
      include: { components: true },
    });
  }

  @Get('ledgers')
  async listLedgers(
    @CurrentUser() user: AuthUser,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
  ) {
    const where: any = { institutionId: user.institutionId };
    if (studentId) {
      await this.rel.assertCanAccessStudent(user, studentId);
      where.studentId = studentId;
    } else if (user.roles.includes('PARENT')) {
      where.studentId = { in: await this.rel.getLinkedStudentIds(user) };
    } else if (user.roles.includes('STUDENT') && user.studentId) {
      where.studentId = user.studentId;
    } else if (!this.rel.isPrivilegedStaff(user)) {
      where.studentId = '__none__';
    }
    if (status) where.status = status;

    return this.prisma.studentFeeLedger.findMany({
      where,
      include: {
        student: { select: { id: true, fullName: true, admissionNo: true } },
        academicYear: true,
        payments: {
          include: { receipt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  @Post('ledgers/demand')
  @RequirePermissions(PERMISSIONS.FEES_WRITE)
  async generateDemand(@CurrentUser() user: AuthUser, @Body() body: any) {
    const baseAmount = Number(body.baseAmount);
    const discountAmount = Number(body.discountAmount || 0);
    const lateFeeAmount = Number(body.lateFeeAmount || 0);
    if (baseAmount <= 0) throw new BadRequestException('baseAmount must be positive');
    const totalAmount = Math.max(0, baseAmount - discountAmount + lateFeeAmount);
    const count = await this.prisma.studentFeeLedger.count({ where: { institutionId: user.institutionId } });
    const demandCode = body.demandCode || `FEE-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

    const ledger = await this.prisma.studentFeeLedger.create({
      data: {
        institutionId: user.institutionId,
        academicYearId: body.academicYearId,
        studentId: body.studentId,
        feeStructureId: body.feeStructureId || null,
        demandCode,
        title: body.title,
        instalmentNo: Number(body.instalmentNo || 1),
        baseAmount,
        discountAmount,
        lateFeeAmount,
        totalAmount,
        paidAmount: 0,
        dueDate: new Date(body.dueDate),
        status: 'PENDING',
        notes: body.notes || null,
      },
    });

    await this.notifications.notifyStudentGuardians(user.institutionId, ledger.studentId, {
      category: NotificationCategory.ALERT,
      eventKey: 'FEE_DUE',
      dedupKey: `fee-due:${ledger.id}`,
      title: `Fee Demand Generated: ${ledger.title}`,
      body: `Amount payable: INR ${Number(ledger.totalAmount).toLocaleString('en-IN')} (Due ${ledger.dueDate.toISOString().slice(0, 10)}).`,
      linkUrl: '/parent?tab=fees',
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'FEE_DEMAND_CREATED',
      entityType: 'StudentFeeLedger',
      entityId: ledger.id,
      metadata: { demandCode: ledger.demandCode, totalAmount },
    });
    return ledger;
  }

  @Post('payments/initiate')
  async initiatePayment(@CurrentUser() user: AuthUser, @Body() body: any) {
    const ledger = await this.prisma.studentFeeLedger.findFirst({
      where: { id: body.ledgerId, institutionId: user.institutionId },
      include: { student: true },
    });
    if (!ledger) throw new NotFoundException('Fee ledger not found');
    await this.rel.assertCanAccessStudent(user, ledger.studentId);

    const remaining = Number(ledger.totalAmount) - Number(ledger.paidAmount);
    if (remaining <= 0) throw new BadRequestException('This fee demand is already fully paid');
    const amount = body.amount ? Math.min(remaining, Number(body.amount)) : remaining;
    if (amount <= 0) throw new BadRequestException('Invalid payment amount');

    const idempotencyKey = body.idempotencyKey || `IDEMP-${ledger.id}-${crypto.randomBytes(6).toString('hex')}`;
    const existing = await this.prisma.payment.findUnique({ where: { idempotencyKey } });
    if (existing) {
      return {
        payment: existing,
        idempotentReplay: true,
        orderId: existing.providerOrderId,
        mode: process.env.PAYMENT_MODE || 'TEST_MODE',
      };
    }

    const orderId = `order_test_${crypto.randomBytes(8).toString('hex')}`;
    const payment = await this.prisma.payment.create({
      data: {
        institutionId: user.institutionId,
        studentId: ledger.studentId,
        ledgerId: ledger.id,
        idempotencyKey,
        provider: 'TEST_RAZORPAY',
        providerOrderId: orderId,
        method: body.method || 'UPI',
        amount,
        status: PaymentStatus.PENDING,
        paidByUserId: user.id,
        transactions: {
          create: {
            eventType: 'INITIATED',
            payloadJson: { orderId, amount, mode: 'TEST_MODE' },
            signatureOk: false,
          },
        },
      },
    });

    // For TEST_MODE dev verification, provide a signed callback token so the test UI/test harness can verify HMAC server-side.
    const testPaymentRef = `pay_test_${crypto.randomBytes(6).toString('hex')}`;
    const testSignature =
      (process.env.PAYMENT_MODE || 'TEST_MODE') === 'TEST_MODE'
        ? this.signOrder(orderId, testPaymentRef)
        : undefined;

    return {
      payment,
      orderId,
      mode: process.env.PAYMENT_MODE || 'TEST_MODE',
      testPaymentRef,
      testSignature,
    };
  }

  @Post('payments/verify')
  async verifyPayment(@CurrentUser() user: AuthUser, @Body() body: any) {
    const { paymentId, orderId, providerRef, signature } = body;
    const payment = await this.prisma.payment.findFirst({
      where: {
        id: paymentId,
        institutionId: user.institutionId,
      },
      include: { ledger: true, student: true, receipt: true },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    await this.rel.assertCanAccessStudent(user, payment.studentId);

    // Idempotent replay protection
    if (payment.status === PaymentStatus.SUCCESS && payment.receipt) {
      return { payment, receipt: payment.receipt, idempotentReplay: true };
    }

    const expected = this.signOrder(orderId || payment.providerOrderId || '', providerRef || '');
    const sigValid =
      typeof signature === 'string' &&
      signature.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));

    if (!sigValid) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.FAILED,
          failureReason: 'Invalid gateway HMAC signature',
          transactions: {
            create: { eventType: 'FAILED', payloadJson: { orderId, providerRef }, signatureOk: false },
          },
        },
      });
      throw new BadRequestException('Payment signature verification failed');
    }

    const res = await this.prisma.$transaction(async (tx) => {
      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          providerRef,
          status: PaymentStatus.SUCCESS,
          isReconciled: true,
          reconciledAt: new Date(),
          transactions: {
            create: { eventType: 'CALLBACK_VERIFIED', payloadJson: { orderId, providerRef }, signatureOk: true },
          },
        },
      });

      const newPaid = Number(payment.ledger.paidAmount) + Number(payment.amount);
      const total = Number(payment.ledger.totalAmount);
      const ledgerStatus: LedgerStatus = newPaid >= total ? 'PAID' : 'PARTIAL';
      await tx.studentFeeLedger.update({
        where: { id: payment.ledgerId },
        data: { paidAmount: newPaid, status: ledgerStatus },
      });

      const rCount = await tx.receipt.count({ where: { institutionId: user.institutionId } });
      const receiptNumber = `RCP-${new Date().getFullYear()}-${String(rCount + 1).padStart(5, '0')}`;
      const inst = await tx.institution.findUnique({ where: { id: user.institutionId } });

      const receipt = await tx.receipt.create({
        data: {
          institutionId: user.institutionId,
          paymentId: payment.id,
          receiptNumber,
          snapshotJson: {
            institutionName: inst?.name,
            institutionAddress: inst?.address,
            studentName: payment.student.fullName,
            admissionNo: payment.student.admissionNo,
            demandCode: payment.ledger.demandCode,
            feeTitle: payment.ledger.title,
            amountPaid: Number(payment.amount),
            currency: 'INR',
            providerRef,
            method: payment.method,
            mode: 'TEST_MODE',
          },
        },
      });

      return { payment: updatedPayment, receipt, ledgerStatus };
    });

    await this.notifications.notifyStudentGuardians(user.institutionId, payment.studentId, {
      category: NotificationCategory.SUCCESS,
      eventKey: 'PAYMENT_CONFIRMED',
      dedupKey: `pay-ok:${payment.id}`,
      title: `Payment Received — Receipt ${res.receipt.receiptNumber}`,
      body: `INR ${Number(payment.amount).toLocaleString('en-IN')} confirmed for ${payment.ledger.title}.`,
      linkUrl: '/parent?tab=fees',
    });

    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'PAYMENT_VERIFIED_AND_RECEIPTED',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { receiptNumber: res.receipt.receiptNumber, amount: Number(payment.amount), providerRef },
    });

    return res;
  }

  @Get('payments')
  @RequirePermissions(PERMISSIONS.FEES_READ)
  async listPayments(@CurrentUser() user: AuthUser) {
    return this.prisma.payment.findMany({
      where: { institutionId: user.institutionId },
      include: {
        student: { select: { id: true, fullName: true, admissionNo: true } },
        ledger: { select: { id: true, demandCode: true, title: true } },
        receipt: true,
        refunds: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  @Get('receipts')
  async listReceipts(@CurrentUser() user: AuthUser, @Query('studentId') studentId?: string) {
    const where: any = { institutionId: user.institutionId };
    if (studentId) {
      await this.rel.assertCanAccessStudent(user, studentId);
      where.payment = { studentId };
    } else if (user.roles.includes('PARENT')) {
      where.payment = { studentId: { in: await this.rel.getLinkedStudentIds(user) } };
    } else if (user.roles.includes('STUDENT') && user.studentId) {
      where.payment = { studentId: user.studentId };
    } else if (!this.rel.isPrivilegedStaff(user)) {
      where.payment = { studentId: '__none__' };
    }
    return this.prisma.receipt.findMany({
      where,
      include: { payment: { include: { student: { select: { fullName: true, admissionNo: true } }, ledger: true } } },
      orderBy: { issuedAt: 'desc' },
    });
  }

  @Patch('payments/:id/reconcile')
  @RequirePermissions(PERMISSIONS.PAYMENTS_RECONCILE)
  async reconcilePayment(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const payment = await this.prisma.payment.update({
      where: { id },
      data: {
        isReconciled: true,
        reconciledAt: new Date(),
        reconciledById: user.id,
        transactions: { create: { eventType: 'RECONCILED', signatureOk: true } },
      },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'PAYMENT_RECONCILED',
      entityType: 'Payment',
      entityId: id,
    });
    return payment;
  }

  @Post('refunds')
  @RequirePermissions(PERMISSIONS.REFUNDS_APPROVE)
  async createRefund(@CurrentUser() user: AuthUser, @Body() body: any) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: body.paymentId, institutionId: user.institutionId, status: 'SUCCESS' },
    });
    if (!payment) throw new NotFoundException('Completed payment not found');
    const amount = Number(body.amount);
    if (amount <= 0 || amount > Number(payment.amount)) {
      throw new BadRequestException('Invalid refund amount');
    }
    const refund = await this.prisma.refund.create({
      data: {
        institutionId: user.institutionId,
        paymentId: payment.id,
        amount,
        reason: body.reason,
        status: 'PROCESSED',
        requestedById: user.id,
        approvedById: user.id,
        processedAt: new Date(),
        referenceCode: `RFD-${Date.now()}`,
      },
    });
    await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: amount >= Number(payment.amount) ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
        transactions: { create: { eventType: 'REFUNDED', payloadJson: { amount, reason: body.reason }, signatureOk: true } },
      },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'REFUND_PROCESSED',
      entityType: 'Refund',
      entityId: refund.id,
      metadata: { paymentId: payment.id, amount },
    });
    return refund;
  }

  @Get('summary')
  @RequirePermissions(PERMISSIONS.FEES_READ)
  async financialSummary(@CurrentUser() user: AuthUser) {
    const [ledgers, payments] = await Promise.all([
      this.prisma.studentFeeLedger.findMany({ where: { institutionId: user.institutionId } }),
      this.prisma.payment.findMany({ where: { institutionId: user.institutionId, status: 'SUCCESS' } }),
    ]);
    const totalBilled = ledgers.reduce((s, l) => s + Number(l.totalAmount), 0);
    const totalCollected = ledgers.reduce((s, l) => s + Number(l.paidAmount), 0);
    const outstanding = Math.max(0, totalBilled - totalCollected);
    const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 1000) / 10 : 0;
    const unreconciledCount = payments.filter((p) => !p.isReconciled).length;
    return {
      totalBilled,
      totalCollected,
      outstanding,
      collectionRate,
      paidCount: ledgers.filter((l) => l.status === 'PAID').length,
      pendingCount: ledgers.filter((l) => l.status !== 'PAID').length,
      unreconciledCount,
    };
  }
}
