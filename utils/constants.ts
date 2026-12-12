export const TEN_LOP_CO_DINH = '8A9'
export const TEN_GVCN = 'TRẦN VĂN LIỆU'
export const NAM_HOC = '2026 - 2027'
export const SAO_DO_URL = 'https://thiduanamhoc2627.netlify.app/'
export const STORAGE_BUCKET = 'thi-dua'

export const PERIOD_OPTIONS = [
  'GIỮA HỌC KỲ 1',
  'HỌC KỲ 1',
  'GIỮA HỌC KỲ 2',
  'HỌC KỲ 2',
  'CẢ NĂM',
] as const

export const WEEK_PERIOD_OPTIONS = [
  'GIỮA HỌC KỲ 1',
  'HỌC KỲ 1',
  'GIỮA HỌC KỲ 2',
  'HỌC KỲ 2',
] as const

export type UserRole =
  | 'admin'
  | 'hoc_sinh'
  | 'pho_ky_luat'
  | 'to_truong_1'
  | 'to_truong_2'
  | 'to_truong_3'
  | 'to_truong_4'

export interface SessionUser {
  id: string
  username: string
  full_name: string
  role: UserRole | string
  team_number: number
}

export interface StudentRecord {
  id: string
  student_code?: string | null
  full_name: string
  class_name: string
  team_number: number
  created_at?: string | null
}

export interface WeekRecord {
  id: string
  week_name: string
  semester: string
  period: string
}

export interface ScoreRecord {
  id: string
  student_id: string
  week_id: string
  score: number
  evaluation: 'T' | 'K' | 'TB' | 'Y' | string
  updated_by?: string | null
}

export interface TeamImageRecord {
  id: string
  week_id: string
  team_number: number
  image_url: string
}

export interface DisciplinaryRecord {
  id: string
  content: string
  teacher_name?: string | null
  image_url?: string | null
  creator_name?: string | null
  created_at?: string | null
}

export interface OverviewPayload {
  students: StudentRecord[]
  weeks: WeekRecord[]
  scores: ScoreRecord[]
  teamImages: TeamImageRecord[]
  disciplinary: DisciplinaryRecord[]
  fetchedAt: string
}

export function getAssignedTargetTeam(teamNumber: number): number {
  if (teamNumber === 1) return 2
  if (teamNumber === 2) return 1
  if (teamNumber === 3) return 4
  if (teamNumber === 4) return 3
  return 0
}

export function getRoleLabel(role: string): string {
  switch (role) {
    case 'admin':
      return 'GVCN / Admin'
    case 'pho_ky_luat':
      return 'Phó Kỷ Luật'
    case 'to_truong_1':
      return 'Tổ trưởng Tổ 1'
    case 'to_truong_2':
      return 'Tổ trưởng Tổ 2'
    case 'to_truong_3':
      return 'Tổ trưởng Tổ 3'
    case 'to_truong_4':
      return 'Tổ trưởng Tổ 4'
    case 'hoc_sinh':
      return 'Học sinh'
    default:
      return role
  }
}
