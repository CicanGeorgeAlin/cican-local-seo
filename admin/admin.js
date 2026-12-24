const apiBase=(document.querySelector('meta[name="cican-api-base"]')?.content||'').trim().replace(/\/$/,'');
const $=selector=>document.querySelector(selector);
let sessionToken='';
let enquiries=[];
let prospects=[];
let enquiryOffset=0;
let prospectOffset=0;
const pageSize=50;
$('#year').textContent=new Date().getFullYear();
function message(el,text){if(el)el.textContent=text||'';}
function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=String(text??'');if(className)el.className=className;return el;}
function safeHttpUrl(value){try{const url=new URL(String(value||''));return ['http:','https:'].includes(url.protocol)?url.href:null;}catch{return null;}}
function renderAuditSummary(records,summary,report,item){
  const counts={verified_issue:0,possible_opportunity:0,not_checked:0,not_applicable:0};
  for(const finding of records){if(Object.hasOwn(counts,finding.finding_status))counts[finding.finding_status]++;}
  const total=records.length;
  const checked=total-counts.not_checked;
  const coverage=total?Math.round(checked/total*100):0;
  summary.replaceChildren();
  summary.className='audit-summary';
  summary.append(node('strong',total+' recorded checks'));
  summary.append(node('span',coverage+'% coverage · '+checked+' checked · '+counts.not_checked+' not checked'));
  summary.append(node('span',counts.verified_issue+' verified issues · '+counts.possible_opportunity+' opportunities · '+counts.not_applicable+' not applicable'));
  report.replaceChildren();
  report.append(node('p','CICAN LOCAL SEO · EVIDENCE-BASED AUDIT','report-kicker'));
  report.append(node('h1','Audit findings'));
  report.append(node('h2',item.business_name));
  report.append(node('p',[item.category,item.location].filter(Boolean).join(' · ')));
  report.append(node('p','Prepared: '+new Date().toLocaleDateString()));
  report.append(node('h3','Coverage summary'));
  report.append(node('p',coverage+'% of recorded checklist items have a recorded outcome. This is coverage only, not an SEO score or ranking prediction.'));
  report.append(node('p',total+' recorded · '+counts.verified_issue+' verified issues · '+counts.possible_opportunity+' possible opportunities · '+counts.not_checked+' not checked · '+counts.not_applicable+' not applicable'));
  report.append(node('h3','Evidence and findings'));
  if(!records.length)report.append(node('p','No findings have been recorded.'));
  for(const finding of records){
    const section=node('section',undefined,'report-finding');
    section.append(node('h4',finding.category+' — '+finding.finding_status));
    section.append(node('p',finding.summary));
    if(finding.evidence_notes)section.append(node('p',finding.evidence_notes));
    section.append(node('p',(finding.finding_status==='not_checked'?'Review record date: ':'Checked: ')+finding.checked_at));
    const safe=safeHttpUrl(finding.source_url);
    if(safe)section.append(node('p','Source: '+safe));
    report.append(section);
  }
  report.append(node('p','This report reflects manually recorded findings and their cited sources. It does not certify search rankings, Google Business Profile performance or business outcomes.','report-disclaimer'));
}
function appendExternalLink(container,label,value){const safe=safeHttpUrl(value);if(!safe)return false;const p=node('p');p.append(label);const a=node('a',safe);a.href=safe;a.target='_blank';a.rel='noopener noreferrer';p.append(a);container.append(p);return true;}
function showLogin(){sessionToken='';enquiries=[];prospects=[];$('#workspace').hidden=true;$('#login-panel').hidden=false;$('#login-form').reset();}
function showWorkspace(){$('#login-panel').hidden=true;$('#workspace').hidden=false;}
async function api(path,options={}){if(!apiBase)throw Error('Backend URL has not been configured yet.');const headers={'content-type':'application/json',...(options.headers||{})};if(sessionToken)headers.authorization='Bearer '+sessionToken;const res=await fetch(apiBase+path,{...options,headers,credentials:'omit'});const body=await res.json().catch(()=>({}));if(!res.ok)throw Error(body.error||'Request failed.');return body;}
function switchView(view){const isProspects=view==='prospects';$('#enquiries-view').hidden=isProspects;$('#prospects-view').hidden=!isProspects;$('#tab-enquiries').classList.toggle('active',!isProspects);$('#tab-prospects').classList.toggle('active',isProspects);if(isProspects)loadProspects();}
$('#login-form').addEventListener('submit',async event=>{event.preventDefault();const button=$('#login-form button');button.disabled=true;message($('#login-message'),'Checking access…');try{const result=await api('/api/admin/login',{method:'POST',body:JSON.stringify({password:$('#password').value})});sessionToken=result.token;$('#password').value='';showWorkspace();await loadEnquiries();}catch(error){message($('#login-message'),error.message);}finally{button.disabled=false;}});
async function loadEnquiries(){message($('#workspace-message'),'Loading enquiries…');try{const result=await api('/api/admin/enquiries?limit='+pageSize+'&offset='+enquiryOffset);enquiries=result.enquiries||[];renderEnquiries(result.pagination||{total:enquiries.length,limit:pageSize,offset:enquiryOffset,has_more:false});message($('#workspace-message'),result.pagination?.total?'':'No enquiries have arrived yet.');}catch(error){message($('#workspace-message'),error.message);if(/Authentication required/i.test(error.message))showLogin();}}
function updatePager(kind,p){const prefix=kind==='enquiry'?'enquiry':'prospect';const label=$('#'+prefix+'-page-info');const prev=$('#'+prefix+'-prev');const next=$('#'+prefix+'-next');if(!label||!prev||!next)return;const start=p.total? p.offset+1:0;const end=Math.min(p.offset+(kind==='enquiry'?enquiries.length:prospects.length),p.total);label.textContent='Showing '+start+'–'+end+' of '+p.total;prev.disabled=p.offset===0;next.disabled=!p.has_more;}
function renderEnquiries(pagination={total:enquiries.length,limit:pageSize,offset:enquiryOffset,has_more:false}){ $('#total-count').textContent=pagination.total;$('#new-count').textContent=enquiries.filter(x=>x.status==='new').length;$('#contacted-count').textContent=enquiries.filter(x=>x.status==='contacted').length;const list=$('#enquiry-list');list.replaceChildren();if(!enquiries.length){list.append(node('div','Your inbox is clear.','panel'));updatePager('enquiry',pagination);return;}for(const item of enquiries){const card=node('article',undefined,'enquiry');const details=node('div');details.append(node('h3',item.business),node('p',(item.location||'')+' · '+(new Date(item.created_at).toLocaleString())));if(item.website){try{const u=new URL(item.website);if(['http:','https:'].includes(u.protocol)){const p=node('p');p.append('Website: ');const a=node('a',u.href);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';p.append(a);details.append(p);}}catch{}}const email=node('p','Email: '+item.email);details.append(email,node('span',item.status,'status'));const controls=node('div',undefined,'enquiry-controls');const select=document.createElement('select');select.setAttribute('aria-label','Enquiry status for '+item.business);for(const s of ['new','reviewed','contacted','closed','archived']){const option=node('option',s);option.value=s;option.selected=item.status===s;select.append(option);}select.addEventListener('change',async()=>{select.disabled=true;try{await api('/api/admin/enquiries/'+item.id,{method:'PATCH',body:JSON.stringify({status:select.value})});await loadEnquiries();}catch(error){message($('#workspace-message'),error.message);select.disabled=false;}});controls.append(select);card.append(details,controls);list.append(card);}updatePager('enquiry',pagination);}
function buildFindingEditForm(finding,item,host,trigger){
  const details=document.createElement('details');details.className='finding-edit';
  const summary=node('summary','Edit finding');details.append(summary);
  const form=document.createElement('form');form.className='finding-form';
  const grid=node('div',undefined,'finding-grid');
  const category=document.createElement('select');category.name='category';category.setAttribute('aria-label','Edit finding category');
  for(const value of ['Google Business Profile','Website','Reviews and reputation','Contact details and NAP','Local visibility','Content and relevance','Accessibility and usability','Performance','Other']){const option=node('option',value);option.value=value;option.selected=finding.category===value;category.append(option);}
  const status=document.createElement('select');status.name='finding_status';status.setAttribute('aria-label','Edit finding status');
  for(const [value,label] of [['verified_issue','Verified issue'],['possible_opportunity','Possible opportunity'],['not_checked','Not checked'],['not_applicable','Not applicable']]){const option=node('option',label);option.value=value;option.selected=finding.finding_status===value;status.append(option);}
  const short=document.createElement('input');short.name='summary';short.required=true;short.maxLength=240;short.value=finding.summary;short.setAttribute('aria-label','Edit finding summary');
  const date=document.createElement('input');date.name='checked_at';date.type='date';date.required=true;date.value=String(finding.checked_at||'').slice(0,10);date.setAttribute('aria-label','Edit review date');
  grid.append(category,status,short,date);form.append(grid);
  const notes=document.createElement('textarea');notes.name='evidence_notes';notes.maxLength=3000;notes.rows=3;notes.value=finding.evidence_notes||'';notes.setAttribute('aria-label','Edit evidence notes');form.append(notes);
  const source=document.createElement('input');source.name='source_url';source.type='url';source.maxLength=1000;source.value=finding.source_url||'';source.placeholder='Evidence URL (https://…)';source.setAttribute('aria-label','Edit evidence source URL');form.append(source);
  const actions=node('div',undefined,'finding-actions');
  const save=node('button','Save correction','primary');save.type='submit';
  const remove=node('button','Delete finding','quiet danger-button');remove.type='button';
  actions.append(save,remove);form.append(actions);
  const feedback=node('p','','message');feedback.setAttribute('role','status');form.append(feedback);
  remove.addEventListener('click',async()=>{
    if(!window.confirm('Delete this audit finding permanently? This cannot be undone.'))return;
    remove.disabled=true;save.disabled=true;message(feedback,'Deleting finding…');
    try{await api('/api/admin/prospects/'+item.id+'/findings/'+finding.id,{method:'DELETE'});message(feedback,'Finding deleted.');host.hidden=true;await openAuditFindings(item,host,trigger);}
    catch(error){message(feedback,error.message);remove.disabled=false;save.disabled=false;}
  });
  form.addEventListener('submit',async event=>{event.preventDefault();save.disabled=true;message(feedback,'Saving correction…');try{const data=Object.fromEntries(new FormData(form).entries());await api('/api/admin/prospects/'+item.id+'/findings/'+finding.id,{method:'PATCH',body:JSON.stringify(data)});message(feedback,'Correction saved.');host.hidden=true;await openAuditFindings(item,host,trigger);}catch(error){message(feedback,error.message);}finally{save.disabled=false;}});
  details.append(form);return details;
}
async function openAuditFindings(item, host, trigger){
  if(!host.hidden){host.hidden=true;trigger.textContent='Review audit findings';return;}
  host.hidden=false;trigger.textContent='Hide audit findings';host.replaceChildren(node('p','Loading evidence…','message'));
  try{
    const result=await api('/api/admin/prospects/'+item.id+'/findings');
    host.replaceChildren();
    const records=result.findings||[];
    const auditSummary=node('div',undefined,'audit-summary');
    const list=node('div',undefined,'finding-list');
    const report=node('section',undefined,'audit-print-report');
    renderAuditSummary(records,auditSummary,report,item);
    host.append(auditSummary);
    if(!records.length)list.append(node('p','No audit findings recorded yet.','finding-empty'));
    for(const finding of records){
      const entry=node('article',undefined,'finding-entry');
      entry.append(node('div',finding.category+' · '+finding.finding_status,'finding-meta'));
      entry.append(node('h4',finding.summary));
      if(finding.evidence_notes)entry.append(node('p',finding.evidence_notes));
      const checked=node('p',(finding.finding_status==='not_checked'?'Review record date: ':'Checked: ')+finding.checked_at,'finding-meta');
      if(finding.source_url){const safe=safeHttpUrl(finding.source_url);if(safe){const link=node('a','Open evidence source ↗');link.href=safe;link.target='_blank';link.rel='noopener noreferrer';checked.append(' · ',link);}}
      entry.append(checked,buildFindingEditForm(finding,item,host,trigger));list.append(entry);
    }
    host.append(list);
    const printButton=node('button','Print audit report','quiet audit-print-button');
    printButton.type='button';
    printButton.addEventListener('click',()=>{document.body.classList.add('printing-audit');report.classList.add('print-target');window.print();});
    host.append(printButton,report);
    const checklistButton=node('button','Add standard review checklist','quiet audit-print-button');
    checklistButton.type='button';
    const checklistFeedback=node('p','','message');checklistFeedback.setAttribute('role','status');
    checklistButton.addEventListener('click',async()=>{
      const template=[
        ['Google Business Profile','Check that the business name matches its real-world branding'],
        ['Google Business Profile','Review primary and secondary business categories'],
        ['Google Business Profile','Check address or service-area accuracy where publicly applicable'],
        ['Google Business Profile','Review opening hours and special hours'],
        ['Google Business Profile','Check profile website and contact links'],
        ['Google Business Profile','Review whether current, genuine business photos are present'],
        ['Reviews and reputation','Review recent public customer feedback and response patterns'],
        ['Reviews and reputation','Check whether owner responses are present where appropriate'],
        ['Website','Check mobile layout and navigation'],
        ['Website','Check HTTPS and whether key pages load'],
        ['Website','Review page titles and descriptions'],
        ['Website','Check whether services and service locations are clearly explained'],
        ['Contact details and NAP','Compare business name, address and phone details across available sources'],
        ['Contact details and NAP','Check that contact methods work and are clearly presented'],
        ['Content and relevance','Review whether page content matches the services offered'],
        ['Accessibility and usability','Check headings, form labels, contrast and keyboard navigation'],
        ['Performance','Review page loading behaviour using a suitable measurement tool'],
        ['Local visibility','Record any actual search observations with query, location and date']
      ];
      const current=await api('/api/admin/prospects/'+item.id+'/findings');
      const existing=new Set((current.findings||[]).map(f=>f.category+'|'+f.summary));
      const pending=template.filter(([category,summary])=>!existing.has(category+'|'+summary));
      if(!pending.length){message(checklistFeedback,'The standard checklist is already present for this prospect.');return;}
      checklistButton.disabled=true;message(checklistFeedback,'Adding '+pending.length+' unchecked review items…');
      let saved=0;
      try{
        for(const [category,summary] of pending){
          await api('/api/admin/prospects/'+item.id+'/findings',{method:'POST',body:JSON.stringify({category,finding_status:'not_checked',summary,evidence_notes:'',checked_at:new Date().toISOString().slice(0,10)})});
          saved++;
        }
        message(checklistFeedback,saved+' checklist items added as Not checked. No audit result has been assumed.');
        host.hidden=true;openAuditFindings(item,host,trigger);
      }catch(error){message(checklistFeedback,saved+' items saved; remaining items were not added. '+error.message);}
      finally{checklistButton.disabled=false;}
    });
    host.append(checklistButton,checklistFeedback);
    const form=document.createElement('form');form.className='finding-form';
    const heading=node('h4','Add a finding');form.append(heading);
    const grid=node('div',undefined,'finding-grid');
    const category=document.createElement('select');category.name='category';category.required=true;category.setAttribute('aria-label','Finding category');for(const value of ['Google Business Profile','Website','Reviews and reputation','Contact details and NAP','Local visibility','Content and relevance','Accessibility and usability','Performance','Other']){const option=node('option',value);option.value=value;category.append(option);}
    const status=document.createElement('select');status.name='finding_status';status.setAttribute('aria-label','Finding status');
    for(const [value,label] of [['verified_issue','Verified issue'],['possible_opportunity','Possible opportunity'],['not_checked','Not checked'],['not_applicable','Not applicable']]){const option=node('option',label);option.value=value;status.append(option);}
    const summary=document.createElement('input');summary.name='summary';summary.required=true;summary.maxLength=240;summary.placeholder='Short finding';summary.setAttribute('aria-label','Finding summary');
    const checkedAt=document.createElement('input');checkedAt.name='checked_at';checkedAt.type='date';checkedAt.required=true;checkedAt.value=new Date().toISOString().slice(0,10);checkedAt.setAttribute('aria-label','Review record date / date checked');
    grid.append(category,status,summary,checkedAt);form.append(grid);
    const notes=document.createElement('textarea');notes.name='evidence_notes';notes.maxLength=3000;notes.rows=3;notes.placeholder='What did you observe? Keep the evidence factual.';notes.setAttribute('aria-label','Evidence notes');form.append(notes);
    const source=document.createElement('input');source.name='source_url';source.type='url';source.maxLength=1000;source.placeholder='Evidence URL (https://…)';source.setAttribute('aria-label','Evidence source URL');form.append(source);
    const submit=node('button','Save finding','primary');submit.type='submit';form.append(submit);
    const feedback=node('p','','message');feedback.setAttribute('role','status');form.append(feedback);
    form.addEventListener('submit',async event=>{
      event.preventDefault();submit.disabled=true;message(feedback,'Saving evidence…');
      const data=Object.fromEntries(new FormData(form).entries());
      try{await api('/api/admin/prospects/'+item.id+'/findings',{method:'POST',body:JSON.stringify(data)});form.reset();checkedAt.value=new Date().toISOString().slice(0,10);message(feedback,'Finding saved with its source and checked date.');const refreshed=await api('/api/admin/prospects/'+item.id+'/findings');const updated=refreshed.findings||[];renderAuditSummary(updated,auditSummary,report,item);list.replaceChildren();if(!updated.length)list.append(node('p','No audit findings recorded yet.','finding-empty'));for(const finding of updated){const entry=node('article',undefined,'finding-entry');entry.append(node('div',finding.category+' · '+finding.finding_status,'finding-meta'),node('h4',finding.summary));if(finding.evidence_notes)entry.append(node('p',finding.evidence_notes));const meta=node('p',(finding.finding_status==='not_checked'?'Review record date: ':'Checked: ')+finding.checked_at,'finding-meta');if(finding.source_url&&safeHttpUrl(finding.source_url)){const link=node('a','Open evidence source ↗');link.href=safeHttpUrl(finding.source_url);link.target='_blank';link.rel='noopener noreferrer';meta.append(' · ',link);}entry.append(meta);list.append(entry);}}
      catch(error){message(feedback,error.message);}finally{submit.disabled=false;}
    });
    host.append(form);
    window.addEventListener('afterprint',()=>{document.body.classList.remove('printing-audit');report.classList.remove('print-target');},{once:true});
  }catch(error){host.replaceChildren(node('p',error.message,'message'));}
}
function buildProspectEditForm(item){
  const details=document.createElement('details');details.className='finding-edit';
  details.append(node('summary','Edit prospect details'));
  const form=document.createElement('form');form.className='finding-form';
  const grid=node('div',undefined,'finding-grid');
  const fields=[
    ['business_name','Business name','text',160,true],
    ['category','Category','text',100,false],
    ['location','Location','text',160,true],
    ['website','Website','url',1000,false],
    ['public_business_email','Public business email','email',254,false],
    ['public_business_phone','Public business phone','tel',60,false],
    ['source_url','Evidence source URL','url',1000,true],
    ['source_checked_at','Source checked date','date',40,true]
  ];
  for(const [name,label,type,max,required] of fields){
    const wrap=node('label',label);const input=document.createElement('input');input.name=name;input.type=type;input.maxLength=max;input.required=required;
    input.value=type==='date'?String(item[name]||'').slice(0,10):(item[name]||'');wrap.append(input);grid.append(wrap);
  }
  const sourceWrap=node('label','Source type');const sourceType=document.createElement('select');sourceType.name='source_type';
  for(const value of ['official_website','official_register','licensed_provider','manual_field_check','other_permitted_source']){const option=node('option',value);option.value=value;option.selected=item.source_type===value;sourceType.append(option);}sourceWrap.append(sourceType);grid.append(sourceWrap);
  const confidenceWrap=node('label','Confidence');const confidence=document.createElement('select');confidence.name='confidence';
  for(const value of ['low','medium','high']){const option=node('option',value);option.value=value;option.selected=item.confidence===value;confidence.append(option);}confidenceWrap.append(confidence);grid.append(confidenceWrap);
  form.append(grid);
  const notesWrap=node('label','Evidence notes');const notes=document.createElement('textarea');notes.name='evidence_notes';notes.rows=3;notes.maxLength=4000;notes.value=item.evidence_notes||'';notesWrap.append(notes);form.append(notesWrap);
  const save=node('button','Save prospect details','primary');save.type='submit';form.append(save);
  const feedback=node('p','','message');feedback.setAttribute('role','status');form.append(feedback);
  form.addEventListener('submit',async event=>{
    event.preventDefault();save.disabled=true;message(feedback,'Saving prospect details…');
    try{const data=Object.fromEntries(new FormData(form).entries());await api('/api/admin/prospects/'+item.id,{method:'PATCH',body:JSON.stringify(data)});message(feedback,'Prospect details updated.');await loadProspects();}
    catch(error){message(feedback,error.message);save.disabled=false;}
  });
  details.append(form);return details;
}
function renderProspects(){const list=$('#prospect-list');list.replaceChildren();if(!prospects.length){list.append(node('div','No prospects match these filters.','panel'));return;}for(const item of prospects){const card=node('article',undefined,'enquiry prospect-card');const details=node('div');details.append(node('h3',item.business_name),node('p',[item.category,item.location].filter(Boolean).join(' · ')));appendExternalLink(details,'Website: ',item.website);if(!appendExternalLink(details,'Evidence: ',item.source_url))details.append(node('p','Evidence source URL is invalid and cannot be opened.'));details.append(node('p','Source checked: '+item.source_checked_at+' · Confidence: '+item.confidence),node('p',item.evidence_notes||'No evidence notes recorded.'));const controls=node('div',undefined,'prospect-controls');for(const [field,label,choices] of [['verification_status','Verification',['unverified','partially_verified','verified']],['audit_status','Audit',['not_started','in_progress','completed','not_applicable']],['contact_review_status','Contact review',['not_reviewed','eligible_for_human_review','do_not_contact','objection_recorded']]]){const wrap=node('label',label);const select=document.createElement('select');select.setAttribute('aria-label',label+' for '+item.business_name);for(const value of choices){const option=node('option',value);option.value=value;option.selected=item[field]===value;select.append(option);}select.addEventListener('change',async()=>{select.disabled=true;try{await api('/api/admin/prospects/'+item.id,{method:'PATCH',body:JSON.stringify({[field]:select.value})});await loadProspects();}catch(error){message($('#prospect-message'),error.message);select.disabled=false;}});wrap.append(select);controls.append(wrap);}const auditArea=node('div',undefined,'audit-area');auditArea.hidden=true;const auditButton=node('button','Review audit findings','quiet audit-toggle');auditButton.type='button';auditButton.addEventListener('click',()=>openAuditFindings(item,auditArea,auditButton));const auditBlock=node('div',undefined,'audit-block');auditBlock.append(auditButton,auditArea);details.append(buildProspectEditForm(item),auditBlock);card.append(details,controls);list.append(card);}}
async function loadProspects(){message($('#prospect-message'),'Loading prospects…');try{const params=new URLSearchParams();params.set('limit',String(pageSize));params.set('offset',String(prospectOffset));if($('#prospect-search').value.trim())params.set('q',$('#prospect-search').value.trim());if($('#verification-filter').value)params.set('verification_status',$('#verification-filter').value);if($('#audit-filter').value)params.set('audit_status',$('#audit-filter').value);if($('#contact-filter').value)params.set('contact_review_status',$('#contact-filter').value);const query=params.toString();const result=await api('/api/admin/prospects'+(query?'?'+query:''));prospects=result.prospects||[];renderProspects();updatePager('prospect',result.pagination||{total:prospects.length,limit:pageSize,offset:prospectOffset,has_more:false});message($('#prospect-message'),result.pagination?.total?'':'No matching prospects yet.');}catch(error){message($('#prospect-message'),error.message);if(/Authentication required/i.test(error.message))showLogin();}}
$('#prospect-form').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const button=form.querySelector('button[type="submit"]');const data=Object.fromEntries(new FormData(form).entries());button.disabled=true;message($('#prospect-message'),'Saving prospect…');try{await api('/api/admin/prospects',{method:'POST',body:JSON.stringify(data)});form.reset();prospectOffset=0;message($('#prospect-message'),'Prospect saved. Evidence provenance is recorded.');await loadProspects();}catch(error){message($('#prospect-message'),error.message);}finally{button.disabled=false;}});
$('#enquiry-prev').addEventListener('click',()=>{enquiryOffset=Math.max(0,enquiryOffset-pageSize);loadEnquiries();});$('#enquiry-next').addEventListener('click',()=>{enquiryOffset+=pageSize;loadEnquiries();});$('#prospect-prev').addEventListener('click',()=>{prospectOffset=Math.max(0,prospectOffset-pageSize);loadProspects();});$('#prospect-next').addEventListener('click',()=>{prospectOffset+=pageSize;loadProspects();});
$('#tab-enquiries').addEventListener('click',()=>switchView('enquiries'));$('#tab-prospects').addEventListener('click',()=>switchView('prospects'));$('#refresh').addEventListener('click',loadEnquiries);$('#prospects-refresh').addEventListener('click',loadProspects);$('#signout').addEventListener('click',showLogin);
let searchTimer;$('#prospect-search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{prospectOffset=0;loadProspects();},250);});for(const selector of ['#verification-filter','#audit-filter','#contact-filter'])$(selector).addEventListener('change',()=>{prospectOffset=0;loadProspects();});
if(!apiBase)message($('#login-message'),'Backend URL not configured. This private interface is a prepared shell, not live yet.');
