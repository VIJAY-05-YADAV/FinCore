
'use client';

import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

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

type Transfer = {
  id: string;
  amount: string;
  currency: string;
  status: string;
  createdAt: string;
  fromWalletId: string;
  toWalletId: string;
};

type User = {
  id: string;
  email: string;
  role: string;
};

const API = 'http://localhost:4000';
const MAX_DEPOSIT = 10000000;
const MAX_TRANSFER = 1000000;

const money = (value: number | string) =>
  '₹' + Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const dateFormat = (value: string) =>
  new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });

export default function Home() {
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('customer@fincore.local');
  const [password, setPassword] = useState('Demo@12345');

  const [user, setUser] = useState<User | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);

  const [demoRecipient, setDemoRecipient] = useState('');
  const [destinationWallet, setDestinationWallet] = useState('');

  const [amount, setAmount] = useState('');
  const [transferAmount, setTransferAmount] = useState('');

  const [active, setActive] = useState('Overview');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error'>('success');
  const [busy, setBusy] = useState(false);

  const total = wallets.reduce(
    (sum, wallet) => sum + Number(wallet.balance || 0),
    0
  );

  function notify(text: string, type: 'success' | 'error' = 'success') {
    setMessage(text);
    setMessageType(type);
  }

  async function load(t = token) {
    if (!t) return;

    try {
      const headers = { Authorization: `Bearer ${t}` };

      const [w, d, x, me, recipient] = await Promise.all([
        fetch(API + '/api/wallets', { headers }),
        fetch(API + '/api/deposits', { headers }),
        fetch(API + '/api/transfers', { headers }),
        fetch(API + '/api/me', { headers }),
        fetch(API + '/api/demo/recipient', { headers })
      ]);

      if (!w.ok) throw new Error('Wallet load failed');

      setWallets(await w.json());

      if (d.ok) setDeposits(await d.json());
      if (x.ok) setTransfers(await x.json());
      if (me.ok) setUser(await me.json());

      if (recipient.ok) {
        const data = await recipient.json();
        setDemoRecipient(data.walletId || '');
      }
    } catch (error: any) {
      notify(error.message || 'Unable to load account', 'error');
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
      notify('Welcome to FinCore!');
    } catch (error: any) {
      notify(error.message || 'Login failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (token) load(token);
  }, [token]);

  async function addMoney() {
    const value = Number(amount);

    if (!Number.isFinite(value) || value < 1 || value > MAX_DEPOSIT) {
      notify('Deposit amount ₹1 se ₹1 crore ke beech hona chahiye.', 'error');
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

      setAmount('');
      await load();
      notify('Successfully added ' + money(value) + ' to your demo wallet!');
    } catch (error: any) {
      notify(error.message || 'Deposit failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function sendMoney() {
    const value = Number(transferAmount);

    if (!destinationWallet.trim()) {
      notify('Please enter destination wallet ID.', 'error');
      return;
    }

    if (
      !Number.isFinite(value) ||
      value <= 0 ||
      value > MAX_TRANSFER
    ) {
      notify('Transfer amount ₹1 se ₹10 lakh ke beech hona chahiye.', 'error');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const response = await fetch(API + '/api/transfers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'Idempotency-Key': `transfer-${crypto.randomUUID()}`
        },
        body: JSON.stringify({
          toWalletId: destinationWallet.trim(),
          amount: value,
          currency: 'INR'
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Transfer failed');
      }

      setTransferAmount('');
      await load();
      notify('Transfer completed: ' + money(value));
    } catch (error: any) {
      notify(error.message || 'Transfer failed', 'error');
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
    setDemoRecipient('');
    setDestinationWallet('');
    setAmount('');
    setTransferAmount('');
    setMessage('');
    setActive('Overview');
  }

  const navigation = [
    { name: 'Overview', icon: '▦', group: 'MAIN' },
    { name: 'My wallets', icon: '▣', group: 'MAIN' },
    { name: 'Add Money', icon: '+', group: 'MAIN' },
    { name: 'Send Money', icon: '↗', group: 'MAIN' },
    { name: 'Deposit History', icon: '↘', group: 'ACTIVITY' },
    { name: 'Transactions', icon: '⇄', group: 'ACTIVITY' },
    { name: 'Analytics', icon: '▥', group: 'MANAGE' },
    { name: 'Settings', icon: '⚙', group: 'MANAGE' }
  ];

  if (!token) {
    return (
      <main className="login-screen">
        <section className="login-decoration">
          <div className="login-orb orb-one" />
          <div className="login-orb orb-two" />
          <div className="login-brand">◈ FinCore</div>
          <p>Your money.<br />Your control.<br />Your future.</p>
          <div className="login-foot">DIGITAL WALLET · SMART FINANCE</div>
        </section>

        <section className="login-panel">
          <div className="login-card">
            <div className="eyebrow">WELCOME BACK</div>
            <h1>Sign in to FinCore</h1>
            <p className="subtle">
              Access your digital wallet and manage your demo funds.
            </p>

            <label>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Enter your email"
            />

            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
              onKeyDown={e => {
                if (e.key === 'Enter' && !busy) login();
              }}
            />

            {message && (
              <div className={`notice ${messageType}`}>{message}</div>
            )}

            <button
              className="primary-btn full"
              disabled={busy}
              onClick={login}
            >
              {busy ? 'Signing in...' : 'Sign In →'}
            </button>

            <div className="demo-hint">
              <b>Demo Login Credentials</b>
              <span>Email: customer@fincore.local</span>
              <span>Password: Demo@12345</span>
            </div>

            <div className="secure-note">
              ◈ SECURE DEMO ENVIRONMENT · SIMULATED FUNDS ONLY
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="side-brand">
          <span className="brand-mark">◈</span>
          FinCore
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav>
          {navigation.map((item, index) => (
            <div key={item.name}>
              {(index === 0 || navigation[index - 1].group !== item.group) && (
                <div className="workspace-label nav-group-label">
                  {item.group}
                </div>
              )}

              <button
                className={`nav-item ${active === item.name ? 'selected' : ''}`}
                onClick={() => {
                  setActive(item.name);
                  setMessage('');
                }}
              >
                <span className="nav-icon">{item.icon}</span>
                {item.name}
                {active === item.name && <span className="nav-arrow">›</span>}
              </button>
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="profile-mini">
            <div className="avatar">
              {(user?.email || email).charAt(0).toUpperCase()}
            </div>
            <div className="profile-copy">
              <b>{user?.email?.split('@')[0] || 'Customer'}</b>
              <small>{user?.role || 'Customer Account'}</small>
            </div>
          </div>

          <button className="logout-icon" onClick={logout}>
            ↪ Sign Out
          </button>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>FinCore</span> / <b>{active}</b>
          </div>

          <div className="mobile-brand">◈ FinCore</div>

          <div className="top-actions">
            <span className="live-status">
              <span className="tiny-dot green" />
              Demo Environment
            </span>
            <button className="icon-btn" onClick={() => load()}>
              ↻
            </button>
            <div className="top-avatar">
              {(user?.email || email).charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="content">
          {message && (
            <div className={`notice ${messageType}`}>
              {message}
            </div>
          )}

          {active === 'Overview' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">YOUR FINANCIAL OVERVIEW</div>
                  <h1>Welcome back, {user?.email?.split('@')[0] || 'User'}!</h1>
                  <p>Here is what's happening with your wallet today.</p>
                </div>
                <div className="date-chip">
                  {new Date().toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  })}
                </div>
              </div>

              <div className="metric-grid">
                <article className="metric-card primary-metric">
                  <div className="metric-top">
                    Total Wallet Balance
                    <span className="metric-icon pale">₹</span>
                  </div>
                  <div className="metric-value">{money(total)}</div>
                  <div className="metric-foot">
                    <span className="tiny-dot green" />
                    Available demo INR balance
                  </div>
                </article>

                <article className="metric-card">
                  <div className="metric-top">
                    My Wallets
                    <span className="metric-icon blue">▣</span>
                  </div>
                  <div className="metric-value">{wallets.length}</div>
                  <div className="metric-foot">Active wallet accounts</div>
                </article>

                <article className="metric-card">
                  <div className="metric-top">
                    Total Deposits
                    <span className="metric-icon violet">↘</span>
                  </div>
                  <div className="metric-value">{deposits.length}</div>
                  <div className="metric-foot">Recorded deposits</div>
                </article>

                <article className="metric-card">
                  <div className="metric-top">
                    Transactions
                    <span className="metric-icon orange">⇄</span>
                  </div>
                  <div className="metric-value">{transfers.length}</div>
                  <div className="metric-foot">Recorded transfers</div>
                </article>
              </div>

              <div className="dashboard-grid">
                <section className="panel chart-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Deposit Activity</h3>
                      <p>Your six-month deposit overview</p>
                    </div>
                    <span className="chart-total">
                      {money(deposits.reduce(
                        (sum, item) => sum + Number(item.amount || 0), 0
                      ))}
                    </span>
                  </div>

                  {(() => {
                    const months = Array.from({ length: 6 }, (_, i) => {
                      const date = new Date();
                      date.setMonth(date.getMonth() - (5 - i));
                      return {
                        key: `${date.getFullYear()}-${date.getMonth()}`,
                        label: date.toLocaleDateString('en-IN', { month: 'short' }),
                        value: deposits
                          .filter(item => {
                            const d = new Date(item.createdAt);
                            return d.getFullYear() === date.getFullYear() &&
                              d.getMonth() === date.getMonth();
                          })
                          .reduce((sum, item) => sum + Number(item.amount || 0), 0)
                      };
                    });

                    const max = Math.max(...months.map(m => m.value), 1);

                    return (
                      <>
                        <div className="bar-chart">
                          {months.map(month => (
                            <div className="bar-column" key={month.key}>
                              <div className="bar-track">
                                <div
                                  className="bar-fill"
                                  style={{
                                    height: `${Math.max(4, (month.value / max) * 100)}%`
                                  } as CSSProperties}
                                  title={money(month.value)}
                                />
                              </div>
                              <span>{month.label}</span>
                            </div>
                          ))}
                        </div>
                        <div className="chart-legend">
                          <span className="tiny-dot green" />
                          Monthly deposits (INR)
                        </div>
                      </>
                    );
                  })()}
                </section>

                <section className="bank-card">
                  <div className="bank-card-top">
                    <span>◈ FinCore</span>
                    <span>INR WALLET</span>
                  </div>
                  <div className="bank-balance-label">TOTAL AVAILABLE BALANCE</div>
                  <div className="bank-balance">{money(total)}</div>
                  <div className="bank-card-bottom">
                    <span>{user?.email || email}</span>
                    <span>DEMO ACCOUNT</span>
                  </div>
                </section>
              </div>

              <section className="panel transactions-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Recent Deposits</h3>
                    <p>Your latest wallet deposits</p>
                  </div>
                  <button
                    className="view-all"
                    onClick={() => setActive('Deposit History')}
                  >
                    View all →
                  </button>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>REFERENCE</th>
                        <th>DATE</th>
                        <th>STATUS</th>
                        <th>AMOUNT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deposits.slice(0, 5).map(item => (
                        <tr key={item.id}>
                          <td className="transaction-id">
                            <span className="tx-icon tx-in">↓</span>
                            <div>
                              <b>Wallet Deposit</b>
                              <small>{item.reference || item.id.slice(0, 12)}</small>
                            </div>
                          </td>
                          <td>{dateFormat(item.createdAt)}</td>
                          <td>
                            <span className={`status-pill ${item.status?.toLowerCase()}`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="amount-in">+{money(item.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {deposits.length === 0 && (
                    <div className="empty-state">No deposits found yet.</div>
                  )}
                </div>
              </section>
            </>
          )}

          {active === 'My wallets' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">ACCOUNT MANAGEMENT</div>
                  <h1>My Wallets</h1>
                  <p>View your available wallet accounts and balances.</p>
                </div>
              </div>

              <div className="metric-grid">
                <article className="metric-card primary-metric">
                  <div className="metric-top">Total Wallet Balance</div>
                  <div className="metric-value">{money(total)}</div>
                  <div className="metric-foot">All wallet balances</div>
                </article>
                <article className="metric-card">
                  <div className="metric-top">Active Wallets</div>
                  <div className="metric-value">{wallets.length}</div>
                  <div className="metric-foot">Your wallet accounts</div>
                </article>
              </div>

              <section className="panel transactions-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Wallet Accounts</h3>
                    <p>Your registered wallets</p>
                  </div>
                </div>

                {wallets.map(wallet => (
                  <div className="account-row" key={wallet.id}>
                    <div className="currency-icon">₹</div>
                    <div className="account-copy">
                      <b>{wallet.currency} Wallet</b>
                      <small>{wallet.id}</small>
                    </div>
                    <div className="account-balance">
                      <b>{money(wallet.balance)}</b>
                      <small>Available balance</small>
                    </div>
                  </div>
                ))}

                {wallets.length === 0 && (
                  <div className="empty-state">No wallets found.</div>
                )}
              </section>
            </>
          )}

          {active === 'Add Money' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">WALLET FUNDING</div>
                  <h1>Add Money</h1>
                  <p>Add simulated funds to your FinCore INR wallet.</p>
                </div>
              </div>

              <section className="panel transfer-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Add Money to Wallet</h3>
                    <p>Current wallet balance</p>
                  </div>
                </div>

                <div className="chart-total">{money(total)}</div>

                <label>Amount in INR</label>
                <input
                  className="amount-input"
                  type="number"
                  min="1"
                  max={MAX_DEPOSIT}
                  step="1"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  placeholder="Enter amount"
                />

                <p className="form-foot">
                  Maximum demo deposit: ₹1,00,00,000
                </p>

                <div className="wallet-actions">
                  {[100000, 1000000, 10000000].map(value => (
                    <button
                      className="period-pill"
                      key={value}
                      onClick={() => setAmount(String(value))}
                    >
                      {value === 100000 ? '₹1 Lakh' :
                        value === 1000000 ? '₹10 Lakh' : '₹1 Crore'}
                    </button>
                  ))}
                </div>

                <button
                  className="primary-btn"
                  disabled={busy || !amount}
                  onClick={addMoney}
                >
                  {busy ? 'Processing...' : '+ Add Money to Wallet'}
                </button>

                <p className="form-foot">
                  Demo funds only. No real bank transaction takes place.
                </p>
              </section>
            </>
          )}

          {active === 'Send Money' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">WALLET TRANSFER</div>
                  <h1>Send Money</h1>
                  <p>Transfer simulated INR funds to another demo wallet.</p>
                </div>
              </div>

              <section className="panel transfer-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Make a Transfer</h3>
                    <p>Available balance: {money(total)}</p>
                  </div>
                </div>

                {demoRecipient && (
                  <div className="recipient-link">
                    <div>
                      <b>Demo Recipient</b>
                      <p>friend@fincore.local</p>
                      <small>{demoRecipient}</small>
                    </div>
                    <button
                      className="period-pill"
                      onClick={() => setDestinationWallet(demoRecipient)}
                    >
                      Use Recipient
                    </button>
                  </div>
                )}

                <label>Destination Wallet ID</label>
                <input
                  className="amount-input"
                  value={destinationWallet}
                  onChange={e => setDestinationWallet(e.target.value)}
                  placeholder="Enter destination wallet ID"
                />

                <label>Transfer Amount (INR)</label>
                <input
                  className="amount-input"
                  type="number"
                  min="0.01"
                  max={MAX_TRANSFER}
                  step="0.01"
                  value={transferAmount}
                  onChange={e => setTransferAmount(e.target.value)}
                  placeholder="Enter transfer amount"
                />

                <p className="form-foot">
                  Maximum transfer: ₹10,00,000 per transaction.
                </p>

                <button
                  className="primary-btn"
                  disabled={busy || !destinationWallet || !transferAmount}
                  onClick={sendMoney}
                >
                  {busy ? 'Processing...' : '↗ Send Money'}
                </button>

                <p className="form-foot">
                  Transfers use simulated demo wallets only.
                </p>
              </section>
            </>
          )}

          {active === 'Deposit History' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">ACCOUNT ACTIVITY</div>
                  <h1>Deposit History</h1>
                  <p>All deposits recorded in your wallet.</p>
                </div>
              </div>

              <section className="panel transactions-panel">
                <div className="panel-heading">
                  <div>
                    <h3>All Deposits</h3>
                    <p>{deposits.length} deposit records</p>
                  </div>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>DEPOSIT</th>
                        <th>REFERENCE</th>
                        <th>DATE</th>
                        <th>STATUS</th>
                        <th>AMOUNT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deposits.map(item => (
                        <tr key={item.id}>
                          <td>Wallet Deposit</td>
                          <td>{item.reference || item.id.slice(0, 12)}</td>
                          <td>{dateFormat(item.createdAt)}</td>
                          <td>
                            <span className={`status-pill ${item.status?.toLowerCase()}`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="amount-in">+{money(item.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {deposits.length === 0 && (
                    <div className="empty-state">No deposits found.</div>
                  )}
                </div>
              </section>
            </>
          )}

          {active === 'Transactions' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">ACCOUNT ACTIVITY</div>
                  <h1>Transactions</h1>
                  <p>Review your incoming and outgoing wallet transfers.</p>
                </div>
              </div>

              <section className="panel transactions-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Transfer History</h3>
                    <p>{transfers.length} transfer records</p>
                  </div>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>TRANSACTION</th>
                        <th>DATE</th>
                        <th>STATUS</th>
                        <th>AMOUNT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transfers.map(item => (
                        <tr key={item.id}>
                          <td className="transaction-id">
                            <span className="tx-icon tx-out">↗</span>
                            <div>
                              <b>Wallet Transfer</b>
                              <small>{item.id.slice(0, 12)}</small>
                            </div>
                          </td>
                          <td>{dateFormat(item.createdAt)}</td>
                          <td>
                            <span className={`status-pill ${item.status?.toLowerCase()}`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="amount-out">{money(item.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {transfers.length === 0 && (
                    <div className="empty-state">No transactions found.</div>
                  )}
                </div>
              </section>
            </>
          )}

          {active === 'Analytics' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">FINANCIAL INSIGHTS</div>
                  <h1>Wallet Analytics</h1>
                  <p>A summary of your demo wallet activity.</p>
                </div>
              </div>

              <div className="metric-grid">
                <article className="metric-card primary-metric">
                  <div className="metric-top">Current Balance</div>
                  <div className="metric-value">{money(total)}</div>
                  <div className="metric-foot">Live wallet balance</div>
                </article>
                <article className="metric-card">
                  <div className="metric-top">Total Deposits</div>
                  <div className="metric-value">{deposits.length}</div>
                  <div className="metric-foot">Deposit records</div>
                </article>
                <article className="metric-card">
                  <div className="metric-top">Total Transfers</div>
                  <div className="metric-value">{transfers.length}</div>
                  <div className="metric-foot">Transfer records</div>
                </article>
              </div>

              <section className="panel transactions-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Deposit Summary</h3>
                    <p>Based on recorded deposit entries</p>
                  </div>
                </div>
                <div className="account-row">
                  <div className="currency-icon">↓</div>
                  <div className="account-copy">
                    <b>Total Deposited</b>
                    <small>All recorded deposit amounts</small>
                  </div>
                  <div className="account-balance">
                    <b>{money(deposits.reduce(
                      (sum, item) => sum + Number(item.amount || 0), 0
                    ))}</b>
                  </div>
                </div>
                <div className="account-row">
                  <div className="currency-icon">↗</div>
                  <div className="account-copy">
                    <b>Total Transferred</b>
                    <small>All recorded transfer amounts</small>
                  </div>
                  <div className="account-balance">
                    <b>{money(transfers.reduce(
                      (sum, item) => sum + Number(item.amount || 0), 0
                    ))}</b>
                  </div>
                </div>
              </section>
            </>
          )}

          {active === 'Settings' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">PREFERENCES</div>
                  <h1>Account Settings</h1>
                  <p>View your FinCore account information.</p>
                </div>
              </div>

              <section className="panel transactions-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Account Information</h3>
                    <p>Your registered demo account details</p>
                  </div>
                </div>

                <div className="account-row">
                  <div className="currency-icon">✉</div>
                  <div className="account-copy">
                    <b>Email Address</b>
                    <small>{user?.email || email}</small>
                  </div>
                </div>

                <div className="account-row">
                  <div className="currency-icon">♙</div>
                  <div className="account-copy">
                    <b>Account Role</b>
                    <small>{user?.role || 'Customer'}</small>
                  </div>
                </div>

                <div className="account-row">
                  <div className="currency-icon">₹</div>
                  <div className="account-copy">
                    <b>Wallet Currency</b>
                    <small>Indian Rupee (INR)</small>
                  </div>
                </div>

                <div className="account-row">
                  <div className="currency-icon">◈</div>
                  <div className="account-copy">
                    <b>Environment</b>
                    <small>Simulated demo environment</small>
                  </div>
                </div>

                <button className="primary-btn" onClick={logout}>
                  Sign Out
                </button>
              </section>
            </>
          )}

          <footer className="footer">
            <span>© 2026 FinCore. All rights reserved.</span>
            <span>
              <span className="tiny-dot green" />
              Demo environment · Simulated funds only
            </span>
          </footer>
        </div>
      </section>
    </main>
  );
}
