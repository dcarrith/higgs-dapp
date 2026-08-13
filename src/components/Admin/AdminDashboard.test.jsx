import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import AdminDashboard from './AdminDashboard';
import { WalletProvider } from '../../context/WalletContext';

describe('AdminDashboard Component', () => {
  it('renders admin protocol overview stats and switches view tabs', () => {
    render(
      <WalletProvider>
        <AdminDashboard />
      </WalletProvider>
    );

    expect(screen.getByText(/Protocol Admin & Audit Dashboard/i)).toBeInTheDocument();
    expect(screen.getByText(/Background Job Queues/i)).toBeInTheDocument();
    expect(screen.getByText(/DataLayer Delta Sync Queue/i)).toBeInTheDocument();

    // Switch to DIG Node Operators tab
    const nodesTab = screen.getByRole('button', { name: /DIG Node Operators/i });
    fireEvent.click(nodesTab);

    expect(screen.getByText(/DIG Node Operator Registry/i)).toBeInTheDocument();
    expect(screen.getByText(/192.168.2.208:8888/i)).toBeInTheDocument();

    // Toggle node status
    const verifiedBtns = screen.getAllByRole('button', { name: /Verified/i });
    fireEvent.click(verifiedBtns[0]);
    expect(screen.getAllByRole('button', { name: /Pending/i }).length).toBeGreaterThan(0);

    // Switch to Security Audit Logs tab
    const auditTab = screen.getByRole('button', { name: /Security Audit Logs/i });
    fireEvent.click(auditTab);

    expect(screen.getByText(/Security & System Audit Feed/i)).toBeInTheDocument();
  });
});
