'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { X, CreditCard, CheckCircle } from 'lucide-react';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  expenseDescription: string;
  owedAmount: number;
  onPaymentSuccess: (amount: number) => void;
}

export default function PaymentModal({
  isOpen,
  onClose,
  expenseDescription,
  owedAmount,
  onPaymentSuccess,
}: PaymentModalProps) {
  const [customAmount, setCustomAmount] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [paidAmount, setPaidAmount] = useState(0);

  if (!isOpen) return null;

  const handlePayFull = async () => {
    setIsProcessing(true);
    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 1500));
    setPaidAmount(owedAmount);
    setIsProcessing(false);
    setShowSuccess(true);
    
    setTimeout(() => {
      onPaymentSuccess(owedAmount);
      handleClose();
    }, 2000);
  };

  const handlePayCustom = async () => {
    const amount = parseFloat(customAmount);
    if (amount <= 0 || amount > owedAmount) {
      return;
    }
    
    setIsProcessing(true);
    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 1500));
    setPaidAmount(amount);
    setIsProcessing(false);
    setShowSuccess(true);
    
    setTimeout(() => {
      onPaymentSuccess(amount);
      handleClose();
    }, 2000);
  };

  const handleClose = () => {
    setCustomAmount('');
    setIsProcessing(false);
    setShowSuccess(false);
    setPaidAmount(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Payment
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={handleClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {showSuccess ? (
            <div className="text-center space-y-4">
              <CheckCircle className="h-16 w-16 text-green-500 mx-auto" />
              <h3 className="text-xl font-semibold text-green-600">
                Payment Successful!
              </h3>
              <p className="text-gray-600">
                You paid ₹{paidAmount.toFixed(2)} for "{expenseDescription}"
              </p>
              <p className="text-sm text-gray-500">
                Redirecting back to group...
              </p>
            </div>
          ) : (
            <>
              <div className="text-center">
                <h3 className="text-lg font-semibold mb-2">
                  Pay for "{expenseDescription}"
                </h3>
                <p className="text-gray-600">
                Amount owed: <span className="font-semibold">₹{owedAmount.toFixed(2)}</span>
                </p>
              </div>

              <div className="space-y-4">
                <Button
                  onClick={handlePayFull}
                  disabled={isProcessing}
                  className="w-full"
                  size="lg"
                >
                  {isProcessing ? 'Processing...' : `Pay Full Amount (₹${owedAmount.toFixed(2)})`}
                </Button>

                <div className="text-center text-gray-500">or</div>

                <div className="space-y-2">
                  <Input
                    type="number"
                    placeholder="Enter custom amount"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    disabled={isProcessing}
                    min="0.01"
                    max={owedAmount}
                    step="0.01"
                  />
                  <Button
                    onClick={handlePayCustom}
                    disabled={isProcessing || !customAmount || parseFloat(customAmount) <= 0 || parseFloat(customAmount) > owedAmount}
                    variant="outline"
                    className="w-full"
                  >
                    {isProcessing ? 'Processing...' : 'Pay Custom Amount'}
                  </Button>
                </div>
              </div>

              <p className="text-xs text-gray-500 text-center">
                This is a simulation. No real payment will be processed.
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
