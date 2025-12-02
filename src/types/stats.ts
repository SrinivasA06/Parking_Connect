export type HostStats = {
  periodStart: string | null
  periodEnd: string | null
  totalBookings: number
  totalEarnings: number
  totalMonths: number
  avgMonthlyPrice: number
  firstBooking: string | null
  lastBooking: string | null
  pendingBookings: number
  approvedBookings: number
  completedBookings: number
  cancelledOrRejectedBookings: number
}
