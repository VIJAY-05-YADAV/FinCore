
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from './db';
import { auth, allow, signToken } from './auth';

export const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000'
}));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 60000, max: 120 }));

// Health
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'fincore-api' });
});

// Register
app.post('/api/auth/register', async (req, res) => {
  const s = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    name: z.string().min(2).optional()
  }).safeParse(req.body);

  if (!s.success) {
    return res.status(400).json({
      error: 'Invalid registration data',
      details: s.error.flatten()
    });
  }

  try {
    const user = await prisma.user.create({
      data: {
        email: s.data.email.toLowerCase(),
        passwordHash: await bcrypt.hash(s.data.password, 12),
        role: 'CUSTOMER',
        wallets: {
          create: { currency: 'INR', balance: 10000 }
        }
      }
    });

    return res.status(201).json({
      token: signToken({ id: user.id, role: user.role }),
      user: { id: user.id, email: user.email, role: user.role }
    });
  } catch {
    return res.status(409).json({ error: 'Email already registered' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const s = z.object({
    email: z.string().email(),
    password: z.string()
  }).safeParse(req.body);

  if (!s.success) {
    return res.status(400).json({ error: 'Invalid login data' });
  }

  const user = await prisma.user.findUnique({
    where: { email: s.data.email.toLowerCase() }
  });

  if (!user || !await bcrypt.compare(s.data.password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  return res.json({
    token: signToken({ id: user.id, role: user.role }),
    user: { id: user.id, email: user.email, role: user.role }
  });
});

// Current user
app.get('/api/me', auth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      email: true,
      role: true,
      createdAt: true
    }
  });

  return res.json(user);
});

// Wallets
app.get('/api/wallets', auth, async (req, res) => {
  const wallets = await prisma.wallet.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'asc' }
  });

  return res.json(wallets);
});

// ADD MONEY: Deposit history
app.get('/api/deposits', auth, async (req, res) => {
  const deposits = await prisma.deposit.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    take: 100
  });

  return res.json(deposits);
});

// ADD MONEY: Demo deposit
app.post('/api/deposits', auth, async (req, res) => {
  const s = z.object({
    amount: z.number().positive().max(1000000),
    currency: z.string().length(3).default('INR')
  }).safeParse(req.body);

  if (!s.success) {
    return res.status(400).json({
      error: 'Invalid deposit amount',
      details: s.error.flatten()
    });
  }

  if (s.data.currency !== 'INR') {
    return res.status(400).json({
      error: 'Only INR deposits are supported'
    });
  }

  const key = req.header('Idempotency-Key');

  if (!key || key.length < 8 || key.length > 128) {
    return res.status(400).json({
      error: 'Idempotency-Key header is required'
    });
  }

  const existing = await prisma.deposit.findUnique({
    where: { reference: key }
  });

  if (existing) {
    if (existing.userId !== req.user!.id) {
      return res.status(409).json({
        error: 'Reference already used'
      });
    }

    return res.json({
      message: 'Deposit already processed',
      deposit: existing
    });
  }

  try {
    const result = await prisma.$transaction(async (db) => {
      const wallet = await db.wallet.findFirst({
        where: {
          userId: req.user!.id,
          currency: 'INR'
        }
      });

      if (!wallet) {
        throw new Error('WALLET_NOT_FOUND');
      }

      const updatedWallet = await db.wallet.update({
        where: { id: wallet.id },
        data: {
          balance: { increment: s.data.amount }
        }
      });

      const deposit = await db.deposit.create({
        data: {
          walletId: wallet.id,
          userId: req.user!.id,
          amount: s.data.amount,
          currency: 'INR',
          reference: key,
          status: 'COMPLETED'
        }
      });

      await db.auditLog.create({
        data: {
          userId: req.user!.id,
          action: 'DEMO_DEPOSIT_COMPLETED',
          entityId: deposit.id,
          metadata: {
            amount: s.data.amount,
            currency: 'INR'
          }
        }
      });

      return {
        deposit,
        wallet: updatedWallet
      };
    });

    return res.status(201).json({
      message: 'Demo money added successfully',
      ...result
    });
  } catch (error: any) {
    if (error.message === 'WALLET_NOT_FOUND') {
      return res.status(404).json({
        error: 'INR wallet not found'
      });
    }

    if (error.code === 'P2002') {
      return res.status(409).json({
        error: 'Deposit reference already used'
      });
    }

    console.error(error);

    return res.status(500).json({
      error: 'Deposit failed'
    });
  }
});

// Beneficiaries
app.get('/api/beneficiaries', auth, async (req, res) => {
  const beneficiaries = await prisma.beneficiary.findMany({
    where: { userId: req.user!.id }
  });

  return res.json(beneficiaries);
});

// Demo recipient
app.get('/api/demo/recipient', auth, async (_req, res) => {
  const user = await prisma.user.findUnique({
    where: { email: 'friend@fincore.local' },
    include: { wallets: true }
  });

  return res.json({
    email: user?.email,
    walletId: user?.wallets[0]?.id || null,
    note: 'Synthetic demo recipient only'
  });
});

// Create beneficiary
app.post('/api/beneficiaries', auth, async (req, res) => {
  const s = z.object({
    name: z.string().min(2),
    accountRef: z.string().min(4).max(64)
  }).safeParse(req.body);

  if (!s.success) {
    return res.status(400).json({
      error: 'Invalid beneficiary',
      details: s.error.flatten()
    });
  }

  const beneficiary = await prisma.beneficiary.create({
    data: {
      ...s.data,
      userId: req.user!.id
    }
  });

  return res.status(201).json(beneficiary);
});

// Transfer history
app.get('/api/transfers', auth, async (req, res) => {
  const wallets = await prisma.wallet.findMany({
    where: { userId: req.user!.id },
    select: { id: true }
  });

  const transfers = await prisma.transfer.findMany({
    where: {
      OR: [
        { fromWalletId: { in: wallets.map(w => w.id) } },
        { toWalletId: { in: wallets.map(w => w.id) } }
      ]
    },
    include: { entries: true },
    orderBy: { createdAt: 'desc' },
    take: 100
  });

  return res.json(transfers);
});

// Send money
app.post('/api/transfers', auth, async (req, res) => {
  const s = z.object({
    toWalletId: z.string().min(1),
    amount: z.number().positive().max(1000000),
    currency: z.string().length(3).default('INR')
  }).safeParse(req.body);

  if (!s.success) {
    return res.status(400).json({
      error: 'Invalid transfer request',
      details: s.error.flatten()
    });
  }

  const key = req.header('Idempotency-Key');

  if (!key || key.length < 8) {
    return res.status(400).json({
      error: 'Idempotency-Key header (min 8 chars) is required'
    });
  }

  const existing = await prisma.transfer.findUnique({
    where: { idempotencyKey: key },
    include: { entries: true }
  });

  if (existing) {
    return res.json(existing);
  }

  try {
    const from = await prisma.wallet.findFirst({
      where: {
        userId: req.user!.id,
        currency: s.data.currency
      }
    });

    if (!from) {
      return res.status(404).json({ error: 'Source wallet not found' });
    }

    if (from.id === s.data.toWalletId) {
      return res.status(400).json({
        error: 'Cannot transfer to the same wallet'
      });
    }

    const tx = await prisma.$transaction(async (db) => {
      const to = await db.wallet.findUnique({
        where: { id: s.data.toWalletId }
      });

      if (!to || to.currency !== s.data.currency) {
        throw new Error('DESTINATION_NOT_FOUND');
      }

      const debit = await db.wallet.updateMany({
        where: {
          id: from.id,
          balance: { gte: s.data.amount }
        },
        data: {
          balance: { decrement: s.data.amount }
        }
      });

      if (debit.count !== 1) {
        throw new Error('INSUFFICIENT_FUNDS');
      }

      await db.wallet.update({
        where: { id: to.id },
        data: {
          balance: { increment: s.data.amount }
        }
      });

      const transfer = await db.transfer.create({
        data: {
          fromWalletId: from.id,
          toWalletId: to.id,
          amount: s.data.amount,
          currency: s.data.currency,
          idempotencyKey: key,
          status: 'COMPLETED'
        }
      });

      await db.ledgerEntry.createMany({
        data: [
          {
            walletId: from.id,
            transferId: transfer.id,
            amount: -s.data.amount
          },
          {
            walletId: to.id,
            transferId: transfer.id,
            amount: s.data.amount
          }
        ]
      });

      await db.auditLog.create({
        data: {
          userId: req.user!.id,
          action: 'TRANSFER_COMPLETED',
          entityId: transfer.id,
          metadata: {
            amount: s.data.amount,
            currency: s.data.currency
          }
        }
      });

      return transfer;
    });

    return res.status(201).json(tx);
  } catch (error: any) {
    if (error.message === 'INSUFFICIENT_FUNDS') {
      return res.status(422).json({ error: 'Insufficient funds' });
    }

    if (error.message === 'DESTINATION_NOT_FOUND') {
      return res.status(404).json({
        error: 'Destination wallet not found'
      });
    }

    if (error.code === 'P2002') {
      const transfer = await prisma.transfer.findUnique({
        where: { idempotencyKey: key }
      });

      return res.json(transfer);
    }

    console.error(error);

    return res.status(500).json({
      error: 'Transfer could not be completed'
    });
  }
});

// Statements
app.get('/api/statements', auth, async (req, res) => {
  const wallets = await prisma.wallet.findMany({
    where: { userId: req.user!.id },
    select: { id: true }
  });

  const entries = await prisma.ledgerEntry.findMany({
    where: {
      walletId: { in: wallets.map(w => w.id) }
    },
    include: { transfer: true },
    orderBy: { createdAt: 'desc' },
    take: 200
  });

  return res.json(entries);
});

// Disputes
app.post('/api/disputes', auth, async (req, res) => {
  const s = z.object({
    transferId: z.string(),
    reason: z.string().min(5).max(500)
  }).safeParse(req.body);

  if (!s.success) {
    return res.status(400).json({ error: 'Invalid dispute' });
  }

  const transfer = await prisma.transfer.findUnique({
    where: { id: s.data.transferId }
  });

  if (!transfer) {
    return res.status(404).json({ error: 'Transfer not found' });
  }

  const own = await prisma.wallet.findFirst({
    where: {
      id: transfer.fromWalletId,
      userId: req.user!.id
    }
  });

  if (!own) {
    return res.status(403).json({
      error: 'Not allowed to dispute this transfer'
    });
  }

  const dispute = await prisma.dispute.create({
    data: {
      ...s.data,
      userId: req.user!.id
    }
  });

  return res.status(201).json(dispute);
});

// Operations alerts
app.get(
  '/api/operations/alerts',
  auth,
  allow('OPERATIONS_ANALYST', 'FINANCE_ADMIN', 'PLATFORM_ADMIN', 'SUPPORT_AGENT'),
  async (_req, res) => {
    const recent = await prisma.transfer.findMany({
      where: {
        createdAt: {
          gte: new Date(Date.now() - 3600000)
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 100
    });

    return res.json({
      windowMinutes: 60,
      highValue: recent.filter(t => Number(t.amount) >= 50000),
      count: recent.length
    });
  }
);

// Simulated webhook
app.post('/api/webhooks/simulated', async (req, res) => {
  const secret = process.env.WEBHOOK_SECRET || 'local-webhook-secret';

  if (req.header('x-webhook-secret') !== secret) {
    return res.status(401).json({
      error: 'Invalid webhook signature'
    });
  }

  const s = z.object({
    eventId: z.string().min(4),
    type: z.string(),
    payload: z.record(z.any())
  }).safeParse(req.body);

  if (!s.success) {
    return res.status(400).json({
      error: 'Invalid webhook payload'
    });
  }

  try {
    const event = await prisma.paymentEvent.create({
      data: {
        providerEventId: s.data.eventId,
        eventType: s.data.type,
        payload: s.data.payload
      }
    });

    return res.status(202).json({
      accepted: true,
      id: event.id
    });
  } catch {
    return res.json({
      accepted: true,
      duplicate: true
    });
  }
});

// Admin audit
app.get(
  '/api/admin/audit',
  auth,
  allow('FINANCE_ADMIN', 'PLATFORM_ADMIN', 'OPERATIONS_ANALYST'),
  async (_req, res) => {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200
    });

    return res.json(logs);
  }
);

// Global error handler
app.use((
  err: any,
  _req: express.Request,
  res: express.Response,
  _next: express.NextFunction
) => {
  console.error(err);
  return res.status(500).json({
    error: 'Internal server error'
  });
});
