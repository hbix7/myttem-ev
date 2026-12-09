const EV_PREFIX_BY_PRINCIPAL: Record<string, string> = {
  UPE: 'UPE',
  PROTON: 'PRO',
  CHARGESINI: 'CHS',
  ZEEKR: 'ZKR',
  SANGITECH: 'SGT',
}

const EV_JOB_TYPE_IDS = ['jt3', 'jt4']

/** EV jobs are numbered by the principal they are for; every other job is JOB-. */
export function jobNoPrefix(isEv: boolean, principalCode?: string): string {
  if (!isEv) return 'JOB'
  return (principalCode && EV_PREFIX_BY_PRINCIPAL[principalCode]) || 'EV'
}

/** Job numbers no longer reveal whether a job is EV, so check the job type instead. */
export function isEvJob(job: { jobTypeId: string; jobNo: string; ev?: unknown }): boolean {
  return EV_JOB_TYPE_IDS.includes(job.jobTypeId) || !!job.ev || /^EV[AI]?-/.test(job.jobNo)
}

export function isEvInstallation(job: { jobTypeId: string; jobNo: string }): boolean {
  return job.jobTypeId === 'jt4' || job.jobNo.startsWith('EVI-')
}

export function isEvAssessment(job: { jobTypeId: string; jobNo: string }): boolean {
  return job.jobTypeId === 'jt3' || job.jobNo.startsWith('EVA-')
}
