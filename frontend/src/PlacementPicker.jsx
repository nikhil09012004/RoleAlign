import MatchWorkspace from './MatchWorkspace.jsx'
import { useEffect, useState } from 'react'
import { criterionLabel, evidenceSections } from './placement.js'
import { validateFile } from './analysis.js'

export function usePlacementData(api, path) {
  const [state, setState] = useState({ path: null })
  useEffect(() => {
    if (!path) return
    const request = new AbortController()
    async function load() {
      try {
        const response = await fetch(`${api}${path}`, { signal: request.signal })
        if (!response.ok) throw new Error('Placement evidence is unavailable. Please try again.')
        const data = await response.json()
        if (!request.signal.aborted) setState({ path, data })
      } catch {
        if (!request.signal.aborted) setState({ path, error: 'Placement evidence is unavailable. Please try again.' })
      }
    }
    load()
    return () => request.abort()
  }, [api, path])
  return state.path === path ? state : {}
}

export default function PlacementPicker({ api }) {
  const { data, error } = usePlacementData(api, '/api/placement/target-roles')
  const skills = usePlacementData(api, '/api/placement/skill-profiles')
  const [roleId, setRoleId] = useState('')
  const selected = data?.roles.find(role => role.id === roleId)
  const profile = data?.preparation_roles?.find(role => role.id === roleId)
  const skillProfiles = skills.data?.profiles.flatMap(role =>
    role.specialties?.length
      ? role.specialties.map(specialty => ({ ...specialty, id: `${role.id}:${specialty.id}` }))
      : [role]
  ) ?? []
  const [target, setTarget] = useState('full-stack')
  const skillProfile = skillProfiles.find(role => role.id === target) ?? skillProfiles[0]

  return <main className="match-page">
    <header className="match-intro"><h1>Résumé match</h1>
      <p>See how your skills line up with your target role.</p>
    </header>
    {skills.error && <p role="alert">{skills.error}</p>}
    {!skills.data && !skills.error && <p role="status">Loading skill profiles…</p>}
    {skillProfile && <MatchWorkspace api={api} profiles={skillProfiles} profile={skillProfile} choose={setTarget}>
      <SkillProfile profile={skillProfile}/>
    </MatchWorkspace>}
    <section className="match-guides">
      <details>
        <summary>Existing résumé checks and preparation guides</summary>
        {error && <p role="alert">{error}</p>}
        {!data && !error && <p role="status">Loading existing checks…</p>}
        {data?.roles.length === 0 && <p>No existing résumé checks are available.</p>}
        <div className="target-role-grid">
          {data?.roles.map(role => <button type="button" key={role.id} className="ghost target-role"
            aria-pressed={roleId === role.id} onClick={() => setRoleId(role.id)}>
            <strong>{role.label}</strong>
            <span>{role.checklist.criteria.length} {role.checklist.kind === 'role_benchmark' ? 'benchmark criteria' : 'reviewed criteria'}</span>
          </button>)}
          {data?.preparation_roles?.map(role => <button type="button" key={role.id} className="ghost target-role"
            aria-pressed={roleId === role.id} onClick={() => setRoleId(role.id)}>
            <strong>{role.label}</strong><span>Preparation guide</span>
          </button>)}
        </div>
      </details>
    </section>

    {selected && <section className="results" aria-live="polite">
      <PlacementAnalysis key={selected.id} api={api} role={selected} />
    </section>}
    {profile && <section className="results card" aria-live="polite">
      <h2>{profile.label}</h2>
      <p className="muted">Preparation guide based on university notices. Scoring requires a reviewed checklist for this role.</p>
      <h3>Core skills to prepare</h3>
      <ul>{profile.core.map(skill => <li key={skill}>{skill}</li>)}</ul>
      <h3>Good to have</h3>
      <ul>{profile.good_to_have.map(skill => <li key={skill}>{skill}</li>)}</ul>
      {profile.evidence.map(evidence => <details key={evidence.source_filename}>
        <summary>{evidence.company}</summary>
        <Citations citations={[evidence]} />
      </details>)}
    </section>}
  </main>
}

function SkillProfile({ profile }) {
  return <section>
    <h3>Skills found in placement notices</h3>
    <p className="muted">Examples include requirements, preferred skills, and responsibilities. Expand a skill to see the employer's wording.</p>
    {profile.campus_skills.length === 0 && <p>No skills were found in the available role-specific notice text.</p>}
    {profile.campus_skills.map(skill => <details key={skill.id}>
      <summary>{skill.label} · {skill.notice_count} {skill.notice_count === 1 ? 'notice' : 'notices'}</summary>
      {skill.evidence.map(source => <blockquote className="placement-citation" key={source.filename}>
        <p>{source.quote}</p>
        <footer className="muted small">{[source.company, source.title, source.drive_code || source.filename].filter(Boolean).join(' · ')}</footer>
      </blockquote>)}
    </details>)}
    <h3>Skills from online references</h3>
    {profile.references.map(reference => <div key={reference.url}>
      <ul>{reference.skills.map(skill => <li key={skill}>{skill}</li>)}</ul>
      <p><a href={reference.url} target="_blank" rel="noreferrer">{reference.label}</a></p>
    </div>)}
  </section>
}

function Citations({ citations }) {
  return citations.map((cite, index) => <blockquote className="placement-citation" key={index}>
    <p>{cite.quote}</p>
    <footer className="muted small">{cite.source_filename} · visible-text {cite.start_line === cite.end_line
      ? `line ${cite.start_line}` : `lines ${cite.start_line}–${cite.end_line}`}</footer>
  </blockquote>)
}

function AdditionalEvidence({ evidence, checklist }) {
  const scored = new Set(checklist.criteria.map(item => item.id))
  const sections = evidenceSections.map(([key, title]) => ({
    key,
    title: key === 'required' ? 'Additional requirements from the notice' : title,
    items: (evidence?.[key] ?? []).filter(item => !item.criterion_ids.some(id => scored.has(id))),
  })).filter(section => section.items.length)
  if (!sections.length) return null

  return <section>
    <h3>Additional evidence from this employer</h3>
    <p className="muted">These items are for reference and do not affect your score.</p>
    {sections.map(({ key, title, items }) => <div key={key}>
      <h4>{title}</h4>
      {items.map(item => <details key={item.id}>
        <summary>{criterionLabel(item)}</summary>
        {item.branches.flat().map(option =>
          <Citations key={option.observation_id} citations={option.citations} />)}
      </details>)}
    </div>)}
  </section>
}

function PlacementAnalysis({ api, role }) {
  const { checklist, reviewed_checklist: reviewed } = role
  const benchmark = checklist.kind === 'role_benchmark'
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    const problem = validateFile(file)
    if (problem) { setError(problem); return }
    setBusy(true)
    setResult(null)
    setError('')
    const body = new FormData()
    body.append('resume', file)
    body.append('checklist_version', checklist.version)
    try {
      const response = await fetch(api + '/api/placement/target-roles/' + encodeURIComponent(role.id) + '/analyze', { method: 'POST', body })
      const data = await response.json()
      if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Analysis unavailable.')
      setResult(data)
    } catch (failure) { setError(failure.message) } finally { setBusy(false) }
  }
  return <section className="card">
    <h2>{role.label}</h2>
    <p className="muted">{benchmark ? `Role benchmark with a separate reviewed ${role.company} checklist for reference.` : 'Provisional family with reviewed evidence from one company.'}</p>
    <details><summary>University placement evidence</summary>
      <p>{role.company} · {role.original_title}</p>
      <p>{role.coverage.observations} role observations · {role.coverage.withheld_observations} withheld</p>
      {(reviewed ?? checklist).criteria.map(item => <div key={item.id}>
        <strong>{item.skill}</strong>
        {item.options.map(option => <Citations key={option.observation_id} citations={option.citations} />)}
      </div>)}
    </details>
    <h3>Skills included in your score</h3>
    <ul>{checklist.criteria.map(c => <li key={c.id}>
      {c.rationale ? <details><summary>{c.skill} · {c.weight}%</summary><p>{c.rationale}</p></details> : c.skill}
    </li>)}</ul>
    {benchmark ? <p>Benchmark weights reflect preparation priorities. Expand each skill to see its evidence. <a href={checklist.market_source}>{checklist.market_label}</a></p>
      : <p>This score covers the reviewed checklist for this posting.</p>}
    {checklist.good_to_have?.length > 0 && <section>
      <h3>Good to have</h3>
      <p className="muted">These skills depend on the employer’s stack and sit outside this benchmark score.</p>
      <ul>{checklist.good_to_have.map(skill => <li key={skill}>{skill}</li>)}</ul>
    </section>}
    {benchmark ? <details>
      <summary>More evidence from this employer</summary>
      <AdditionalEvidence evidence={role.evidence} checklist={reviewed ?? checklist} />
    </details> : <AdditionalEvidence evidence={role.evidence} checklist={reviewed ?? checklist} />}
    <form onSubmit={submit}>
      <label className="field">Upload your résumé (PDF or DOCX, up to 10 MB)
        <input type="file" accept=".pdf,.docx" disabled={busy} onChange={e => {
          setFile(e.target.files?.[0]); setResult(null); setError('')
        }} />
      </label>
      <button className="primary" disabled={!file || busy}>{busy ? 'Analyzing…' : benchmark ? 'Analyze against role benchmark' : 'Analyze against reviewed skills'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {result && <>
      <h3>{benchmark ? `${role.label} benchmark match` : 'Checklist match'} · {result.score}%</h3>
      <p>{result.earned} of {result.possible} points. Listed skills receive full credit and narrative-only matches receive half credit.</p>
      {result.criteria.map(c => <details key={c.id} open>
        <summary>{c.skill} · {{ matched: 'Matched', partial: 'Partially matched', not_found: 'Not found in your resume' }[c.status]}{benchmark && ` · ${c.weighted_points}/${c.weight} points`}</summary>
        {c.evidence && <p>Résumé evidence · {c.evidence}</p>}
        {c.rationale && <p>{c.rationale}</p>}
        {c.options.map(o => <Citations key={o.observation_id} citations={o.citations} />)}
      </details>)}
      {result.criteria.some(c => c.status !== 'matched') && <>
        <h4>Improvement priorities</h4>
        <ul>{result.criteria.filter(c => c.status !== 'matched').map(c => <li key={c.id}>
          {c.skill} · {c.status === 'partial' ? 'Identify where you used this skill and describe your contribution.' : 'If you have relevant experience, add a specific example to your résumé.'}
        </li>)}</ul>
      </>}
    </>}
  </section>
}
