import { useState } from 'react'
import { actionLabels, assessmentReasons, DEFAULT_WEEKLY_HOURS, MAX_WEEKS, schedulePreparation } from './preparationSchedule.js'
import { preparationForProfile } from './preparationPlans.js'
import { printPreparation } from './preparationPdf.js'
import { statusLabel } from './skillRoadmap.js'

export default function PreparationPlanner({ profile, result }) {
  const [availability, setAvailability] = useState(String(DEFAULT_WEEKLY_HOURS))
  const [confirmations, setConfirmations] = useState({})
  const hours = Number(availability)
  const valid = Number.isInteger(hours) && hours >= 1 && hours <= 40
  const config = preparationForProfile(profile, result?.learning?.technologies)
  const plan = schedulePreparation(config.modules, result?.roadmap ?? profile.roadmap,
    confirmations, valid ? hours : DEFAULT_WEEKLY_HOURS, result?.learning)

  const competencyHours = plan.competencies.reduce((total, topic) => total + topic.hours, 0)

  function choose(topic, action) {
    if (action === 'skip' && !window.confirm('Can you complete this check unaided?\n\n' + topic.check)) return
    setConfirmations(current => ({ ...current, [topic.id]: action }))
  }

  if (config.selection.unresolved.length) {
    return <section className="personalized-roadmap">
      <p role="alert">The planner needs a supported configuration for these mandatory technologies · {config.selection.unresolved.join(', ')}.</p>
    </section>
  }

  return <section className="personalized-roadmap">
    <label className="field">Study hours per week
      <input type="number" min="1" max="40" step="1" value={availability}
        aria-invalid={!valid} onChange={event => setAvailability(event.target.value)} />
    </label>
    {!valid ? <p role="alert">Enter 1 to 40 whole hours per week.</p> : <>
      <p><strong>{plan.required} hours remaining</strong> · {plan.estimatedWeeks} weeks at {plan.weeklyHours} hours/week</p>
      {plan.shortfall > 0 && <p className="alert" role="status">
        The workload exceeds {MAX_WEEKS} weeks at this pace. {plan.scheduled} hours fit, and {plan.shortfall} hours remain beyond the window.
      </p>}
      {config.selection.tools.length > 0 && <p className="muted small">Practice stack · {config.selection.tools.join(', ')}</p>}
      {config.selection.required.length > 0 && <p className="muted small">Mandatory technologies · {config.selection.required.join(', ')}</p>}
      <div className="match-roadmap compact-roadmap">
        <h3>Learning roadmap</h3>
        <ol>{plan.groups.map((group, index) => <li key={group.title}>
          <span className="road-marker" aria-hidden="true">{index + 1}</span>
          <details>
            <summary>{group.title} · {group.hours} h</summary>
            <div className="stage-info">
              <ul>{group.tasks.map(task => <li key={task.title}>{task.title} · {task.hours} h</li>)}</ul>
              {group.deferred > 0 && <p>{group.deferred} h beyond week {MAX_WEEKS}</p>}
            </div>
          </details>
        </li>)}</ol>
      </div>
      <button className="ghost" type="button" onClick={() => printPreparation(profile, plan, config)}>Download Roadmap PDF</button>
      <details className="match-sources">
        <summary>View Detailed Roadmap</summary>
        {plan.project && <p><strong>Reuse your existing project</strong> · {plan.project.evidence}</p>}
        <p>{competencyHours} h for learning and competency checks · {plan.required - competencyHours} h for assignments, portfolio and interviews</p>
        <p className="muted small">The PDF opens in your browser’s print dialog. Choose Save as PDF to download it.</p>
        <details className="match-sources">
          <summary>Competency checks and adjustments</summary>
          <p className="muted small">If your résumé leaves out a skill you know, try its check and update the guidance below.</p>
          {plan.competencies.map(topic => <div key={topic.id}>
            <label className="field">
              {topic.title} · {topic.hours} h
              {result && <span className="muted small">Résumé evidence · {statusLabel[topic.status]}</span>}
              {topic.diagnostic && <span className="muted small">{topic.diagnostic.reason} {topic.diagnostic.evidence}</span>}
              <span className="muted small">{assessmentReasons[topic.action]}</span>
              <span className="muted small">{topic.check}</span>
              <select value={topic.action} onChange={event => choose(topic, event.target.value)}>
                {['learn', ...(topic.diagnostic ? ['diagnostic'] : []), 'practice', 'review', 'skip'].map(action => <option key={action} value={action}>{actionLabels[action]}</option>)}
              </select>
            </label>
            {topic.resource && <a className="small" href={topic.resource[1]} target="_blank" rel="noreferrer">{topic.resource[0]}</a>}
          </div>)}
        </details>
        <details className="match-sources">
          <summary>Weekly schedule · {plan.scheduled} hours</summary>
          {plan.weeks.map(week => <div key={week.number}>
            <h4>Week {week.number} · {week.hours} h</h4>
            <ul>{week.tasks.map(task => <li key={task.title}>{task.hours} h · {actionLabels[task.action]} · {task.title}
              {task.finish && <div className="muted small">{task.check}</div>}</li>)}</ul>
          </div>)}
          {plan.deferred.length > 0 && <><h4>After week {MAX_WEEKS}</h4>
            <ul>{plan.deferred.map(task => <li key={task.title}>{task.hours} h · {task.title}</li>)}</ul></>}
        </details>
      </details>
    </>}
  </section>
}
