
'use client';

import { useEffect, useState } from 'react';

type Wallet = {
  id: string;
  currency: string;
  balance: string;
};

type Deposit = {
  id: string;
  amount: string;
  currency: string;
  status: string;
  reference: string;
  createdAt: string;
};

type User = {
  id: string;
  email: string;
  role: string;
};

const API = 'http://localhost:4000';
const MAX_DEPOSIT = 10000000;

const money = (value: number | string) =>
  '₹' + Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

export default function Home() {
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('customer@fincore.local');
  const [password, setPassword] = useState('Demo@12345');
  const [user, setUser] = useState<User | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);
  const [amount, setAmount] = useState('10000000');
  const [active, setActive] = useState('Overview');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const total = wallets.reduce(
    (sum, wallet) => sum + Number(wallet.balance), 0
  );

  async function load(t = token) {
    if (!t) return;

    try {
      const headers = { Authorization: `Bearer ${t}` };

      const [w, d, x, me] = await Promise.all([
        fetch(API + '/api/wallets', { headers }),
        fetch(API + '/api/deposits', { headers }),
        fetch(API + '/api/transfers', { headers }),
        fetch(API + '/api/me', { headers })
      ]);

      if (!w.ok) throw new Error('Wallet load failed');

      setWallets(await w.json());

      if (d.ok) setDeposits(await d.json());
      if (x.ok) setTransfers(await x.json());
      if (me.ok) setUser(await me.json());

    } catch (error: any) {
      setMessage(error.message || 'Unable to load account');
    }
  }

  async function login() {
    setBusy(true);
    setMessage('');

    try {
      const response = await fetch(API + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Login failed');
      }

      setToken(data.token);
      setUser(data.user);
      await load(data.token);

    } catch (error: any) {
      setMessage(error.message || 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (token) load(token);
  }, [token]);

  async function addMoney() {
    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0 || value > MAX_DEPOSIT) {
      setMessage('Amount ₹1 se ₹1 crore ke beech hona chahiye.');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const response = await fetch(API + '/api/deposits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'Idempotency-Key': `deposit-${crypto.randomUUID()}`
        },
        body: JSON.stringify({
          amount: value,
          currency: 'INR'
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Money add nahi hua');
      }

      setMessage('Successfully added ' + money(value) + ' to your demo wallet!');
      await load();

    } catch (error: any) {
      setMessage(error.message || 'Deposit failed');
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    setToken('');
    setUser(null);
    setWallets([]);
    setDeposits([]);
    setTransfers([]);
    setMessage('');
    setActive('Overview');
  }

  if (!token) {
    return (
      <main style={styles.login}>
        <section style={styles.loginCard}>
          <h1>◈ FinCore</h1>
          <h2>Welcome Back</h2>
          <p>Sign in to your digital wallet</p>

          <label>Email Address</label>
          <input style={styles.input} value={email}
            onChange={e => setEmail(e.target.value)} />

          <label>Password</label>
          <input style={styles.input} type="password"
            value={password}
            onChange={e => setPassword(e.target.value)} />

          {message && <p style={styles.error}>{message}</p>}

          <button style={styles.primary}
            disabled={busy} onClick={login}>
            {busy ? 'Please wait...' : 'Sign In'}
          </button>

          <p style={styles.hint}>
            Demo: customer@fincore.local<br />
            Password: Demo@12345
          </p>
        </section>
      </main>
    );
  }

  return (
    <main style={styles.app}>
      <aside style={styles.sidebar}>
        <h2>◈ FinCore</h2>
        <p style={styles.muted}>WORKSPACE</p>

        {[
          'Overview',
          'My wallets',
          'Add Money',
          'Deposit History',
          'Transactions',
          'Analytics',
          'Settings'
        ].map(item => (
          <button key={item}
            style={{
              ...styles.nav,
              background: active === item ? '#263d70' : 'transparent'
            }}
            onClick={() => setActive(item)}>
            {item === 'Add Money' ? '＋ ' : '▣ '}
            {item}
          </button>
        ))}

        <div style={{ marginTop: 35 }}>
          <p style={styles.muted}>SIGNED IN</p>
          <small>{user?.email || email}</small>
          <button style={styles.logout} onClick={logout}>
            Sign Out
          </button>
        </div>
      </aside>

      <section style={styles.content}>
        <header style={styles.header}>
          <div>
            <h2>{active}</h2>
            <p style={styles.muted}>FinCore Digital Wallet</p>
          </div>
          <span style={styles.demo}>● Demo Environment</span>
        </header>

        {message && (
          <div style={styles.notice}>{message}</div>
        )}

        {active === 'Overview' && (
          <>
            <h1>Welcome, {user?.email?.split('@')[0] || 'User'}!</h1>
            <p style={styles.muted}>Your financial overview</p>

            <div style={styles.balanceCard}>
              <p>Total Wallet Balance</p>
              <h1>{money(total)}</h1>
              <p>Available Demo INR Balance</p>
            </div>

            <div style={styles.cards}>
              <article style={styles.card}>
                <h3>My Wallets</h3>
                <h2>{wallets.length}</h2>
              </article>
              <article style={styles.card}>
                <h3>Total Deposits</h3>
                <h2>{deposits.length}</h2>
              </article>
              <article style={styles.card}>
                <h3>Transactions</h3>
                <h2>{transfers.length}</h2>
              </article>
            </div>

            <button style={styles.primary}
              onClick={() => setActive('Add Money')}>
              ＋ Add Money
            </button>

            <button style={styles.secondary}
              onClick={() => load()}>
              Refresh Balance
            </button>
          </>
        )}

        {active === 'Add Money' && (
          <section style={styles.panel}>
            <h1>Add Money to Wallet</h1>
            <p style={styles.muted}>
              Add simulated funds to your FinCore INR wallet.
            </p>

            <div style={styles.balanceCard}>
              <p>Current Wallet Balance</p>
              <h1>{money(total)}</h1>
            </div>

            <label>Amount in INR</label>
            <input
              style={styles.amountInput}
              type="number"
              min="1"
              max="10000000"
              step="1"
              value={amount}
              onChange={e => setAmount(e.target.value)}
            />

            <p style={styles.muted}>
              Maximum demo deposit: ₹1,00,00,000
            </p>

            <div style={styles.quickButtons}>
              {[100000, 1000000, 10000000].map(value => (
                <button key={value} style={styles.secondary}
                  onClick={() => setAmount(String(value))}>
                  {value === 100000 ? '₹1 Lakh' :
                   value === 1000000 ? '₹10 Lakh' : '₹1 Crore'}
                </button>
              ))}
            </div>

            <button style={styles.primary}
              disabled={busy} onClick={addMoney}>
              {busy ? 'Processing...' : '＋ Add Money to Wallet'}
            </button>

            <p style={styles.hint}>
              Demo funds only. No real bank transaction takes place.
            </p>
          </section>
        )}

        {active === 'My wallets' && (
          <section style={styles.panel}>
            <h1>My Wallets</h1>
            {wallets.map(wallet => (
              <div key={wallet.id} style={styles.listItem}>
                <div>
                  <b>{wallet.currency} Wallet</b>
                  <p style={styles.muted}>{wallet.id}</p>
                </div>
                <h2>{money(wallet.balance)}</h2>
              </div>
            ))}
          </section>
        )}

        {active === 'Deposit History' && (
          <section style={styles.panel}>
            <h1>Deposit History</h1>
            {deposits.map(deposit => (
              <div key={deposit.id} style={styles.listItem}>
                <div>
                  <b>Wallet Deposit</b>
                  <p style={styles.muted}>
                    {new Date(deposit.createdAt).toLocaleString('en-IN')}
                  </p>
                  <small>{deposit.status}</small>
                </div>
                <h3 style={{ color: '#16834c' }}>
                  +{money(deposit.amount)}
                </h3>
              </div>
            ))}
            {deposits.length === 0 && <p>No deposits found.</p>}
          </section>
        )}

        {active === 'Transactions' && (
          <section style={styles.panel}>
            <h1>Transactions</h1>
            {transfers.map(item => (
              <div key={item.id} style={styles.listItem}>
                <div>
                  <b>Wallet Transfer</b>
                  <p style={styles.muted}>
                    {new Date(item.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <b>{money(item.amount)}</b>
              </div>
            ))}
            {transfers.length === 0 && <p>No transactions found.</p>}
          </section>
        )}

        {active === 'Analytics' && (
          <section style={styles.panel}>
            <h1>Wallet Analytics</h1>
            <h2>Total Balance: {money(total)}</h2>
            <h2>Total Deposits: {deposits.length}</h2>
            <h2>Total Transfers: {transfers.length}</h2>
          </section>
        )}

        {active === 'Settings' && (
          <section style={styles.panel}>
            <h1>Account Settings</h1>
            <p>Email: {user?.email}</p>
            <p>Role: {user?.role}</p>
            <p>Currency: INR</p>
            <p>Environment: Demo</p>
          </section>
        )}
      </section>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  login: {
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    background: '#101b35',
    padding: 20
  },
  loginCard: {
    background: 'white',
    padding: 35,
    borderRadius: 18,
    width: '100%',
    maxWidth: 420,
    display: 'flex',
    flexDirection: 'column',
    gap: 13,
    color: '#17233e'
  },
  app: {
    minHeight: '100vh',
    display: 'flex',
    background: '#f3f6fc',
    color: '#17233e',
    fontFamily: 'Arial, sans-serif'
  },
  sidebar: {
    width: 245,
    background: '#101b35',
    color: 'white',
    padding: 22,
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0
  },
  content: {
    flex: 1,
    padding: 32,
    minWidth: 0
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 35,
    flexWrap: 'wrap'
  },
  muted: {
    color: '#8490a7',
    fontSize: 13
  },
  demo: {
    color: '#16834c',
    fontSize: 13
  },
  nav: {
    color: 'white',
    border: 0,
    padding: 14,
    textAlign: 'left',
    borderRadius: 8,
    marginTop: 7,
    cursor: 'pointer',
    fontSize: 14
  },
  logout: {
    display: 'block',
    marginTop: 12,
    padding: 10,
    cursor: 'pointer',
    borderRadius: 7
  },
  balanceCard: {
    background: 'linear-gradient(120deg,#172e60,#2855a0)',
    color: 'white',
    padding: 30,
    borderRadius: 16,
    margin: '22px 0',
    maxWidth: 700
  },
  cards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))',
    gap: 16,
    margin: '25px 0'
  },
  card: {
    background: 'white',
    borderRadius: 12,
    padding: 22,
    boxShadow: '0 3px 16px #17233e0c'
  },
  panel: {
    background: 'white',
    padding: 28,
    borderRadius: 14,
    maxWidth: 850,
    boxShadow: '0 3px 16px #17233e0c'
  },
  input: {
    padding: 13,
    border: '1px solid #dce2ed',
    borderRadius: 8,
    width: '100%',
    boxSizing: 'border-box'
  },
  amountInput: {
    display: 'block',
    width: '100%',
    maxWidth: 500,
    padding: 16,
    marginTop: 10,
    marginBottom: 15,
    fontSize: 22,
    border: '1px solid #cbd5e5',
    borderRadius: 9,
    boxSizing: 'border-box'
  },
  primary: {
    background: '#2454a6',
    color: 'white',
    border: 0,
    borderRadius: 8,
    padding: '14px 20px',
    cursor: 'pointer',
    marginTop: 15,
    fontWeight: 700
  },
  secondary: {
    background: '#eaf0fa',
    color: '#214b91',
    border: 0,
    borderRadius: 8,
    padding: 12,
    cursor: 'pointer',
    margin: 5
  },
  quickButtons: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 5
  },
  notice: {
    padding: 15,
    borderRadius: 9,
    background: '#e7f5ed',
    color: '#176c40',
    marginBottom: 20
  },
  error: {
    color: '#c12d37'
  },
  hint: {
    color: '#8490a7',
    fontSize: 12,
    marginTop: 15
  },
  listItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    borderBottom: '1px solid #e8edf4',
    padding: '16px 0',
    flexWrap: 'wrap'
  }
};
