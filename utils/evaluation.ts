import type { ScoreRecord, StudentRecord, WeekRecord } from './constants'

export type EvaluationCode = 'T' | 'K' | 'TB' | 'Y'

export function calculateEvaluation(score: number): EvaluationCode {
  if (score < 50) return 'Y'
  if (score <= 64) return 'TB'
  if (score <= 79) return 'K'
  return 'T'
}

export function sanitizeScore(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : parseFloat(String(raw ?? ''))
  if (!Number.isFinite(num)) return 0
  const clamped = Math.max(0, Math.min(200, num))
  return Math.round(clamped * 10) / 10
}

export function getEvaluationBadgeClass(evalCode: string): string {
  switch (evalCode) {
    case 'T':
      return 'bg-emerald-100 text-emerald-700 border border-emerald-200'
    case 'K':
      return 'bg-sky-100 text-sky-700 border border-sky-200'
    case 'TB':
      return 'bg-amber-100 text-amber-800 border border-amber-200'
    default:
      return 'bg-rose-100 text-rose-700 border border-rose-200'
  }
}

export function filterWeeksByPeriod(weeks: WeekRecord[], selectedPeriod: string): WeekRecord[] {
  return weeks.filter((w) => {
    const pUp = (w.period || '').toUpperCase()
    const nUp = (w.week_name || '').toUpperCase()
    if (selectedPeriod === 'GIỮA HỌC KỲ 1') {
      return pUp.includes('GIỮA HỌC KỲ 1') || nUp.includes('GIỮA HỌC KỲ 1')
    }
    if (selectedPeriod === 'HỌC KỲ 1') {
      return w.semester === 'HK1' || pUp.includes('HỌC KỲ 1') || nUp.includes('HỌC KỲ 1')
    }
    if (selectedPeriod === 'GIỮA HỌC KỲ 2') {
      return pUp.includes('GIỮA HỌC KỲ 2') || nUp.includes('GIỮA HỌC KỲ 2')
    }
    if (selectedPeriod === 'HỌC KỲ 2') {
      return w.semester === 'HK2' || pUp.includes('HỌC KỲ 2') || nUp.includes('HỌC KỲ 2')
    }
    if (selectedPeriod === 'CẢ NĂM') return true
    return false
  })
}

export interface WeekAnalytics {
  totalStudents: number
  classAvg: number
  counts: Record<EvaluationCode, number>
  teamRanking: Array<{
    teamNumber: number
    avgScore: number
    memberCount: number
    goodCount: number
  }>
  leadingTeam: number | null
}

export function computeWeekAnalytics(
  students: StudentRecord[],
  scores: ScoreRecord[],
  weekId: string
): WeekAnalytics {
  const scoreMap = new Map<string, { score: number; evaluation: EvaluationCode }>()
  for (const sc of scores) {
    if (sc.week_id === weekId) {
      const sVal = Number(sc.score)
      scoreMap.set(sc.student_id, {
        score: Number.isFinite(sVal) ? sVal : 100,
        evaluation: calculateEvaluation(Number.isFinite(sVal) ? sVal : 100),
      })
    }
  }

  const counts: Record<EvaluationCode, number> = { T: 0, K: 0, TB: 0, Y: 0 }
  const teamTotals = new Map<number, { sum: number; count: number; goodCount: number }>()
  let totalSum = 0

  for (const st of students) {
    const entry = scoreMap.get(st.id) || { score: 100, evaluation: 'T' as EvaluationCode }
    totalSum += entry.score
    counts[entry.evaluation] += 1

    const t = Number(st.team_number) || 1
    const curr = teamTotals.get(t) || { sum: 0, count: 0, goodCount: 0 }
    curr.sum += entry.score
    curr.count += 1
    if (entry.evaluation === 'T') curr.goodCount += 1
    teamTotals.set(t, curr)
  }

  const teamRanking = Array.from(teamTotals.entries())
    .map(([teamNumber, info]) => ({
      teamNumber,
      avgScore: info.count > 0 ? Math.round((info.sum / info.count) * 10) / 10 : 100,
      memberCount: info.count,
      goodCount: info.goodCount,
    }))
    .sort((a, b) => b.avgScore - a.avgScore || a.teamNumber - b.teamNumber)

  return {
    totalStudents: students.length,
    classAvg:
      students.length > 0 ? Math.round((totalSum / students.length) * 10) / 10 : 100,
    counts,
    teamRanking,
    leadingTeam: teamRanking.length > 0 ? teamRanking[0].teamNumber : null,
  }
}
