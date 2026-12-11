import { useState } from 'react'
import { ArrowRight, Check, FileText, Upload } from 'lucide-react'
import { validateFile } from './analysis.js'

import { statusLabel } from './skillRoadmap.js'
import PreparationPlanner from './PreparationPlanner.jsx'

export default function MatchWorkspace({ api, profiles, profile, choose, children }) {
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  function pick(next) {
    if (!next || busy) return
    const problem = validateFile(next)
    setError(problem)
    setResult(null)
    setFile(problem ? null : next)
  }
  async function analyze(event) {
    event.preventDefault()
    if (!file || !profile || busy) return
    setBusy(true)
    setResult(null)
    setError('')
    const body = new FormData()
    body.append('resume', file)
    try {
      const response = await fetch(api + '/api/placement/skill-profiles/' + encodeURIComponent(profile.id) + '/analyze', { method: 'POST', body })
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        throw new Error(typeof data?.detail === 'string' ? data.detail : 'The match could not be completed. Try again in a moment.')
      }
      const data = await response.json()
      setResult(data)
    } catch (e) {
      setError(e instanceof TypeError ? 'Could not reach the scoring service. Try again in a moment.' : e.message)
    } finally {
      setBusy(false)
    }
  }
  const criteria = result?.criteria ?? profile.criteria ?? []
  const matched = criteria.filter(c => c.points > 0).length
  const groups = [
    ['AI & machine learning', profiles.filter(p => p.id.startsWith('ai-ml:'))],
    ['Software, data & business', profiles.filter(p => !p.id.startsWith('ai-ml:'))],
  ]
  const scoreDetails = <>
        <p className="muted small">A skill mention earns half points. A résumé statement describing how you used it earns full points. This curated preparation score uses role-specific weights. University notice excerpts provide context. Reviewer-approved posting checks are available separately.</p>
        {criteria.map(c => <div className="criterion" key={c.id}>
          <div><b>{c.label}</b><strong>{result ? c.points + ' / ' : ''}{c.weight} pts</strong></div>
          <p className="muted">{profile.campus_skills.find(skill => skill.id === c.id)?.notice_count ?? 0} related placement notices</p>
          {result && <p className={c.points ? 'hit' : 'miss'}>{c.points ? <><Check size={14}/> <b>{c.status === 'applied' ? 'Use described' : 'Skill mentioned'}</b> · {c.evidence}</> : 'No matching term found'}</p>}
        </div>)}
  </>
  return <div className="match-columns">
    <form className="match-panel match-form" onSubmit={analyze}>
      <h2>Your match setup</h2>
      <label className="field">Target job role
        <select value={profile.id} disabled={busy} onChange={e => { choose(e.target.value); setResult(null); setError('') }}>
          {groups.map(([group, items]) => <optgroup key={group} label={group}>
            {items.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </optgroup>)}
        </select>
      </label>
      <div><h3>Your résumé</h3>
        <label className={'dropzone match-drop ' + (dragging ? 'dragging' : '')}
          onDragOver={e => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
          onDrop={e => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]) }}>
          {file ? <FileText size={26}/> : <Upload size={26}/>}
          <b>{file?.name || 'Choose a résumé or drop it here'}</b>
          <span>{file ? 'Click to replace file' : 'PDF or DOCX · Up to 10 MB'}</span>
          <input aria-label="Upload résumé" type="file" accept=".pdf,.docx" disabled={busy} onChange={e => { pick(e.target.files[0]); e.target.value = '' }}/>
        </label>
      </div>
      {error && <p className="alert" role="alert">{error}</p>}
      <button className="primary" disabled={busy || !file}>{busy ? 'Checking skills…' : 'Check my match'} <ArrowRight size={16}/></button>
    </form>
    <section className="match-panel match-review" aria-live="polite">
      <div className="match-heading">
        <h2>{profile.label}</h2>
        {result && <div className="match-total"><strong>{result.score}<small>/100</small></strong><p>Résumé match score</p></div>}
      </div>
      <div className="match-body">
        <PreparationPlanner key={profile.id} profile={profile} result={result}/>
        <details className="match-sources compact-analysis">
          <summary>{result ? 'Score breakdown and résumé evidence' : 'Scoring criteria'}</summary>
          {result && <p>{matched} of {criteria.length} skill groups found in your résumé.</p>}
          {scoreDetails}
          {result && <details className="match-sources">
            <summary>Evidence by learning topic</summary>
            {(result.roadmap ?? []).map(stage => <div key={stage.id}>
              <h4>{stage.label}</h4>
              <ul>{stage.skills.map(skill => <li key={skill.id}>
                {skill.label} · {statusLabel[skill.status]}
                {skill.evidence && <blockquote className="placement-citation">{skill.evidence}</blockquote>}
              </li>)}</ul>
            </div>)}
          </details>}
        </details>
        <details className="match-sources"><summary>Placement evidence and reading</summary>{children}</details>
      </div>
    </section>
  </div>
}
