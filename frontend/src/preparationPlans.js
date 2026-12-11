import { analystPreparation } from './analystPreparation.js'
import { ragPreparation } from './ragPreparation.js'
import { preparationFor } from './rolePreparation.js'
import { exerciseFor } from './skillExercises.js'
import { adaptTechnology } from './roadmapTechnology.js'

const curatedPlans = {
  'data-analyst': analystPreparation,
  'ai-ml:rag': ragPreparation,
}

export function preparationForProfile(profile, technologyEvidence) {
  return adaptTechnology(basePreparation(profile), profile, technologyEvidence)
}

function basePreparation(profile) {
  if (Object.hasOwn(curatedPlans, profile.id)) return curatedPlans[profile.id]

  const stages = profile.roadmap ?? []
  const { hours, final } = preparationFor(profile.id, stages)
  const byId = new Map(stages.map(stage => [stage.id, stage]))
  const included = new Set()

  function include(stage) {
    if (included.has(stage.id)) return
    stage.prerequisites.forEach(id => include(byId.get(id)))
    included.add(stage.id)
  }
  stages.filter(stage => stage.priority === 'Essential').forEach(include)

  const references = profile.references ?? []
  const resource = references[0] ? [references[0].label, references[0].url] : null
  const modules = stages.filter(stage => included.has(stage.id)).map(stage => {
    const budget = hours[stage.id]
    const count = stage.skills.length
    const exercise = exerciseFor(profile.id, stage.id)
    return {
      phase: stage.label,
      topics: stage.skills.map((skill, index) => {
        const tool = skill.options?.[0] ?? skill.label
        const campus = profile.campus_skills?.find(item => item.id === stage.criterion_id)
        const basis = campus?.evidence?.length
          ? 'Curated practice for a skill group with university notice evidence'
          : stage.criterion_id ? 'Curated role checklist' : 'Learning prerequisite or core practice'
        return {
          id: stage.id + '/' + skill.id, title: tool, tools: skill.options, exercise,
          hours: Math.floor(budget / count) + (index < budget % count ? 1 : 0),
          basis, resource,
          check: 'Demonstrate ' + tool + ' in your own example. ' + exercise,
        }
      }),
    }
  })
  const [title, portfolioHours, brief, acceptance] = final
  const interview = 'Give a five-minute project walkthrough. Explain one decision and one failure, and solve a practical question from a core competency that still needs work.'
  modules.push({
    phase: 'Portfolio and interview preparation',
    assignment: {
      title, hours: portfolioHours, check: brief + ' ' + acceptance,
      reuse: {
        role: {
          title: 'Improve your existing project for the portfolio',
          hours: Math.ceil(portfolioHours / 2),
          check: 'Use one unresolved roadmap check to add a missing feature, test or analysis. Document the result. ' + acceptance,
        },
      },
    },
  }, {
    phase: 'Portfolio and interview preparation',
    assignment: { title: 'Practice a role-specific interview', hours: 8, check: interview },
  })
  return {
    modules, portfolio: brief + ' ' + acceptance, interview,
    exclusions: stages.filter(stage => !included.has(stage.id))
      .map(stage => stage.label + ' · Additional depth outside the core placement plan.'),
    industry: references.map(reference => [reference.label, reference.url, (reference.skills ?? []).join(', ')]),
  }
}
