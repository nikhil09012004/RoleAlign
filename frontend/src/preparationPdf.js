import { actionLabels, assessmentReasons, MAX_WEEKS } from './preparationSchedule.js'
import { statusLabel } from './skillRoadmap.js'
import { preparationForProfile } from './preparationPlans.js'

const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const list = entries => '<ul>' + entries.map(entry => '<li>' + entry + '</li>').join('') + '</ul>'
const link = ([title, url]) => {
  const safe = /^https:\/\//i.test(url)
  return safe ? '<a href="' + escape(url) + '">' + escape(title) + '</a>' : escape(title)
}

export function preparationHtml(profile, plan, config = preparationForProfile(profile)) {
  const { exclusions, industry, verifiedOn, portfolio, interview, selection } = config
  const syllabus = plan.competencies.map(topic => {
    const detail = topic.evidence ? ' <em>Résumé evidence: ' + escape(topic.evidence) + '</em>' : ''
    const diagnostic = topic.diagnostic ? '<em>' + escape(topic.diagnostic.reason) + ' ' + escape(topic.diagnostic.evidence) + '</em>' : ''
    return '<strong>' + escape(topic.title) + '</strong> · ' + actionLabels[topic.action] +
      ' · ' + topic.hours + ' h<br>Résumé status: ' + statusLabel[topic.status] + ' · ' + escape(topic.basis) + ' · ' + (topic.resource ? link(topic.resource) : 'Use the stage check below.') + '<br>' + assessmentReasons[topic.action] + detail + diagnostic
  })
  const schedule = plan.weeks.map(week => '<section><h3>Week ' + week.number + ' · ' +
    week.hours + ' h</h3>' + list(week.tasks.map(task => task.hours + ' h · ' +
      escape(task.phase) + ' · ' + actionLabels[task.action] + ' · ' + escape(task.title) +
      (task.finish ? '<br><strong>Completion check:</strong> ' + escape(task.check) : ' (continues next week or after the scheduled window)'))) + '</section>')
  const campus = (profile.campus_skills ?? []).flatMap(skill =>
    skill.evidence.map(item => escape(skill.label) + ' · ' + escape(item.company) + ' · ' + escape(item.title) + ' · ' +
      escape(item.drive_code || item.filename) + '<br>' + escape(item.quote)))
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<title>ResumeX - ${escape(profile.label)} preparation plan</title>
<style>
@page { size: A4; margin: 16mm; }
* { box-sizing:border-box; }
body { margin:0 auto; max-width: 760px; color:#172238; font: 10.5pt/1.45 system-ui, sans-serif; overflow-wrap:anywhere; }
header { border-bottom: 2px solid #294c87; padding-bottom: 12px; }
h1 { font-size: 22pt; margin: 4px 0; }
h2 { font-size: 15pt; color:#294c87; margin: 18px 0 7px; }
h3 { font-size: 11pt; margin: 10px 0 0; }
h2,h3 { break-after:avoid; }
ul { margin:4px 0 9px; padding-left:18px; }
li { break-inside:avoid; margin:4px 0; }
a { color:#224985; }
em { display:block; color:#45546b; }
</style>
<body><header><strong>ResumeX · Placement preparation</strong><h1>${escape(profile.label)}</h1>
<div>${plan.estimatedWeeks} weeks estimated · ${plan.required} hours required · ${plan.weeklyHours} hours/week</div>
<div>${plan.scheduled} hours scheduled · ${MAX_WEEKS}-week maximum · 192-hour default budget</div>
${selection.tools.length ? '<div>Practice stack · ' + escape(selection.tools.join(', ')) + '</div>' : ''}
${selection.required.length ? '<div>Mandatory technologies · ' + escape(selection.required.join(', ')) + '</div>' : ''}</header>
<p>Default pace is two hours a day, six days a week. This plan develops placement skills through practice and revision. Readiness depends on completing the checks and producing the portfolio evidence.</p>
${plan.shortfall ? '<p><strong>Time shortfall:</strong> ' + plan.shortfall + ' hours remain after week 16. Required work beyond the window is listed below.</p>' : ''}
<h2>Roadmap modules</h2>
${list(plan.groups.map(group => escape(group.title) + ' · ' + group.hours + ' h' + (group.deferred ? ' · ' + group.deferred + ' h beyond week 16' : '')))}
<h2>Essential syllabus and evidence</h2>
<p>Demonstrated skills get a competency check. Related project evidence gets a focused diagnostic, and mentions get targeted practice. Skills absent from the résumé start with learning unless the student adjusts the plan.</p>
${list(syllabus)}
<h2>Weekly schedule and completion checks</h2>${schedule.join('')}
<h2>Portfolio and interview preparation</h2>
${plan.project ? '<p><strong>Reuse your existing project:</strong> ' + escape(plan.project.evidence) + '</p>' : '<p>' + escape(portfolio) + '</p>'}
<p>${escape(interview)}</p>
<h2>Omitted or deferred work</h2>
${list([...exclusions.map(escape), ...plan.competencies.filter(topic => topic.action === 'skip')
  .map(topic => escape(topic.title) + ' · Student confirmed completion check.'),
  ...plan.deferred.map(task => escape(task.title) + ' · ' + task.hours + ' hours beyond the 16-week window.')])}
<h2>University placement evidence</h2>
<p>Role-specific excerpts from the university placement HTML corpus.</p>
${campus.length ? list(campus) : '<p>This profile supplied no university excerpts.</p>'}
<h2>Industry and learning references</h2><p>${verifiedOn ? `Research verified ${verifiedOn}.` : 'References from the existing role profile.'}</p>
${list(industry.map(item => link(item) + ' · ' + escape(item[2])))}
</body></html>`
}

export function printPreparation(profile, plan, config) {
  const frame = document.createElement('iframe')
  frame.title = 'Printable preparation plan'
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0'
  frame.onload = () => {
    const printable = frame.contentWindow
    printable.addEventListener('afterprint', () => frame.remove(), { once: true })
    printable.print()
  }
  frame.srcdoc = preparationHtml(profile, plan, config)
  document.body.append(frame)
}
