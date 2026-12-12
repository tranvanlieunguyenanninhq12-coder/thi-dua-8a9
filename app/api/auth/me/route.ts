import { NextResponse } from 'next/server'
import { getSessionUser } from '@/utils/auth'

export async function GET() {
  const user = await getSessionUser()
  if (!user) {
    return NextResponse.json(
      { user: null },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }
  return NextResponse.json(
    { user },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  )
}
