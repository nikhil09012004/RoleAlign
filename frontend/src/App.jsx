import { useRef, useState } from 'react'
import PlacementPicker from './PlacementPicker.jsx'
import PlacementReviewer from './PlacementReviewer.jsx'
import PlacementRoleBrowser from './PlacementRoleBrowser.jsx'
import { AlertCircle, ArrowRight, CircleCheck, FileText, Lightbulb, RotateCcw, ShieldCheck, Target, Upload, X } from 'lucide-react'
import {
  adviceNote, breakdownRows, evidenceDetail, evidenceSections, experienceLine, recommendationSections,
  scoreTone, skillGroups, statusLabel, validateFile, validateForm,
} from './analysis.js'

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8022'

async function analyzeResume({ file, role, jobDescription, signal }) {
  const body = new FormData()
  body.append('resume', file)
  body.append('role', role.trim())
  body.append('job_description', jobDescription.trim())
  const response = await fetch(`${API}/api/analyze`, { method: 'POST', body, signal })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : `Analysis failed (${response.status}).`)
  return data
}

export default function App() {
  const [mode, setMode] = useState(() => window.location.hash === '#jd-roles' ? 'jd-roles' : 'placement')
  const [file, setFile] = useState(null)
  const [role, setRole] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [drag, setDrag] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const activeRequest = useRef(null)

  function invalidate() {
    activeRequest.current?.abort()
    activeRequest.current = null
    setBusy(false)
    setResult(null)
    setError('')
  }

  if (window.location.hash === '#placement-review') return <PlacementReviewer api={API} />

  function selectMode(nextMode) {
    if (nextMode === mode) return
    invalidate()
    if (nextMode === 'jd-roles' || window.location.hash === '#jd-roles') {
      const base = window.location.pathname + window.location.search
      window.history.replaceState(null, '', nextMode === 'jd-roles' ? base + '#jd-roles' : base)
    }
    setMode(nextMode)
  }

  function choose(files) {
    const picked = files?.[0]
    invalidate()
    if (!picked) { setFile(null); return }
    const problem = validateFile(picked)
    setError(problem)
    setFile(problem ? null : picked)
  }

  async function submit(event) {
    event.preventDefault()
    invalidate()
    const problem = validateForm({ file, role, jobDescription })
    if (problem) { setError(problem); return }
    const request = new AbortController()
    activeRequest.current = request
    setBusy(true)
    try {
      const next = await analyzeResume({ file, role, jobDescription, signal: request.signal })
      if (request.signal.aborted) return
      setResult(next)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      if (!request.signal.aborted) setError(e.message)
    } finally {
      if (activeRequest.current === request) { activeRequest.current = null; setBusy(false) }
    }
  }

  return <div className="app">
    <header className="topbar">
      <div className="brand"><span className="brand-mark">R</span><span>Resume<span className="brand-x">X</span></span></div>
      <nav className="placement-mode" aria-label="ResumeX mode">
        <button type="button" className="ghost" aria-pressed={mode === 'placement'} onClick={() => selectMode('placement')}>Role match</button>
        <button type="button" className="ghost" aria-pressed={mode === 'manual'} onClick={() => selectMode('manual')}>Custom JD</button>
        <button type="button" className="ghost" aria-pressed={mode === 'jd-roles'} onClick={() => selectMode('jd-roles')}>Browse roles</button>
      </nav>
    </header>
    {mode === 'placement' && <PlacementPicker api={API} />}
    {mode === 'jd-roles' && <PlacementRoleBrowser api={API} />}
    <main className="layout" hidden={mode !== 'manual'} style={mode !== 'manual' ? { display: 'none' } : undefined}>
      <form className="card input-card" onSubmit={submit}>
        <h1>Analyze your résumé</h1>
        <p className="muted">Upload your résumé, name the role and paste the job description. ResumeX scores the match, shows skill gaps and suggests what to improve.</p>
        <label className={`dropzone ${drag ? 'dragging' : ''} ${file ? 'has-file' : ''}`}
          onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); choose(e.dataTransfer.files) }}>
          <input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e => choose(e.target.files)} />
          {file ? <FileText size={22}/> : <Upload size={22}/>}
          <b>{file ? file.name : 'Drop your résumé here'}</b>
          <span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · ready` : 'or browse · PDF or DOCX · up to 10 MB'}</span>
        </label>
        {file && <button type="button" className="ghost" onClick={e => { e.currentTarget.form.querySelector('input[type=file]').value = ''; choose([]) }}>Remove résumé</button>}
        <label className="field">Target job role
          <input value={role} onChange={e => { invalidate(); setRole(e.target.value) }} placeholder="e.g. Backend Developer" maxLength={120} />
        </label>
        <label className="field">Job description
          <textarea value={jobDescription} onChange={e => { invalidate(); setJobDescription(e.target.value) }} rows={10} maxLength={30000}
            placeholder="Paste the full job description: responsibilities, required and preferred skills, experience and education." />
          <small className="muted">{jobDescription.trim().length.toLocaleString()} characters</small>
        </label>
        {error && <div className="alert" role="alert"><AlertCircle size={16}/><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="Dismiss"><X size={14}/></button></div>}
        <button className="primary" disabled={busy}>{busy ? <><span className="spinner"/> Analyzing… this can take up to a minute</> : <>Analyze résumé <ArrowRight size={16}/></>}</button>
        <p className="privacy"><ShieldCheck size={14}/> Your résumé is processed for this analysis only and is not stored.</p>
      </form>
      <section className="results" aria-live="polite">
        {result ? <Results result={result} onReset={() => setResult(null)} /> : <EmptyState busy={busy} />}
      </section>
    </main>
  </div>
}

function EmptyState({ busy }) {
  return <div className="card empty">
    {busy ? <><span className="spinner large"/><h2>Analyzing your résumé</h2><p className="muted">Reading the résumé, extracting the job requirements once, matching evidence and preparing advice.</p></>
      : <><Target size={28}/><h2>Your results will appear here</h2><p className="muted">You’ll get an explainable match score, matched and missing skills, your résumé’s strengths and specific next steps.</p></>}
  </div>
}

function Results({ result, onReset }) {
  const tone = scoreTone(result.score.overall)
  const note = adviceNote(result)
  const experience = experienceLine(result.experience)
  return <div className="result-stack">
    <div className={`card score-card ${tone}`}>
      <ScoreRing value={result.score.overall} />
      <div className="score-text">
        <span className={`pill ${tone}`}>{result.score.label}</span>
        <h2>{result.role}</h2>
        <p>{result.summary}</p>
        <button type="button" className="ghost" onClick={onReset}><RotateCcw size={14}/> New analysis</button>
      </div>
    </div>

    <div className="card">
      <h3>Score breakdown</h3>
      {breakdownRows(result.score).map(row => <div className="bar-row" key={row.key}>
        <span>{row.label}</span><div className="bar"><i style={{ width: `${row.percent}%` }} /></div><b>{row.text}</b>
      </div>)}
      {experience && <p className="muted small">{experience}</p>}
      <details><summary>How this score is calculated</summary><p>{result.score.method}</p>{result.score.explanation && result.score.explanation !== result.score.method && <p>{result.score.explanation}</p>}</details>
    </div>

    <div className="card">
      <h3>Skills match</h3>
      <div className="skill-grid">
        {skillGroups(result).map(group => <div className={`skill-group ${group.tone}`} key={group.key}>
          <h4>{group.title} <span>{group.items.length}</span></h4>
          {group.items.length ? <ul>{group.items.map(item => <li key={item.skill}>
            <b>{item.skill}</b>
            <small>{group.key === 'preferred' ? `${statusLabel(item.status)} · ` : ''}{evidenceDetail(item)}</small>
          </li>)}</ul> : <p className="muted small">{group.empty}</p>}
        </div>)}
      </div>
      <p className="muted small note">{result.notes?.[0]}</p>
    </div>

    {result.skill_gaps.length > 0 && <div className="card">
      <h3>Skill gaps to address</h3>
      <div className="gap-list">{result.skill_gaps.map(gap => <div className="gap" key={gap.skill}>
        <div className="gap-head"><b>{gap.skill}</b><span className={`pill ${gap.status === 'partial' ? 'moderate' : 'low'}`}>{statusLabel(gap.status)}</span><span className="pill neutral">{gap.importance}</span></div>
        <dl><dt>Job requires</dt><dd>{gap.job_requires}</dd><dt>Your résumé shows</dt><dd>{gap.resume_shows}</dd><dt>What to do</dt><dd>{gap.recommendation}</dd></dl>
      </div>)}</div>
    </div>}

    {result.strengths.length > 0 && <div className="card">
      <h3><CircleCheck size={17}/> Strengths for this role</h3>
      <ul className="plain">{result.strengths.map(item => <li key={item}>{item}</li>)}</ul>
    </div>}

    {evidenceSections(result).length > 0 && <div className="card">
      <h3>Relevant evidence from your résumé</h3>
      {evidenceSections(result).map(section => <div className="evidence" key={section.key}>
        <h4>{section.title}</h4>
        {section.items.map((item, i) => <div className="evidence-item" key={`${section.key}-${i}`}>
          <b>{item.title}</b>{item.meta && <small>{item.meta}</small>}{item.detail && <p>{item.detail}</p>}
          {item.tags.length > 0 && <div className="tags">{item.tags.map(tag => <span key={tag}>{tag}</span>)}</div>}
        </div>)}
      </div>)}
    </div>}

    {recommendationSections(result).length > 0 && <div className="card">
      <h3><Lightbulb size={17}/> Recommendations</h3>
      {note && <p className="muted small">{note}</p>}
      <div className="rec-grid">{recommendationSections(result).map(section => <div key={section.key}>
        <h4>{section.title}</h4><ol>{section.items.map(item => <li key={item}>{item}</li>)}</ol>
      </div>)}</div>
    </div>}
  </div>
}

function ScoreRing({ value }) {
  const radius = 52, circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - Math.max(0, Math.min(100, value)) / 100)
  return <div className="ring" role="img" aria-label={`Match score ${value} out of 100`}>
    <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r={radius} className="track"/><circle cx="60" cy="60" r={radius} className="value" strokeDasharray={circumference} strokeDashoffset={offset}/></svg>
    <div><b>{Number.isInteger(value) ? value : value.toFixed(1)}</b><small>/ 100</small></div>
  </div>
}
