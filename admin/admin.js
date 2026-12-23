const apiBase=(document.querySelector('meta[name="cican-api-base"]')?.content||'').trim().replace(/\/$/,'');
const loginPanel=document.querySelector('#login-panel');
const workspace=document.querySelector('#workspace');
const loginForm=document.querySelector('#login-form');
const loginMessage=document.querySelector('#login-message');
const workspaceMessage=document.querySelector('#workspace-message');
const list=document.querySelector('#enquiry-list');
let sessionToken='';
let enquiries=[];
document.querySelector('#year').textContent=new Date().getFullYear();

function setMessage(el,message){if(el)el.textContent=message||'';}
function safeText(value){return String(value??'');}
function escapeHtml(value){return safeText(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
function showWorkspace(){loginPanel.hidden=true;workspace.hidden=false;}
function showLogin(){sessionToken='';enquiries=[];workspace.hidden=true;loginPanel.hidden=false;loginForm.reset();}
async function api(path,options={}){if(!apiBase)throw new Error('Backend URL has not been configured yet.');const headers={'content-type':'application/json',...(options.headers||{})};if(sessionToken)headers.authorization='Bearer '+sessionToken;const res=await fetch(apiBase+path,{...options,headers,credentials:'omit'});const body=await res.json().catch(()=>({}));if(!res.ok)throw new Error(body.error||'Request failed.');return body;}
loginForm.addEventListener('submit',async event=>{event.preventDefault();const button=loginForm.querySelector('button');button.disabled=true;setMessage(loginMessage,'Checking access…');try{const result=await api('/api/admin/login',{method:'POST',body:JSON.stringify({password:document.querySelector('#password').value})});sessionToken=result.token;document.querySelector('#password').value='';showWorkspace();await loadEnquiries();}catch(error){setMessage(loginMessage,error.message);}finally{button.disabled=false;}});
async function loadEnquiries(){setMessage(workspaceMessage,'Loading enquiries…');try{const result=await api('/api/admin/enquiries');enquiries=result.enquiries||[];render();setMessage(workspaceMessage,enquiries.length?'':'No enquiries have arrived yet.');}catch(error){setMessage(workspaceMessage,error.message);if(/Authentication required/i.test(error.message))showLogin();}}
function render(){document.querySelector('#total-count').textContent=enquiries.length;document.querySelector('#new-count').textContent=enquiries.filter(x=>x.status==='new').length;document.querySelector('#contacted-count').textContent=enquiries.filter(x=>x.status==='contacted').length;if(!enquiries.length){list.innerHTML='<div class="panel"><h2>Your inbox is clear.</h2><p>New enquiries will appear here after the API and database are connected.</p></div>';return;}list.innerHTML=enquiries.map(item=>{const date=new Date(item.created_at);const dateText=Number.isNaN(date.getTime())?'':date.toLocaleString();let web='';if(item.website){try{const parsed=new URL(item.website);if(['http:','https:'].includes(parsed.protocol))web='<p>Website: <a href="'+escapeHtml(parsed.href)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(parsed.href)+'</a></p>';}catch{}}return '<article class="enquiry"><div><h3>'+escapeHtml(item.business)+'</h3><p>'+escapeHtml(item.location)+' · '+escapeHtml(dateText)+'</p>'+web+'<p>Email: <a href="mailto:'+escapeHtml(item.email)+'">'+escapeHtml(item.email)+'</a></p><span class="status">'+escapeHtml(item.status)+'</span></div><div class="enquiry-controls"><label><span class="sr-only">Update status for '+escapeHtml(item.business)+'</span><select data-id="'+item.id+'" aria-label="Status for '+escapeHtml(item.business)+'">'+['new','reviewed','contacted','closed','archived'].map(s=>'<option value="'+s+'" '+(item.status===s?'selected':'')+'>'+s+'</option>').join('')+'</select></label></div></article>';}).join('');list.querySelectorAll('select').forEach(select=>select.addEventListener('change',async()=>{const id=select.dataset.id;const status=select.value;select.disabled=true;try{await api('/api/admin/enquiries/'+id,{method:'PATCH',body:JSON.stringify({status})});await loadEnquiries();}catch(error){setMessage(workspaceMessage,error.message);select.disabled=false;}}));}
document.querySelector('#refresh').addEventListener('click',loadEnquiries);
document.querySelector('#signout').addEventListener('click',showLogin);
if(!apiBase)setMessage(loginMessage,'Backend URL not configured. This private interface is a prepared shell, not live yet.');
