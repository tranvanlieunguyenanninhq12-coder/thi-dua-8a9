import { NextResponse } from 'next/server'
import { createServerSupabase } from '@/utils/supabase/server'

export async function GET() {
  try {
    const supabase = createServerSupabase()
    const { error } = await supabase.from('weeks').select('id').limit(1)

    if (error) {
      return NextResponse.json(
        { ok: false, db: 'error', message: error.message, timestamp: new Date().toISOString() },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      )
    }

    return NextResponse.json(
      {
        ok: true,
        db: 'connected',
        region: process.env.VERCEL_REGION || 'sin1',
        timestamp: new Date().toISOString(),
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err: unknown) {
    return NextResponse.json(
      {
        ok: false,
        db: 'error',
        message: err instanceof Error ? err.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
