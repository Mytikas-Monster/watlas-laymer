(() => {
  const url = 'data/laymer-52-60.json';
  let loaded;
  async function render(host, read, save) {
    const panel = document.createElement('article');
    panel.className = 'checkpoint laymer-guide';
    panel.textContent = 'Loading route…';
    const articleLink = document.createElement('a');
    articleLink.className = 'link-button';
    articleLink.href = '#routes/laymer-52-60/time-costs';
    articleLink.textContent = 'Ten mistakes that can stretch the 68-hour route';
    host.replaceChildren(articleLink, panel);
    try {
      loaded ||= fetch(url).then(response => {
        if (!response.ok) throw Error(response.status);
        return response.json();
      });
      const route = await loaded;
      if (panel.isConnected) show(panel, route, read, save);
    } catch (error) {
      loaded = null;
      panel.textContent = 'Could not load the route. Reload to try again.';
    }
  }
  function show(panel, route, read, save) {
    const state = read().laymerGuide || {};
    const ctx = Tracker.guideContext(route.seed);
    const controls = '<button class="act" data-edit>Edit progress</button> <button class="act" data-action="import">Import addon session</button>';
    if (ctx.level < 52 || ctx.level >= 60) {
      panel.innerHTML = `<h1>${ctx.level === 60 ? 'Level 60 reached' : 'Route starts at level 52'}</h1><p>Recorded level ${ctx.level} · <a href="#journal">Session log</a></p>${controls}`;
      panel.querySelector('[data-edit]').onclick = () => Tracker.edit();
      return;
    }
    const currentBand = route.bands.find(b => b.level <= ctx.level && ctx.level < b.end);
    const chapters = route.chapters.filter(c => c.level <= ctx.level);
    const preferred = chapters.find(c => c.id === state.chapter && (c.level === currentBand.level || state.entryBand === currentBand.level));
    const chapter = preferred || chapters.find(c => c.level === currentBand.level);
    const band = route.bands.find(b => b.level === chapter.level);
    const location = state.location || route.seed.location;
    const credited = new Set([...route.seed.completed,...(state.credited || [])]);
    // A turn-in implies every mandatory predecessor and an unambiguous single referral.
    for (const id of credited) {
      const q = route.quests[id];
      for (const pre of q?.all || []) credited.add(pre);
      if (q?.any?.length === 1) credited.add(q.any[0]);
    }
    const steps = chapter.steps.filter(s => {
      if (s.id === 'flight' && (location !== 'Ironforge' || credited.has(s.skipAfter))) return false;
      const q = route.quests[s.action?.[1]];
      if (q?.exclusive?.some(id => credited.has(id)) || credited.has(q?.leadsTo)) return false;
      return s.action?.[0] === 'xp' || !credited.has(s.action?.[1]);
    });
    if (!steps.length) {
      panel.innerHTML = '<h1>Chapter credited</h1><p>Continue at the named rejoin.</p><button class="act" data-next>Continue</button>';
      panel.querySelector('[data-next]').onclick = () => {
        if (save({laymerGuide:{...state,chapter:chapter.next}})) show(panel,route,read,save);
      };
      return;
    }
    const index = Math.max(0, steps.findIndex(s => s.id === state.positions?.[chapter.id]));
    const step = steps[index];
    const [verb,id,objective] = step.action || [];
    const quest = route.quests[id];
    const title = step.id === 'flight' ? 'Fly from Ironforge to Chillwind Camp' : quest ? quest.name : chapter.name;
    const at = route.places[step.at];
    const locationOptions = ['Ironforge','Chillwind Camp','At the current objective','Elsewhere'];
    const option = (id,name,selected) => `<option value="${id}" ${selected ? 'selected' : ''}>${name}</option>`;
    const targets = chapters.filter(c => c.id === chapter.next || c.id === chapter.party);
    const estimate = route.estimates[step.id] || route.estimates[verb] || route.estimates.travel;
    const exit = verb === 'xp' ? 'Record the level from your XP bar when you reach '+id+'.' :
      'Mark Done when finished or already credited. If blocked, save this step and switch camps.';
    panel.innerHTML = `<p class="eyebrow">WAtlas Laymer 52–60 · ${chapter.name}</p><h1>${title}</h1>
      <p>${step.text}</p><p>${at ? at.join(' · ')+' · ' : ''}${step.id}</p>
      <dl><dt>Why here</dt><dd>${band.level === 52 ? 'The first two referrals are complete. The learned flight took 4m 54s. Keep the Ironforge bind.' : band.comparison}</dd>
      <dt>Elapsed estimate</dt><dd>${verb === 'xp' ? (ctx.toLevel(id)/ctx.pace).toFixed(1)+' h at your mixed pace' : estimate.join('–')+' minutes'}</dd>
      <dt>When to leave</dt><dd>${exit}</dd><dt>Solo fallback</dt><dd>${band.fallback}</dd></dl>
      ${quest ? `<p>${verb} #${id}${objective ? ' · objective '+objective : ''} · ${quest.faction} · minimum level ${quest.level}.
      ${quest.any ? 'Requires one of '+quest.any.join(', ')+'.' : ''} ${quest.all ? 'Requires '+quest.all.join(' and ')+'.' : ''}</p>` : ''}
      <div class="checkpoint-actions"><button class="act primary" data-done ${verb === 'xp' && ctx.level < id ? 'disabled' : ''}>Done</button>
      <button class="act" data-undo ${state.previous ? '' : 'disabled'}>Undo</button>${controls}
      <button class="act" data-clock>${Tracker.summary().active ? 'Open timer' : 'Start session'}</button></div>
      <div class="guide-fields"><label>Current location<select data-location>${locationOptions.map(l=>option(l,l,l===location)).join('')}</select></label>
      <label>Chapter<select data-chapter>${chapters.map(c=>option(c.id,c.name,c===chapter)).join('')}</select></label>
      <label>Resume at checkpoint<select data-position>${steps.map(s=>option(s.id,s.id,s===step)).join('')}</select></label></div>
      ${targets.map(c=>`<button class="act" data-target="${c.id}">${chapter.next===c.id ? 'Rejoin' : 'Select'} · ${c.name}</button>`).join(' ')}
      <p>Level ${ctx.level} · ${ctx.xp == null ? 'XP bar unknown' : ctx.xp.toLocaleString()+' XP'} · ${ctx.seeded ? '2 December Armory and client' : 'Journal observation'}.</p>
      <form data-credits><label>Already turned in (quest IDs, separated by spaces or commas)
      <input name="ids" pattern="[0-9, ]*" value="${(state.credited || []).filter(Number.isSafeInteger).join(' ')}"></label>
      <button class="act">Apply quest log</button></form>
      <section data-budget></section><details><summary>First morning and route evidence</summary>
      ${[...route.session,route.seed.source,route.seed.locationEvidence,route.seed.gear,route.seed.mountEstimate,route.seed.timing,route.seed.professions,route.estimates.note,...route.research].map(t=>'<p>'+t+'</p>').join('')}
      <a href="https://github.com/Questie/QuestieDB">QuestieDB</a> · <a href="https://us.forums.blizzard.com/en/wow/t/player-level-dungeon-xp-adjustment-november-14/2416343/1">Forever dungeon rule</a></details>
      <p><a download href="assets/WAtlasLaymer5260.zip">Download WAtlas Laymer 52–60 (.zip)</a></p>
      <p>Extract WAtlasLaymer5260 into _forever_/Interface/AddOns, restart WoW and enable it with RXPGuides. Use /rxp show → Browse Guides → WAtlas Laymer 52–60. Select the chapter, then Go to step.</p>`;
    const write = update => save({laymerGuide:{...read().laymerGuide,...update}});
    function change(target, position, extra={}) {
      const current = read().laymerGuide || {};
      const positions = {...current.positions};
      if (position) positions[target] = position;
      const previous = {chapter:chapter.id,positions:{...current.positions,[chapter.id]:step.id},location};
      if (write({chapter:target,entryBand:currentBand.level,positions,previous,...extra})) show(panel,route,read,save);
    }
    panel.querySelector('[data-position]').onchange = e => change(chapter.id,e.target.value);
    panel.querySelector('[data-chapter]').onchange = e => change(e.target.value);
    panel.querySelector('[data-location]').onchange = e => change(chapter.id,null,{location:e.target.value});
    panel.querySelector('[data-undo]').onclick = () => {
      if (write({...state.previous,previous:null})) show(panel,route,read,save);
    };
    panel.querySelector('[data-done]').onclick = () => steps[index+1] ?
      change(chapter.id,steps[index+1].id) : change(chapter.next);
    for (const b of panel.querySelectorAll('[data-target]')) b.onclick = () => change(b.dataset.target);
    panel.querySelector('[data-credits]').onsubmit = event => {
      event.preventDefault();
      const ids = event.target.elements.ids.value.trim().split(/[ ,]+/).filter(Boolean).map(Number);
      if (ids.some(id => !Number.isSafeInteger(id) || id <= 0)) return;
      if (write({credited:ids})) show(panel,route,read,save);
    };
    panel.querySelector('[data-edit]').onclick = () => Tracker.edit(ctx);
    panel.querySelector('[data-clock]').onclick = () => Tracker.start(ctx,{title:chapter.name,type:chapter.name.includes('Ready party')?'Dungeon':'Questing'});
    GuideForecast.render(panel.querySelector('[data-budget]'),route,band,{...ctx,bandXP:ctx.toLevel(band.end)},state,v=>{
      write({budgets:{...read().laymerGuide?.budgets,[band.level]:v}});
    });
  }
  window.LaymerGuide = {render};
})();
