// ==UserScript==
// @name         ResumeX LPU placement HTML downloader
// @namespace    resumex.local
// @version      1.0
// @description  Save drive notices to a chosen local folder using the listing's numbered pages.
// @match        https://ums.lpu.in/Placements/frmPlacementDriveRegistration.aspx*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  if (window !== window.top) return;
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;top:8px;right:8px;z-index:2147483647;background:white;color:black;padding:8px;border:1px solid gray';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Download placement HTML';
  const status = document.createElement('div');
  panel.append(button, status);
  document.body.append(panel);
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const SKIP_CODES = new Set(['IN.13777.2027.64639']);

  function listing(doc) {
    const rows = new Map();
    const pages = new Map();
    for (const a of doc.links) {
      const pager = /^javascript:__doPostBack\('ctl00\$ContentPlaceHolder1\$gdvPlacement','Page\$(\d+)'\);?$/i.exec(a.getAttribute('href'));
      if (pager) pages.set(Number(pager[1]), a);
      const url = new URL(a.href);
      if (url.origin !== location.origin || url.pathname.toLowerCase() !== '/placements/drivedetails.aspx' || !url.searchParams.get('id')) continue;
      const code = a.closest('tr')?.cells[0]?.textContent.trim();
      if (!/^[A-Z]+\.\d+\.\d{4}\.\d+$/i.test(code || '')) throw Error('Unrecognized drive code.');
      if (rows.has(code) && rows.get(code) !== url.href) throw Error('Conflicting links for ' + code);
      rows.set(code, url.href);
    }
    return { rows, pages, signature: Array.from(rows.keys()).join('|') };
  }

  function verify(html, code) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script,style,template,noscript').forEach(el => el.remove());
    const text = doc.body.textContent;
    if (!text.includes(code) || !/job\s+profile/i.test(text)) throw Error('Check notice or sign-in for ' + code);
  }

  button.onclick = async () => {
    button.disabled = true;
    const frame = document.createElement('iframe');
    frame.hidden = true;
    let page = 1, saved = 0, existing = 0, skipped = 0;
    try {
      const folder = await window.showDirectoryPicker({mode: 'readwrite'});
      frame.src = location.href;
      document.body.append(frame);
      let previous = '';
      while (true) {
        let state;
        for (let i = 0; i < 60; i++) {
          await wait(500);
          const doc = frame.contentDocument;
          if (!doc || doc.location.pathname !== location.pathname) continue;
          const snapshot = listing(doc);
          if (snapshot.rows.size && snapshot.signature !== previous && snapshot.pages.size &&
              !snapshot.pages.has(page) && (page === 1 ? snapshot.pages.has(2) : snapshot.pages.has(page - 1))) {
            state = snapshot;
            break;
          }
        }
        if (!state) throw Error('Could not verify listing page. Check login or whether the portal permits a framed listing.');
        for (const [code, url] of state.rows) {
          status.textContent = 'Page ' + page + ' · ' + code + ' · ' + saved + ' saved';
          if (SKIP_CODES.has(code.toUpperCase())) {
            skipped++;
            console.warn('Skipped unavailable notice:', code, url);
            continue;
          }
          try {
            const name = code + '.htm';
            let file;
            try { file = await folder.getFileHandle(name); }
            catch (err) { if (err.name !== 'NotFoundError') throw err; }
            if (file) {
              verify(await (await file.getFile()).text(), code);
              existing++;
              continue;
            }
            const response = await fetch(url, {redirect: 'error', cache: 'no-store'});
            if (!response.ok) throw Error(code + ' returned HTTP ' + response.status);
            const blob = await response.blob();
            verify(await blob.text(), code);
            file = await folder.getFileHandle(name, {create: true});
            const writer = await file.createWritable();
            await writer.write(blob);
            await writer.close();
            saved++;
            await wait(2000);
          } catch (err) {
            skipped++;
            console.warn('Skipped notice ' + code + ': ' + err.message, url);
          }
        }
        const next = state.pages.get(page + 1);
        if (!next) {
          if ([...state.pages.keys()].some(n => n > page)) throw Error('Unexpected gap in pagination.');
          break;
        }
        previous = state.signature;
        page++;
        next.click();
      }
      status.textContent = 'Finished through page ' + page + ' · ' + saved + ' saved · ' + existing + ' existing verified · ' + skipped + ' skipped';
    } catch (err) {
      status.textContent = 'Paused on page ' + page + ' · ' + saved + ' saved · ' + err.message;
    } finally {
      frame.remove();
      button.disabled = false;
    }
  };
})();
