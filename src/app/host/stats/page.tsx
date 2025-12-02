'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { format, subDays } from 'date-fns'
import Header from '@/components/Header'
import { requireAuth } from '@/lib/clientAuth'
import type { HostStats } from '@/types/stats'

const QUICK_RANGES = [
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
  { label: '6 months', days: 182 },
  { label: '1 year', days: 365 },
]

const DATE_DISPLAY_FORMAT: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
}

export default function HostStatsPage() {
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [stats, setStats] = useState<HostStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [refetching, setRefetching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null)

  useEffect(() => {
    if (!requireAuth('/host/stats')) return
    const now = new Date()
    const defaultEnd = formatInputDate(now)
    const defaultStart = formatInputDate(subDays(now, 90))
    setStartDate(defaultStart)
    setEndDate(defaultEnd)
    void fetchStats({ start: defaultStart, end: defaultEnd }, true)
  }, [])

  const periodLabel = useMemo(() => {
    if (!stats) return 'No data'
    const start = stats.periodStart ? new Date(stats.periodStart).toLocaleDateString('en-US', DATE_DISPLAY_FORMAT) : 'N/A'
    const end = stats.periodEnd ? new Date(stats.periodEnd).toLocaleDateString('en-US', DATE_DISPLAY_FORMAT) : 'N/A'
    return `${start} → ${end}`
  }, [stats])

  async function fetchStats(range: { start: string; end: string }, initial = false) {
    const token = localStorage.getItem('token')
    if (!token) {
      requireAuth('/host/stats')
      return
    }

    setError(null)
    initial ? setLoading(true) : setRefetching(true)

    try {
      const query = new URLSearchParams()
      query.set('startDate', range.start)
      query.set('endDate', range.end)

      const response = await fetch(`/api/stats?${query.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to load stats')
      }

      setStats(data.stats as HostStats)
      setLastFetchedAt(new Date().toISOString())
    } catch (err: any) {
      console.error('Stats fetch error:', err)
      setError(err.message || 'Unable to load stats')
    } finally {
      initial ? setLoading(false) : setRefetching(false)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!startDate || !endDate) {
      setError('Please select both start and end dates')
      return
    }

    if (new Date(startDate) > new Date(endDate)) {
      setError('Start date must be before end date')
      return
    }

    await fetchStats({ start: startDate, end: endDate })
  }

  const handleQuickRange = async (days: number) => {
    const end = new Date()
    const start = subDays(end, days)
    const startStr = formatInputDate(start)
    const endStr = formatInputDate(end)
    setStartDate(startStr)
    setEndDate(endStr)
    await fetchStats({ start: startStr, end: endStr })
  }

  const hasStats = !!stats && (stats.totalBookings > 0 || stats.totalEarnings > 0)

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-6xl mx-auto space-y-8">
          <section className="bg-white rounded-2xl shadow-sm p-8 border border-slate-100">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm uppercase tracking-widest text-slate-500 font-semibold">Analytics</p>
                <h1 className="text-4xl font-bold text-slate-900">Host Performance</h1>
                <p className="text-slate-600 mt-2">
                  Track how your parking spaces are performing over time using real booking data.
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-slate-500">Period</p>
                <p className="text-lg font-semibold text-slate-900">{periodLabel}</p>
                {lastFetchedAt && (
                  <p className="text-xs text-slate-400 mt-1">
                    Refreshed {new Date(lastFetchedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                  </p>
                )}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-8 grid gap-4 md:grid-cols-[1fr,1fr,auto]">
              <div>
                <label className="text-sm font-medium text-slate-600">Start date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 focus:border-green-500 focus:ring-green-200"
                  max={endDate || undefined}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-600">End date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 focus:border-green-500 focus:ring-green-200"
                  min={startDate || undefined}
                  max={formatInputDate(new Date())}
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full rounded-lg bg-green-600 px-6 py-3 font-semibold text-white hover:bg-green-700 disabled:opacity-60"
                  disabled={loading || refetching}
                >
                  {refetching ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>
            </form>

            <div className="mt-4 flex flex-wrap gap-2">
              {QUICK_RANGES.map((range) => (
                <button
                  key={range.label}
                  type="button"
                  onClick={() => void handleQuickRange(range.days)}
                  className="rounded-full border border-slate-200 px-4 py-1 text-sm text-slate-600 hover:border-green-500 hover:text-green-600"
                >
                  {range.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700">
                {error}
              </div>
            )}
          </section>

          {loading ? (
            <div className="flex justify-center py-16">
              <div className="h-12 w-12 animate-spin rounded-full border-4 border-green-200 border-t-green-600"></div>
            </div>
          ) : !stats ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-600 shadow-sm">
              Unable to load statistics right now.
            </div>
          ) : (
            <>
              <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                <StatCard title="Total earnings" value={formatCurrency(stats.totalEarnings)} accent="text-emerald-600" />
                <StatCard title="Total bookings" value={stats.totalBookings.toString()} accent="text-indigo-600" />
                <StatCard title="Avg. monthly price" value={formatCurrency(stats.avgMonthlyPrice)} accent="text-blue-600" />
                <StatCard title="Months booked" value={stats.totalMonths.toString()} accent="text-amber-600" />
              </section>

              <section className="grid gap-6 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-lg font-semibold text-slate-900">Booking status</h2>
                  <p className="text-sm text-slate-500">Overview of current pipeline</p>
                  <div className="mt-6 grid gap-3">
                    <StatusRow label="Pending" value={stats.pendingBookings} badgeColor="bg-yellow-100 text-yellow-700" />
                    <StatusRow label="Approved" value={stats.approvedBookings} badgeColor="bg-blue-100 text-blue-700" />
                    <StatusRow label="Completed" value={stats.completedBookings} badgeColor="bg-emerald-100 text-emerald-700" />
                    <StatusRow
                      label="Cancelled / Rejected"
                      value={stats.cancelledOrRejectedBookings}
                      badgeColor="bg-slate-100 text-slate-700"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-lg font-semibold text-slate-900">Timeline</h2>
                  <p className="text-sm text-slate-500">Key booking milestones</p>
                  <div className="mt-6 space-y-4">
                    <TimelineRow label="First booking" value={formatDate(stats.firstBooking)} />
                    <TimelineRow label="Most recent booking" value={formatDate(stats.lastBooking)} />
                    <TimelineRow label="Period selected" value={periodLabel} />
                  </div>
                  {!hasStats && (
                    <div className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                      No bookings yet for this period. Keep your listings active to start earning.
                    </div>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      <footer className="bg-gray-900 text-white py-8 mt-16">
        <div className="container mx-auto px-4 text-center">
          <p>© 2025 Park-Connect. College Project Demo.</p>
        </div>
      </footer>
    </div>
  )
}

type StatCardProps = {
  title: string
  value: string
  accent?: string
}

function StatCard({ title, value, accent = 'text-slate-900' }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-sm uppercase tracking-wide text-slate-500">{title}</p>
      <p className={`mt-3 text-3xl font-bold ${accent}`}>{value}</p>
    </div>
  )
}

type StatusRowProps = {
  label: string
  value: number
  badgeColor: string
}

function StatusRow({ label, value, badgeColor }: StatusRowProps) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-100 px-4 py-3">
      <div className="text-slate-600">{label}</div>
      <span className={`rounded-full px-3 py-1 text-sm font-semibold ${badgeColor}`}>{value}</span>
    </div>
  )
}

type TimelineRowProps = {
  label: string
  value: string
}

function TimelineRow({ label, value }: TimelineRowProps) {
  return (
    <div>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="text-lg font-semibold text-slate-900">{value}</p>
    </div>
  )
}

function formatCurrency(value: number) {
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  })
}

function formatDate(value: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-US', DATE_DISPLAY_FORMAT)
}

function formatInputDate(date: Date) {
  return format(date, 'yyyy-MM-dd')
}
