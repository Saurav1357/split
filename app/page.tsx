'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  ArrowRight,
  Users,
  Wallet,
  PieChart as PieChartIcon,
  Sparkle,
} from 'lucide-react';

const FEATURE_CARDS = [
  {
    title: 'Groups stay organised',
    description:
      'Create a group for every trip, flat or celebration. Keep members and expenses in one tidy place.',
    icon: Users,
  },
  {
    title: 'Flexible splitting',
    description:
      'Assign equal shares in a click or fine-tune custom percentages for every participant.',
    icon: PieChartIcon,
  },
  {
    title: 'Settle with confidence',
    description:
      'View clear balances, track payments, and know exactly who owes what at any moment.',
    icon: Wallet,
  },
];

const STEPS = [
  {
    title: 'Start a group',
    description: 'Invite friends, roommates or teammates. Everyone joins with their own Clerk login.',
  },
  {
    title: 'Log expenses',
    description: 'Record purchases in rupees, attach payers, and split them the way your group agrees.',
  },
  {
    title: 'Settle up',
    description: 'Simulate payments, reduce dues instantly, and keep the ledger up to date.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-gray-900">
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <header className="max-w-4xl mx-auto text-center space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-purple-50 px-4 py-1 text-sm font-medium text-purple-700">
            <Sparkle className="h-4 w-4" />
            Split expenses the easy way
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-gray-900">
            Simple, transparent sharing for every group
          </h1>
          <p className="text-lg sm:text-xl text-gray-600 leading-relaxed">
            Split keeps your group finances clear and stress-free. Track who paid, decide how to divide, and settle balances without the awkward conversations.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-4 pt-4">
            <Button asChild size="lg" className="px-6">
              <Link href="/group" className="inline-flex items-center gap-2">
                Create your first group
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="px-6">
              <Link href="/groups">View existing groups</Link>
            </Button>
          </div>
        </header>

        <section className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-8">
          {FEATURE_CARDS.map(({ title, description, icon: Icon }) => (
            <div
              key={title}
              className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-100 text-purple-600">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="mt-6 text-lg font-semibold text-gray-900">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-gray-600">{description}</p>
            </div>
          ))}
        </section>

        <section className="mt-20 rounded-3xl bg-gray-50 p-8 sm:p-12">
          <h2 className="text-2xl font-semibold text-gray-900">How it works</h2>
          <p className="mt-2 text-gray-600 max-w-2xl">
            Whether you&apos;re planning a holiday, splitting rent, or managing project expenses, Split keeps everyone on the same page.
          </p>
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEPS.map(({ title, description }, index) => (
              <div key={title} className="rounded-2xl border border-transparent bg-white p-6 shadow-sm">
                <span className="text-sm font-medium text-purple-600">Step {index + 1}</span>
                <h3 className="mt-3 text-lg font-semibold text-gray-900">{title}</h3>
                <p className="mt-2 text-sm text-gray-600 leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="bg-gray-50 border-t border-gray-200">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="max-w-4xl mx-auto text-center space-y-3">
            <p className="text-sm uppercase tracking-[0.2em] text-purple-600">Credits</p>
            <div className="text-base text-gray-700">
              <p className="font-semibold text-gray-900">Made by</p>
              <ul className="mt-3 space-y-1 text-gray-700">
                <li>SAURAV PATEL — 23BT04D196</li>
                <li>AMAAN DHALWALA — 23BT04D171</li>
                <li>ARMAAN AMDANI — 23BT04D203</li>
                <li>MIHIR VARIA — 22BT04D166</li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
