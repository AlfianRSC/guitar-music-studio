
import { supabase } from './supabase'

export async function logPracticeActivity({
  activityType,
  title,
  details = {},
}) {
  if (!supabase) return

  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) throw userError
    if (!user) return

    const { error } = await supabase
      .from('practice_progress')
      .insert({
        user_id: user.id,
        activity_type: activityType,
        title,
        details,
        completed_at: new Date().toISOString(),
      })

    if (error) throw error

    console.log(`Riwayat latihan tersimpan: ${title}`)
  } catch (error) {
    console.error('Gagal menyimpan riwayat latihan:', error)
  }
}
