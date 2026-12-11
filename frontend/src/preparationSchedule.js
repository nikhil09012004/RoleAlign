export const MAX_WEEKS = 16
export const DEFAULT_WEEKLY_HOURS = 12

export function assessPreparationTopic(topic, snapshot, confirmation, learning) {
  const status = learning?.listed_only?.includes(topic.id) ? 'listed' : snapshot?.status ?? 'missing'
  const diagnostic = status !== 'applied' && learning?.diagnostics?.[topic.id]
  const recommendation = diagnostic ? 'diagnostic' : { applied: 'review', listed: 'practice', missing: 'learn' }[status]
  const action = confirmation ?? recommendation
  const hours = { learn: topic.hours, practice: Math.ceil(topic.hours / 2),
    diagnostic: Math.min(3, Math.ceil(topic.hours / 3)), review: 1, skip: 0 }[action]
  return { status, action, diagnostic, hours, evidence: snapshot?.evidence }
}

// Input stages are already in prerequisite order. Keep unfinished hours visible
// when the student's weekly availability cannot fit the entire plan.
export function schedulePreparation(modules, curriculum, confirmations, weeklyHours, learning = null) {
  const evidence = new Map(curriculum.flatMap(stage =>
    stage.skills.map(skill => [stage.id + '/' + skill.id, skill])))
  const weeks = []
  const competencies = []
  const groups = new Map()
  let required = 0
  let scheduled = 0
  function allocate(task) {
    let remaining = task.hours
    required += remaining
    while (remaining && scheduled < MAX_WEEKS * weeklyHours) {
      const index = Math.floor(scheduled / weeklyHours)
      const hours = Math.min(remaining, weeklyHours - scheduled % weeklyHours)
      const week = weeks[index] ??= { number: index + 1, hours: 0, tasks: [] }
      remaining -= hours
      scheduled += hours
      week.hours += hours
      week.tasks.push({ ...task, hours, finish: !remaining })
    }
    return remaining
  }

  const deferred = []
  function add(task) {
    const hours = allocate(task)
    const group = groups.get(task.phase) ?? { title: task.phase, hours: 0, deferred: 0, tasks: [] }
    group.hours += task.hours
    group.deferred += hours
    group.tasks.push(task)
    groups.set(task.phase, group)
    if (hours) deferred.push({ ...task, hours })
  }

  for (const module of modules) {
    let diagnosticTask
    function flushDiagnostic() {
      if (diagnosticTask) add(diagnosticTask)
      diagnosticTask = null
    }

    for (const topic of module.topics ?? []) {
      const assessment = assessPreparationTopic(topic, evidence.get(topic.id), confirmations[topic.id], learning)
      const task = { title: topic.title, action: assessment.action, hours: assessment.hours,
        phase: module.phase, check: topic.check }

      if (assessment.action === 'diagnostic') {
        const source = assessment.diagnostic?.evidence
        if (diagnosticTask && source && diagnosticTask.source === source) {
          // The inputs and setup are shared. Each extra competency still
          // gets dedicated time and a separate completion condition.
          task.hours = 1
          diagnosticTask.hours += task.hours
          diagnosticTask.title = module.phase + ' · Combined diagnostic'
          diagnosticTask.check += ' ' + task.check
        } else {
          flushDiagnostic()
          diagnosticTask = { ...task, source }
        }
      } else if (task.hours) {
        flushDiagnostic()
        add(task)
      }
      competencies.push({ ...topic, phase: module.phase, ...assessment, hours: task.hours })
    }
    flushDiagnostic()
    if (module.assignment) {
      const reuse = module.assignment.reuse?.[learning?.project?.kind]
      add({ ...(reuse ?? module.assignment), phase: module.phase, action: 'project' })
    }
  }
  return { weeks, project: learning?.project, groups: [...groups.values()], competencies, required, scheduled, deferred, shortfall: required - scheduled,
    estimatedWeeks: Math.ceil(required / weeklyHours), weeklyHours }
}

export const actionLabels = {
  diagnostic: 'Focused diagnostic', learn: 'Learn', practice: 'Targeted practice', review: 'Competency check', skip: 'Skip after self-check',
  project: 'Assignment',
}

export const assessmentReasons = {
  learn: 'No confirmed evidence for this topic. Try the check and adjust if you already know it.',
  practice: 'The résumé mentions the skill. Practice it in a practical example.',
  diagnostic: 'Related experience suggests familiarity. Use the check to identify any remaining gaps.',
  review: 'Practical evidence or your adjustment supports a short check.',
  skip: 'The student confirmed the check.',
}
