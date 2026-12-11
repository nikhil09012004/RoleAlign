"""Opt-in local Edge regression checks. Run with the frontend and API already serving."""
import base64
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
from urllib.request import urlopen
from unittest.mock import patch

from fastapi.testclient import TestClient
from websockets.sync.client import connect
from app.api import app
from app import analysis
from test_analysis import JD, RESUME_LINES, make_docx, pipeline_client


def run(browser):
    sequence = 0

    def call(method, **params):
        nonlocal sequence
        sequence += 1
        browser.send(json.dumps(dict(id=sequence, method=method, params=params)))
        while True:
            event = json.loads(browser.recv(timeout=30))
            if event.get("id") == sequence:
                return event["result"]

    def js(code):
        data = call("Runtime.evaluate", expression=code, returnByValue=True, awaitPromise=True)
        if "exceptionDetails" in data:
            raise RuntimeError(data["exceptionDetails"])
        return data["result"].get("value")

    def wait(expr):
        for _ in range(150):
            if js(expr):
                return
            time.sleep(.1)
        raise AssertionError(expr)

    wait("document.querySelectorAll('.match-form option').length === 17")
    for width in (1280, 375):
        call("Emulation.setDeviceMetricsOverride", width=width, height=850, deviceScaleFactor=1, mobile=width==375)
        wait(f"document.documentElement.scrollWidth <= {width} && document.querySelector('.match-form select').getBoundingClientRect().right <= {width}")

    doc = make_docx(RESUME_LINES)
    with patch.object(analysis, "make_client", return_value=pipeline_client()):
        manual = TestClient(app).post("/api/analyze", files={"resume":("audit.docx",doc)},
                                      data={"role":"Backend Developer","job_description":JD}).json()
    js("window.bytes=Uint8Array.from(atob("+json.dumps(base64.b64encode(doc).decode())+"),c=>c.charCodeAt(0));window.fixture="+json.dumps(manual))
    js("""window.q=s=>document.querySelector(s);
    window.file=(s,name)=>{const dt=new DataTransfer();if(name)dt.items.add(new File([bytes],name));
        q(s).files=dt.files;q(s).dispatchEvent(new Event('change',{bubbles:true}))};
    window.field=(s,v)=>{const e=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,v);
        e.dispatchEvent(new Event('input',{bubbles:true}))};
    window.mode=n=>document.querySelectorAll('nav button')[n].click();
    window.originalFetch=fetch.bind(window);window.fetch=async(...args)=>{
        if(String(args[0]).endsWith('/api/analyze')){if(window.delay) await new Promise(r=>window.finishOld=r);
        return new Response(JSON.stringify(window.fail?{detail:'Synthetic failure'}:fixture),{status:window.fail?502:200})}
        if(String(args[0]).endsWith('/analyze')) await new Promise(r=>setTimeout(r,350));
        return originalFetch(...args)};
    file('.match-form input','role.docx')""")
    js("q('.match-form button.primary').click()")
    wait("Array.from(document.querySelectorAll('.match-form select,.match-form input,.match-form button.primary')).every(e=>e.disabled)")
    wait("q('.match-total')?.innerText.includes('/100')")
    js("q('.match-form select').value='frontend';q('.match-form select').dispatchEvent(new Event('change',{bubbles:true}))")
    wait("!q('.match-total') && q('.match-review h2').textContent==='Frontend Developer'")
    js("mode(1)")
    resume=".input-card input[type=file]"
    role=".input-card input[maxlength]"
    def prepare():
        js(f"file('{resume}','manual.docx');field('{role}','Backend Developer');field('textarea',{json.dumps(JD)})")
    def submit():
        js("q('.input-card button.primary').click()")
        wait("!!q('.score-card')")
    for change in [f"field('{role}','Other');file('{resume}','another.docx')",f"file('{resume}','another.docx')",
                   f"field('{role}','Other')","field('textarea','new job description')",
                   f"file('{resume}',null)","mode(0)"]:
        prepare()
        submit()
        js(change)
        wait("!q('.score-card')")
        if change == "mode(0)":
            js("mode(1)")
            wait("document.querySelectorAll('nav button')[1].getAttribute('aria-pressed')==='true' && !q('.score-card')")
    prepare()
    js("window.delay=true;q('.input-card button.primary').click()")
    wait("typeof finishOld==='function'")
    js("field('textarea',"+json.dumps(JD+' Updated duties.')+");window.delay=false;window.fail=true;")
    wait("!q('.input-card button.primary').disabled")
    js("q('.input-card button.primary').click()")
    wait("q('.input-card [role=alert]')?.innerText.includes('Synthetic failure')")
    js("window.fail=false;finishOld()")
    time.sleep(.1)
    assert js("!q('.score-card') && !!q('.input-card [role=alert]')"), js("[q('.score-card')?.innerText, q('.input-card')?.innerText]")
    print("QA-108..113 and independent input changes, stale late success, latest failure passed")

    result=js("""(async()=>{const {planFor}=await import('/src/skillRoadmap.js');const {exerciseFor}=await import('/src/skillExercises.js');
    const {roleGuides}=await import('/src/roleGuides.js');const {practiceFor}=await import('/src/skillPractice.js');
    const {profiles}=await(await originalFetch('http://127.0.0.1:8022/api/placement/skill-profiles')).json();
    return profiles.flatMap(p=>p.specialties?.length?p.specialties.map(s=>({...s,id:p.id+':'+s.id})):[p]).map(p=>{
    const stages=p.roadmap;const set=(s,v)=>s.skills.forEach(k=>k.status=v);stages.forEach(s=>set(s,'missing'));
    const initial=planFor(stages).priorities;const first=initial[0];const done=new Set();
    if(stages.some(s=>!s.prerequisites.length&&s.priority==='Essential')&&first.priority!=='Essential')return false;
    for(const s of initial){if(!s.prerequisites.every(x=>done.has(x)))return false;done.add(s.id)}
    set(first,'applied');if(planFor(stages).priorities[0]?.id===first.id)return false;stages.forEach(s=>set(s,'applied'));
    if(planFor(stages).priorities.length)return false;first.skills[0].status='listed';return planFor(stages).priorities[0]?.id===first.id
    &&!!roleGuides[p.id]?.[1]&&stages.every(s=>exerciseFor(p.id,s.id)?.length>15&&practiceFor(p.id,s.id).every(v=>v.length>3))})})()""")
    assert len(result)==17 and all(result)
    print("QA-114..130 passed")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        exe=Path(os.environ["ProgramFiles(x86)"],"Microsoft/Edge/Application/msedge.exe")
        process=subprocess.Popen([str(exe),"--headless","--disable-gpu","--no-first-run","--remote-debugging-port=0",
                                  "--user-data-dir="+tmp,"http://127.0.0.1:5173/"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        try:
            port=Path(tmp,"DevToolsActivePort")
            for _ in range(100):
                if port.exists():break
                time.sleep(.1)
            pages=json.load(urlopen("http://127.0.0.1:"+port.read_text().splitlines()[0]+"/json/list"))
            with connect(next(p["webSocketDebuggerUrl"] for p in pages if "5173" in p["url"])) as browser:
                run(browser)
        finally:
            process.terminate()

