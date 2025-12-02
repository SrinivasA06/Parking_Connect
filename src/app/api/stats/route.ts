import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { verifyToken } from '@/lib/auth'
import type { HostStats } from '@/types/stats'

const DEFAULT_RANGE_DAYS = 90

type RawHostStatsRow = {
  period_start: Date | null
  period_end: Date | null
  total_bookings: number | null
  total_earnings: Prisma.Decimal | number | string | null
  total_months: number | null
  avg_monthly_price: Prisma.Decimal | number | string | null
  first_booking: Date | null
  last_booking: Date | null
  pending_bookings: number | null
  approved_bookings: number | null
  completed_bookings: number | null
  cancelled_or_rejected_bookings: number | null
}

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    const token = authHeader?.replace('Bearer ', '')

    if (!token) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const startParam = searchParams.get('startDate')
    const endParam = searchParams.get('endDate')

    const parsedStart = parseDateParam(startParam)
    const parsedEnd = parseDateParam(endParam)

    if (startParam && !parsedStart) {
      return NextResponse.json({ error: 'Invalid start date' }, { status: 400 })
    }

    if (endParam && !parsedEnd) {
      return NextResponse.json({ error: 'Invalid end date' }, { status: 400 })
    }

    const { rangeStart, rangeEnd } = resolveRange(parsedStart, parsedEnd)

    const rows = await prisma.$queryRaw<RawHostStatsRow[]>`
      select * from public.get_host_booking_stats(${payload.userId}, ${rangeStart}, ${rangeEnd});
    `

    const row = rows[0]

    const stats: HostStats = row
      ? {
          periodStart: coerceDate(row.period_start)?.toISOString() ?? rangeStart.toISOString(),
          periodEnd: coerceDate(row.period_end)?.toISOString() ?? rangeEnd.toISOString(),
          totalBookings: row.total_bookings ?? 0,
          totalEarnings: coerceNumber(row.total_earnings),
          totalMonths: row.total_months ?? 0,
          avgMonthlyPrice: coerceNumber(row.avg_monthly_price),
          firstBooking: coerceDate(row.first_booking)?.toISOString() ?? null,
          lastBooking: coerceDate(row.last_booking)?.toISOString() ?? null,
          pendingBookings: row.pending_bookings ?? 0,
          approvedBookings: row.approved_bookings ?? 0,
          completedBookings: row.completed_bookings ?? 0,
          cancelledOrRejectedBookings: row.cancelled_or_rejected_bookings ?? 0,
        }
      : buildEmptyStats(rangeStart, rangeEnd)

    return NextResponse.json({ stats })
  } catch (error) {
    if (error instanceof InvalidRangeError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error('Host stats error:', error)
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 })
  }
}

function parseDateParam(value: string | null): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

class InvalidRangeError extends Error {}

function resolveRange(start: Date | null, end: Date | null) {
  const now = new Date()

  let rangeEnd = end ? new Date(end) : new Date(now)
  let rangeStart = start ? new Date(start) : new Date(rangeEnd)

  if (!start) {
    rangeStart.setUTCDate(rangeStart.getUTCDate() - DEFAULT_RANGE_DAYS)
  }

  if (!end) {
    rangeEnd = new Date(rangeStart)
    rangeEnd.setUTCDate(rangeEnd.getUTCDate() + DEFAULT_RANGE_DAYS)
  }

  rangeStart = startOfDay(rangeStart)
  rangeEnd = endOfDay(rangeEnd)

  if (rangeStart.getTime() > rangeEnd.getTime()) {
    throw new InvalidRangeError('Start date must be before end date')
  }

  return { rangeStart, rangeEnd }
}

function startOfDay(date: Date) {
  const normalized = new Date(date)
  normalized.setUTCHours(0, 0, 0, 0)
  return normalized
}

function endOfDay(date: Date) {
  const normalized = new Date(date)
  normalized.setUTCHours(23, 59, 59, 999)
  return normalized
}

function coerceDate(value: Date | string | null) {
  if (!value) return null
  return value instanceof Date ? value : new Date(value)
}

function coerceNumber(value: Prisma.Decimal | number | string | null) {
  if (value === null || value === undefined) return 0
  if (typeof value === 'number') return value
  if (value instanceof Prisma.Decimal) return value.toNumber()
  const numeric = Number(value)
  return Number.isNaN(numeric) ? 0 : numeric
}

function buildEmptyStats(rangeStart: Date, rangeEnd: Date): HostStats {
  return {
    periodStart: rangeStart.toISOString(),
    periodEnd: rangeEnd.toISOString(),
    totalBookings: 0,
    totalEarnings: 0,
    totalMonths: 0,
    avgMonthlyPrice: 0,
    firstBooking: null,
    lastBooking: null,
    pendingBookings: 0,
    approvedBookings: 0,
    completedBookings: 0,
    cancelledOrRejectedBookings: 0,
  }
}
