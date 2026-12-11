import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { preparationForProfile } from '../frontend/src/preparationPlans.js'
import { schedulePreparation } from '../frontend/src/preparationSchedule.js'
import { preparationHtml } from '../frontend/src/preparationPdf.js'

const { matrix, reference, recent } = JSON.parse(readFileSync(0, 'utf8'))
const fmt = plan => `${plan.required} h / ${plan.estimatedWeeks} wk`
for (const [id, cases] of Object.entries(matrix)) {
  const profile = { id, label: id, roadmap: cases.beginner.roadmap }
  const { modules } = preparationForProfile(profile)
  const plans = {}
  for (const [scenario, result] of Object.entries(cases)) {
    const config = preparationForProfile(profile, result.learning.technologies)
    const plan = schedulePreparation(config.modules, result.roadmap, {}, 12, result.learning)
    assert.equal(plan.required, schedulePreparation(modules, result.roadmap, {}, 12, result.learning).required, id)
    const sum = (rows, property) => rows.reduce((n, row) => n + row[property], 0)
    assert.ok(plan.required > 0 && plan.required <= 192, id)
    assert.equal(sum(plan.groups, 'hours'), plan.required, id)
    assert.equal(sum(plan.weeks, 'hours'), plan.scheduled, id)
    assert.equal(sum(plan.deferred, 'hours'), plan.shortfall, id)
    assert.match(preparationHtml(profile, plan, config), new RegExp(`${plan.required} hours required`), id)
    assert.match(preparationHtml(profile, plan, config), /Practice a role-specific interview|Revise and rehearse|Practice interviewing/, id)
    plans[scenario] = plan
  }
  assert.equal(plans.unrelated.required, plans.beginner.required, id)
  assert.ok(!plans.listed.project && !plans.listed.competencies.some(t => t.action === 'review' || t.action === 'skip'), id)
  assert.ok(plans.partial.required < plans.beginner.required && plans.strong.required <= plans.partial.required, id)
  assert.ok(plans.partial.project && plans.strong.project, id)
  const first = plans.beginner.competencies[0]
  const confirmed = schedulePreparation(modules, cases.beginner.roadmap, { [first.id]: 'skip' }, 1)
  assert.equal(confirmed.required, plans.beginner.required - first.hours, id)
  assert.equal(confirmed.scheduled, 16, id)
  assert.equal(confirmed.shortfall, confirmed.required - 16, id)
  const used = new Set(plans.beginner.competencies.map(t => t.id.split('/')[0]))
  for (const stage of profile.roadmap.filter(s => used.has(s.id))) {
    assert.ok(stage.prerequisites.every(key => used.has(key)), id)
  }
  const positions = new Map([...used].map((key, index) => [key, index]))
  for (const stage of profile.roadmap.filter(s => positions.has(s.id))) {
    assert.ok(stage.prerequisites.every(key => positions.get(key) < positions.get(stage.id)), id)
  }
  const differences = Object.entries(plans.strong.competencies.reduce((counts, topic) => {
    if (topic.action !== 'learn') counts[topic.action] = (counts[topic.action] ?? 0) + 1
    return counts
  }, {})).map(([action, count]) => `${count} ${action}`).join(', ')
  console.log(`|${id}|${fmt(plans.beginner)}|${fmt(plans.partial)}|${fmt(plans.strong)}|${differences || 'project reuse only'}; project reused|`)
}
const profile = { id: 'data-analyst', label: 'Data Analyst / BI Analyst', roadmap: reference.roadmap }
const plan = schedulePreparation(preparationForProfile(profile).modules, reference.roadmap, {}, 12, reference.learning)
assert.ok(plan.required <= 78)
assert.equal(reference.score, 62.5)
const recentPlan = schedulePreparation(preparationForProfile(profile).modules, recent.roadmap, {}, 12, recent.learning)
const baseline = schedulePreparation(preparationForProfile(profile).modules, recent.roadmap, {}, 12)
assert.ok(recentPlan.required < baseline.required)
for (const group of ['Data cleaning', 'Data analysis']) {
  const tasks = recentPlan.groups.find(g => g.title === group).tasks
  const checks = tasks.filter(task => task.action === 'diagnostic')
  assert.equal(checks.length, 1, group)
  assert.match(checks[0].title, /Combined diagnostic/)
}
for (const id of ['sql/join', 'sql/group-by', 'dashboards/power-bi']) {
  assert.equal(recentPlan.competencies.find(t => t.id === id).action, 'learn', id)
}
assert.equal(recentPlan.groups.reduce((sum, group) => sum + group.hours, 0), recentPlan.required)
assert.match(preparationHtml(profile, recentPlan), new RegExp(`${recentPlan.required} hours required`))
console.log(`85 fixtures passed; recent Data Analyst project ${baseline.required} -> ${recentPlan.required} h`)

