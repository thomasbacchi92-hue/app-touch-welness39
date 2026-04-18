/* Mobile_Agenda.js - Versione Blindata Anti-Selezione e Instant-Drag */

let mRowHeight = 75; 
let tTimer = null, isDrag = false, jDrag = false, dAppId = null, dEl = null, oX = 0, oY = 0;
let lastDropTarget = null;

// Blochiamo la selezione globale sulla griglia
document.addEventListener('DOMContentLoaded', () => {
    const grid = document.getElementById("agendaGrid");
    if(grid) {
        grid.style.webkitUserSelect = "none";
        grid.style.userSelect = "none";
        grid.style.webkitTouchCallout = "none";
        grid.oncontextmenu = (e) => { e.preventDefault(); return false; };
    }
});

function m_changeDate(offset) {
    const p = document.getElementById("mainDate");
    if(!p) return;
    const d = new Date(p.value); d.setDate(d.getDate() + offset);
    p.value = d.toISOString().split('T')[0];
    m_renderAll();
}

function tToM(t) { if(!t) return 0; const p = String(t).split(':'); return (parseInt(p[0])||0)*60 + (parseInt(p[1])||0); }
function mToT(m) { return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`; }

function m_renderAgenda() {
    const grid = document.getElementById("agendaGrid");
    const d = document.getElementById("mainDate").value; 
    if(!grid || !db) return;
    const nCabine = (db.settings && db.settings.cabine) ? parseInt(db.settings.cabine) : 2;
    
    let dayApps = normalizeFbArray(db.app[d]);
    let dayReqs = normalizeFbArray(db.requests[d]);

    let h = "";
    for(let c = 1; c <= nCabine; c++) {
        h += `<div class="colonna"><div class="col-head">CABINA ${c}</div>`;
        for(let i=10*60; i<=20*60; i+=15) {
            const s = mToT(i); const sMin = i;
            const startApp = dayApps.find(x => { const xM = tToM(x.ora); return parseInt(x.cab) === c && xM >= sMin && xM < (sMin + 15); });
            const busyApp = dayApps.find(x => { const start = tToM(x.ora); return parseInt(x.cab) === c && sMin >= start && sMin < start + (parseInt(x.dur) || 30) && !startApp; });
            const shadowApp = dayApps.find(x => { const aStart = tToM(x.ora); const aEnd = aStart + (parseInt(x.dur) || 30); return parseInt(x.cab) === c && sMin >= aEnd && sMin < (aEnd + 10); });
            const startReq = dayReqs.find(x => { if(x.status !== 'pending') return false; const xM = tToM(x.ora); return parseInt(x.cab) === c && xM >= sMin && xM < (sMin + 15); });
            const busyReq = dayReqs.find(x => { if(x.status !== 'pending') return false; const start = tToM(x.ora); return parseInt(x.cab) === c && sMin >= start && sMin < start + (parseInt(x.dur) || 30) && !startReq; });

            if(startApp) {
                const isEseg = startApp.eseguito ? "eseguito-style" : "";
                const slotsCount = Math.ceil((parseInt(startApp.dur) || 30) / 15);
                const hCss = `height: calc(${slotsCount * 100}% + ${slotsCount - 1}px - 6px); top: 3px; -webkit-user-select:none;`;
                
                h += `<div class="time-row"><div class="time-lbl">${s}</div>
                      <div class="slot" data-ora="${s}" data-cab="${c}">
                        <div class="app-base ${isEseg}" style="${hCss}" 
                             ontouchstart="m_touchStart(event, '${startApp.id}')" 
                             ontouchmove="m_touchMove(event)" 
                             ontouchend="m_touchEnd(event)" 
                             onclick="m_openForm(event, '${startApp.id}')">
                            <div class="app-info-col" style="pointer-events:none;">
                                <b>Cam ${startApp.cam || '?'} - ${startApp.cog || 'N.D.'}</b>
                                <span style="font-size:11px; opacity:0.9; margin-top:2px; display:block;">${startApp.op || 'Nessun Op.'}</span>
                            </div>
                        </div>
                      </div></div>`;
            } else if(busyApp) {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot" data-ora="${s}" data-cab="${c}"><div class="app-busy" onclick="m_openForm(event, '${busyApp.id}')"></div></div></div>`;
            } else {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot" data-ora="${s}" data-cab="${c}" onclick="m_openForm(event, '', ${c}, '${s}')"></div></div>`;
            }
        }
        h += `</div>`;
    }
    grid.innerHTML = h;
}

function m_touchStart(e, appId) {
    if(e.touches.length !== 1) return;
    const touch = e.touches[0];
    const target = e.currentTarget;
    
    // Reset variabili
    dAppId = appId;
    isDrag = false;
    oX = 28; oY = 28;

    tTimer = setTimeout(() => {
        isDrag = true;
        dEl = target.cloneNode(true);
        dEl.style.position = 'fixed';
        dEl.style.zIndex = '9999';
        dEl.style.width = '60px';
        dEl.style.height = '60px';
        dEl.style.backgroundColor = '#38bdf8';
        dEl.style.borderRadius = '12px';
        dEl.style.pointerEvents = 'none';
        dEl.style.left = (touch.clientX - oX) + 'px';
        dEl.style.top = (touch.clientY - oY) + 'px';
        dEl.innerHTML = '<i class="material-icons-round" style="color:white; font-size:30px; margin:auto;">touch_app</i>';
        dEl.style.display = "flex";
        
        document.body.appendChild(dEl);
        target.style.opacity = "0.2";
        target.style.pointerEvents = "none";
        if(navigator.vibrate) navigator.vibrate(50);
    }, 200); // Ritardo minimo per distinguere il click
}

function m_touchMove(e) {
    if(!isDrag) { clearTimeout(tTimer); return; }
    e.preventDefault();
    const touch = e.touches[0];
    
    if(dEl) {
        dEl.style.left = (touch.clientX - oX) + 'px';
        dEl.style.top = (touch.clientY - oY) + 'px';

        const dropTarget = document.elementFromPoint(touch.clientX, touch.clientY);
        const slot = dropTarget ? dropTarget.closest('.slot') : null;

        if(lastDropTarget && lastDropTarget !== slot) lastDropTarget.classList.remove('drag-over');
        if(slot && slot.hasAttribute('data-ora')) {
            slot.classList.add('drag-over');
            lastDropTarget = slot;
        }
    }
}

function m_touchEnd(e) {
    clearTimeout(tTimer);
    if(!isDrag) { dAppId = null; return; }
    
    isDrag = false;
    if(dEl) dEl.remove();
    
    if(lastDropTarget) {
        const newOra = lastDropTarget.getAttribute('data-ora');
        const newCab = lastDropTarget.getAttribute('data-cab');
        lastDropTarget.classList.remove('drag-over');
        m_moveApp(dAppId, newOra, newCab);
    }
    
    m_renderAll(); // Forza refresh per pulire opacità e puntatori
    dAppId = null;
    lastDropTarget = null;
}
// ... resto del file (m_moveApp, m_openForm, ecc.) rimane invariato