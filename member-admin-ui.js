// SolOne Somevalvomo – erillinen käyttäjähallinnan käyttöliittymä.
// Ei muuta nykyistä permissions.js-tilihakua tai olemassa olevia oikeuksia.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const dictionaries = {
    fi: { title:'Käyttäjät ja käyttöoikeudet', open:'👥 Käyttäjähallinta',close:'Sulje', customer:'Hallinnoitava asiakkuus',invite:'Kutsu käyttäjä sähköpostitse',send:'Lähetä kutsu',save:'Tallenna oikeudet',cancel:'Sulje muokkaus',rights:'Sometilikohtaiset oikeudet', members:'Käyttäjätilit',pending:'Odottaa hyväksyntää',active:'Aktiivinen',owner:'Pääkäyttäjä',admin:'Pääkäyttäjä',sub:'Jaettu käyttöoikeus', edit:'Muokkaa oikeuksia',remove:'Poista',cancelInvite:'Peru kutsu',invitations:'Sinulle lähetetyt kutsut',accept:'Hyväksy kutsu',loading:'Ladataan…',empty:'Ei hallittavia asiakkuuksia tai avoimia kutsuja.',draft:'Luonnostelu (sisältää tekoälymuotoilun)',publish:'Hyväksy ja julkaise (sisältää luonnostelun)',brand:'Muokkaa brändiääntä',quota:'Jaettuja käyttöoikeuksia',channels:'Sometilejä',limit:'Raja',remaining:'Vapaita paikkoja',confirmRemove:'Poistetaanko käyttäjän jäsenyys ja myönnetyt oikeudet?',confirmCancel:'Perutaanko kutsu?',success:'Tallennettu.',inviteSent:'Kutsu käsitelty.',existing:'Käyttäjällä on jo tunnus. Ilmoita hänelle kutsusta: hän hyväksyy sen kirjautumalla Somevalvomoon.',notice:'Uudet oikeudet tallentuvat palvelimelle. Niitä ei vielä sovelleta nykyiseen julkaisu-, Pika- tai brändiäänipolkuun.',none:'Ei käyttäjiä.',error:'Toiminto epäonnistui.',notAllowed:'Ei hallintaoikeutta.',refresh:'Päivitä',email:'Sähköposti',status:'Tila',actions:'Toiminnot',noChannels:'Asiakkuuteen ei ole yhdistetty sometilejä.' },
    en: { title:'Users and permissions',open:'👥 User management',close:'Close',customer:'Customer account',invite:'Invite a user by email',send:'Send invite',save:'Save permissions',cancel:'Close editor',rights:'Channel permissions',members:'Account members',pending:'Pending invitation',active:'Active',owner:'Account owner',admin:'Administrator',sub:'Member',edit:'Edit permissions',remove:'Remove',cancelInvite:'Cancel invite',invitations:'Your invitations',accept:'Accept invitation',loading:'Loading…',empty:'No managed accounts or pending invitations.',draft:'Draft and edit (including AI formatting)',publish:'Approve and publish (includes drafting)',brand:'Edit brand voice',quota:'Members',channels:'Social channels',limit:'Limit',remaining:'Available seats',confirmRemove:'Remove this member and their new permissions?',confirmCancel:'Cancel invitation?',success:'Saved.',inviteSent:'Invitation processed.',existing:'This user already has an account. Notify them to accept the invitation after signing in.',notice:'New permissions are stored on the server but are not yet enforced by the existing publishing, Pika or brand-voice workflows.',none:'No members.',error:'Action failed.',notAllowed:'No management permission.',refresh:'Refresh',email:'Email',status:'Status',actions:'Actions',noChannels:'No social accounts are linked.' },
    sv: { title:'Användare och behörigheter',open:'👥 Användarhantering',close:'Stäng',customer:'Kundkonto',invite:'Bjud in användare via e-post',send:'Skicka inbjudan',save:'Spara behörigheter',cancel:'Stäng redigering',rights:'Behörigheter per kanal',members:'Kontoanvändare',pending:'Väntar på godkännande',active:'Aktiv',owner:'Kontoägare',admin:'Administratör',sub:'Underanvändare',edit:'Redigera behörigheter',remove:'Ta bort',cancelInvite:'Avbryt inbjudan',invitations:'Dina inbjudningar',accept:'Godkänn inbjudan',loading:'Laddar…',empty:'Inga administrerade konton eller väntande inbjudningar.',draft:'Skapa utkast (inklusive AI-formatering)',publish:'Godkänn och publicera (inkluderar utkast)',brand:'Redigera varumärkesröst',quota:'Underanvändare',channels:'Sociala kanaler',limit:'Gräns',remaining:'Lediga platser',confirmRemove:'Ta bort medlemmen och deras nya behörigheter?',confirmCancel:'Avbryta inbjudan?',success:'Sparat.',inviteSent:'Inbjudan behandlad.',existing:'Användaren har redan ett konto. Be dem godkänna inbjudan efter inloggning.',notice:'Nya behörigheter sparas på servern men används ännu inte av befintlig publicering, Pika eller varumärkesröst.',none:'Inga medlemmar.',error:'Åtgärden misslyckades.',notAllowed:'Ingen behörighet.',refresh:'Uppdatera',email:'E-post',status:'Status',actions:'Åtgärder',noChannels:'Inga sociala konton är anslutna.' }
  };
  const accessLabels = {
    fi: {title:'Omat asiakkuuteni ja käyttöoikeuteni', select:'Näytä asiakkuuden oikeudet', notice:'Tämä on oikeuksien tarkastelunäkymä. Valinta ei vaihda julkaisemisen asiakkuutta.', empty:'Ei aktiivisia jäsenyyksiä.', noRights:'Ei näytettäviä sometilioikeuksia.', owner:'Pääkäyttäjä', admin:'Pääkäyttäjä', member:'Jaettu käyttöoikeus', channels:'Hallinnoitavat sosiaalisen median tilit', draft:'Luonnostelu', publish:'Julkaisu', brand:'Brändiääni', legacy:'Aiemmin myönnetty julkaisuoikeus', all:'Pääkäyttäjäoikeudet tässä asiakkuudessa'},
    en: {title:'My accounts and permissions', select:'View permissions for an account', notice:'Read-only view. Choosing an account does not switch the publishing context.',empty:'No active memberships.',noRights:'No channel permissions to display.',owner:'Account owner',admin:'Administrator',member:'Shared access',channels:'Social media accounts you can manage',draft:'Drafting',publish:'Publishing',brand:'Brand voice',legacy:'Previously granted publishing permission',all:'Administrator rights in this account'},
    sv: {title:'Mina konton och behörigheter',select:'Visa behörigheter för konto',notice:'Endast visning. Valet byter inte publiceringskonto.',empty:'Inga aktiva medlemskap.',noRights:'Inga kanalbehörigheter att visa.',owner:'Kontoägare',admin:'Administratör',member:'Delad åtkomst',channels:'Sociala mediekonton som du kan hantera',draft:'Utkast',publish:'Publicering',brand:'Varumärkesröst',legacy:'Tidigare beviljad publiceringsrätt',all:'Administratörsbehörighet för kontot'},
  };
  const viewLabels = {
    fi: { signed:'Kirjautuneena', choose:'Valitse asiakkuus', select:'Tarkastele asiakkuutta ja sen oikeuksia', management:'Asiakkuus ja palvelupaketti', package:'Nykyinen palvelupaketti', subscription:'Tarkastele tilausta', manage:'Asiakkuuden käyttäjähallinta', monthly:'Kuukausitilaus', yearly:'Vuositilaus', available:'Vapaana', unavailable:'Paketin nimeä ei saatu', subscriptionOnlyOwner:'Tilauksen hallinta kuuluu asiakkuuden omistajalle' },
    en: { signed:'Signed in as', choose:'Choose account', select:'View account and permissions', management:'Account and plan', package:'Current plan', subscription:'View subscription', manage:'Account user management', monthly:'Monthly plan', yearly:'Annual plan', available:'Available', unavailable:'Plan name unavailable', subscriptionOnlyOwner:'Only the account owner can manage subscriptions' },
    sv: { signed:'Inloggad som', choose:'Välj kundkonto', select:'Visa konto och behörigheter', management:'Kundkonto och paket', package:'Nuvarande paket', subscription:'Visa prenumeration', manage:'Användarhantering', monthly:'Månadsabonnemang', yearly:'Årsabonnemang', available:'Lediga', unavailable:'Paketnamnet kunde inte hämtas', subscriptionOnlyOwner:'Endast kontoägaren kan hantera prenumerationer' }
  };
  const inviteLabels = {
    fi:{heading:'Määrittele kutsuttavan käyttöoikeudet',hint:'Oikeudet aktivoituvat vasta, kun käyttäjä hyväksyy kutsun. Ilman valintoja käyttäjä ei saa uusia sometilioikeuksia.',pending:'Kutsuun tallennetut oikeudet (odottavat hyväksyntää)',none:'Ei määriteltyjä sometilioikeuksia',notice:'Käyttöoikeudet kohdistuvat valittuun asiakkuuteen ja kanavaan.',sent:'Kutsu lähetetty. Valitut oikeudet tallennettu.',created:'Kutsu luotu ja valitut oikeudet tallennettu. Sähköpostia ei lähetetty, koska käyttäjällä on jo tunnus. Pyydä käyttäjää hyväksymään kutsu Somevalvomossa.',stale:'Valitse asiakkuus uudelleen ennen kutsun lähettämistä.',tooMany:'Valitse oikeuksia enintään 30 kanavalle.'},
    en:{heading:'Choose the invitee’s permissions',hint:'Permissions become active only after the user accepts. With no selections, no new channel permissions are granted.',pending:'Reserved permissions (pending acceptance)',none:'No channel permissions assigned',notice:'Permissions apply to the selected account and channel.',sent:'Invitation sent. Selected permissions saved.',created:'Invitation created and selected permissions saved. No email was sent because the user already has an account. Ask them to accept the invitation in Somevalvomo.',stale:'Select the account again before sending the invitation.',tooMany:'Choose permissions for at most 30 channels.'},
    sv:{heading:'Välj den inbjudna användarens behörigheter',hint:'Behörigheterna aktiveras först när användaren godkänner inbjudan. Utan val tilldelas inga nya kanalbehörigheter.',pending:'Sparade behörigheter (väntar på godkännande)',none:'Inga kanalbehörigheter tilldelade',notice:'Behörigheterna gäller valt kundkonto och kanal.',sent:'Inbjudan skickad. Valda behörigheter sparade.',created:'Inbjudan skapad och valda behörigheter sparade. Inget e-postmeddelande skickades eftersom användaren redan har ett konto. Be användaren godkänna inbjudan i Somevalvomo.',stale:'Välj kundkonto på nytt innan du skickar inbjudan.',tooMany:'Välj behörigheter för högst 30 kanaler.'}
  };
  const overviewLabels = {
    fi:{title:'Omat ja jaetut sometilit ja käyttöoikeudet',own:'Omat asiakkuudet',shared:'Jaetut asiakkuudet',manage:'Valitse hallinnoitava asiakkuus'},
    en:{title:'My own and shared social accounts and permissions',own:'My own accounts',shared:'Shared accounts',manage:'Choose the account to manage'},
    sv:{title:'Mina egna och delade sociala konton och behörigheter',own:'Mina egna kundkonton',shared:'Delade kundkonton',manage:'Välj kundkonto att administrera'}
  };
  function overviewDict(){return overviewLabels[localStorage.getItem('solone_kieli')]||overviewLabels.fi;}
  function inviteDict(){return inviteLabels[localStorage.getItem('solone_kieli')]||inviteLabels.fi;}
  function liveInvite(){return document.documentElement.dataset.soloneEnv==='live';}
  function viewDict(){return viewLabels[localStorage.getItem('solone_kieli')] || viewLabels.fi;}
  function showSignedIn(){
    const email=localStorage.getItem('user_email') || '';
    $('member-admin-signed-in-label').textContent=viewDict().signed;
    $('member-admin-signed-in-email').textContent=email || '—';
  }
  const myAccess = { accounts: [], selected: '' };
  // Kehitysvaihe 1: asiakkuuden lukutilainen työkonteksti.
  // Tämä ei itsessään myönnä oikeuksia eikä vaihda vanhoja julkaisu-/tilaushakuja.
  let tyokontekstinOmistaja = '';
  function haeValittuTyoskentelyAsiakkuus() {
    const kirjautunut = (localStorage.getItem('user_email') || '').trim().toLowerCase();
    if (!kirjautunut || tyokontekstinOmistaja !== kirjautunut) return null;
    const tili = myAccess.accounts.find(a => a.asiakas_id === myAccess.selected);
    if (!tili) return null;
    return {
      asiakas_id: tili.asiakas_id,
      nimi: tili.nimi || '',
      rooli: tili.rooli || '',
      channels: (tili.channels || []).map(c => ({...c}))
    };
  }
  // Näytön ja työkontekstin rajapinta; ei turvallisuuspäätösten lähde.
  window.haeValittuTyoskentelyAsiakkuus = haeValittuTyoskentelyAsiakkuus;
  window.soloneTyoskentelyAsiakkuudet = () => {
    const email=(localStorage.getItem('user_email')||'').trim().toLowerCase();
    return email && email===tyokontekstinOmistaja ? myAccess.accounts.map(a=>({...a,channels:(a.channels||[]).map(c=>({...c}))})) : [];
  };
  window.haeMuidenTyoskentelyAsiakkuuksienSometilit = () => {
    if (!haeValittuTyoskentelyAsiakkuus()) return [];
    return myAccess.accounts.filter(a=>a.asiakas_id!==myAccess.selected).flatMap(a=>(a.channels||[]).map(c=>String(c.sometili_id)));
  };
  async function alustaTyoskentelyAsiakkuus() {
    // Supabase JWT vahvistetaan ensin session.js:n tarkistaIstunto-funktiossa.
    tyokontekstinOmistaja = '';
    myAccess.accounts = [];
    myAccess.selected = '';
    try {
      const email=(localStorage.getItem('user_email')||'').trim().toLowerCase(), token=localStorage.getItem('supabase_token');
      const response = await request('my_access');
      if(email!==(localStorage.getItem('user_email')||'').trim().toLowerCase()||token!==localStorage.getItem('supabase_token'))return;
      myAccess.accounts = Array.isArray(response.accounts) ? response.accounts : [];
      tyokontekstinOmistaja = (localStorage.getItem('user_email') || '').trim().toLowerCase();
      renderMyAccess();
    } catch (error) {
      // Ei arvata asiakkuutta eikä muuteta vanhan käyttöliittymän toimintoja.
      console.warn('Asiakkuuden työkontekstia ei saatu:', error);
    }
  }
  window.alustaTyoskentelyAsiakkuus = alustaTyoskentelyAsiakkuus;
  const state = { accounts: [], selected: '', data: null, selectedMember: '', loading:false };
  function dict() { return dictionaries[localStorage.getItem('solone_kieli')] || dictionaries.fi; }
  function element(tag, text, attrs={}) { const el = document.createElement(tag); if (text !== undefined && text !== null) el.textContent = String(text); for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v); return el; }
  function clear(node) { node.replaceChildren(); }
  function setMessage(message, isError=false) { const e=$('member-admin-message'); e.textContent=message; e.style.color=isError?'#b91c1c':'#0f766e'; }
  function setInviteMessage(message,isError=false) {
    const e=$('member-admin-invite-message');
    if(!e){setMessage(message,isError);return;}
    e.textContent=message;e.style.color=isError?'#b91c1c':'#0f766e';
    e.hidden=!message;e.style.display=message?'block':'none';
    if(message && e.getClientRects().length)e.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function busy(on) { state.loading=on; for(const x of $('member-admin-modal').querySelectorAll('button,input,select')) x.disabled=on; }
  async function request(action, data={}) {
    const db = haeSupabaseAsiakas();
    const token = localStorage.getItem('supabase_token');
    if (!token) throw new Error('Kirjautuminen puuttuu');
    const response = await fetch(db.url+'/functions/v1/member-admin',{
      method:'POST',headers:{'apikey':db.key,'Authorization':'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({action,...data})
    });
    const result=await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(result.error || dict().error+' (HTTP '+response.status+')');
    return result;
  }
  async function perform(action, data, successMessage, notify=setMessage) {
    if(state.loading) return null;
    busy(true);notify(dict().loading);
    try { const out=await request(action,data);notify(successMessage === '' ? '' : (successMessage || dict().success));return out; }
    catch(e){notify(e.message || dict().error,true);return null;}
    finally{busy(false);}
  }
  async function synchronizeManagement() {
    const selected=liveInvite()?$('member-admin-myaccess-select').value:myAccess.selected;
    const managed=state.accounts.some(a=>a.asiakas_id===selected);
    const panel=$('member-admin-management');
    panel.hidden=!managed;
    if (!managed) {
      state.selected='';state.data=null;state.selectedMember='';
      if(liveInvite()) resetInviteDraft();
      $('member-admin-rights-panel').hidden=true;
      return;
    }
    $('member-admin-customer').value=selected;
    if(state.selected!==selected || !state.data){
      state.selected=selected;
      await reloadList();
    }
    // Vain tilauksen vastuulliselle omistajalle nykyinen Tilaukset-näkymä.
    const role=state.accounts.find(a=>a.asiakas_id===selected)?.rooli;
    $('member-admin-package-order').hidden=(role!=='omistaja');
  }
  function renderMyAccess() {
    const language=localStorage.getItem('solone_kieli') || 'fi';
    const t=accessLabels[language] || accessLabels.fi;
    if(liveInvite()){renderLiveOverview(t);return;}
    $('member-admin-myaccess-title').hidden=false;
    $('member-admin-myaccess-title').textContent=viewDict().choose;
    $('member-admin-myaccess-label').textContent=viewDict().select;
    const select=$('member-admin-myaccess-select');
    const previous=myAccess.selected;
    clear(select);
    const accounts=myAccess.accounts;
    if(!accounts.length){if(document.documentElement.dataset.soloneEnv==='live')myAccess.selected='';select.hidden=true;$('member-admin-myaccess-content').textContent=t.empty;return;}
    select.hidden=false;
    const role=(value)=>value==='omistaja'?t.owner:value==='paakayttaja'?t.admin:t.member;
    for(const account of accounts){
      select.append(element('option',(account.nimi||account.asiakas_id)+(account.rooli==='alikayttaja'?' – '+role(account.rooli):''),{value:account.asiakas_id}));
    }
    myAccess.selected=accounts.some(a=>a.asiakas_id===previous)?previous:accounts[0].asiakas_id;
    // Työkonteksti sidotaan siihen kirjautuneeseen käyttäjään, jonka my_access palautti.
    select.value=myAccess.selected;
    const account=accounts.find(a=>a.asiakas_id===myAccess.selected);
    const content=$('member-admin-myaccess-content');clear(content);
    if(!account)return;
    if(document.documentElement.dataset.soloneEnv==='live'){
      const summary=element('div',undefined,{class:'ma-access-summary'});
      for(const a of accounts){const line=element('div',(a.nimi||'—')+' · '+role(a.rooli));summary.append(line);}
      content.append(summary);
    }
    renderAccessChannels(content,account,t);
  }
  function renderLiveOverview(t){
    const labels=overviewDict();
    const content=$('member-admin-myaccess-content'),select=$('member-admin-myaccess-select'),label=$('member-admin-myaccess-label');
    $('member-admin-myaccess-title').hidden=true;
    // Read-only overview: no new requests or rights; only the verified session's my_access data.
    const email=(localStorage.getItem('user_email')||'').trim().toLowerCase();
    const accounts=email&&email===tyokontekstinOmistaja?myAccess.accounts:[];
    const role=(value)=>value==='omistaja'?t.owner:value==='paakayttaja'?t.admin:t.member;
    const previous=myAccess.selected;
    myAccess.selected=accounts.some(a=>a.asiakas_id===previous)?previous:(accounts[0]?.asiakas_id||'');
    clear(content);
    if(!accounts.length)content.append(element('p',t.empty));
    for(const [heading,group] of [[labels.own,accounts.filter(a=>a.rooli==='omistaja')],[labels.shared,accounts.filter(a=>a.rooli!=='omistaja')]]){
      if(!group.length)continue;
      const section=element('section');section.style.cssText='margin:12px 0 16px;';
      section.append(element('h4',heading,{class:'ma-channel-section-title'}));
      for(const account of group){
        const block=element('div');block.style.cssText='margin-top:10px;padding:10px;border:1px solid #e2e8f0;border-radius:8px;';
        block.append(element('div',(account.nimi||'—')+' · '+role(account.rooli),{class:'ma-access-summary'}));
        renderAccessChannels(block,account,t,false);section.append(block);
      }
      content.append(section);
    }
    // Only the server-returned my_accounts list can select a management target.
    const oldSelection=state.selected||select.value;
    const managed=accounts.filter(a=>state.accounts.some(m=>m.asiakas_id===a.asiakas_id));
    clear(select);
    for(const a of managed)select.append(element('option',(a.nimi||'—')+' · '+role(a.rooli),{value:a.asiakas_id}));
    select.value=managed.some(a=>a.asiakas_id===oldSelection)?oldSelection:(managed[0]?.asiakas_id||'');
    label.textContent=labels.manage;
    // Keep a single management selector below the overview, hidden if there is no choice.
    content.after(label,select);
    label.hidden=select.hidden=managed.length<2;
    label.style.display=managed.length<2?'none':'block';select.style.display=managed.length<2?'none':'block';
  }
  function renderAccessChannels(content,account,t,showHeading=true){
    const channels=account.channels||[];
    if(showHeading)content.append(element('h4',t.channels,{class:'ma-channel-section-title'}));
    if(!channels.length){content.append(element('p',t.noRights));return;}
    const list=element('div',undefined,{class:'ma-channel-list'});
    const channelStyles={
      facebook:{name:'Facebook',mark:'f'},
      instagram:{name:'Instagram',mark:'IG'},
      linkedin:{name:'LinkedIn',mark:'in'},
      website:{name:({fi:'Verkkosivu',en:'Website',sv:'Webbplats'})[localStorage.getItem('solone_kieli')]||'Verkkosivu',mark:'WEB'}
    };
    for(const c of channels){
      if(!Object.hasOwn(channelStyles,c.kanava))continue;
      const code=c.kanava;
      const visual=channelStyles[code];
      const card=element('article',undefined,{class:'ma-channel-card ma-channel-card--'+code});
      const mark=element('span',visual.mark,{class:'ma-channel-icon','aria-hidden':'true'});
      const body=element('div',undefined,{class:'ma-channel-body'});
      body.append(element('h4',visual.name+' · '+(c.nimi||''),{class:'ma-channel-title'}));
      const badges=element('div',undefined,{class:'ma-channel-badges'});
      const addBadge=(label,kind)=>badges.append(element('span',label,{class:'ma-rights-badge ma-rights-badge--'+kind}));
      if(c.saa_luonnostella)addBadge(t.draft,'draft');
      if(c.saa_julkaista)addBadge(t.publish,'publish');
      if(c.saa_muokata_brandia)addBadge(t.brand,'brand');
      body.append(badges);
      if(c.vanha_julkaisuoikeus)body.append(element('small',t.legacy,{class:'ma-legacy-note'}));
      card.append(mark,body);list.append(card);
    }
    content.append(list);
  }
  async function loadMyAccess() {
    const email=(localStorage.getItem('user_email')||'').trim().toLowerCase(), token=localStorage.getItem('supabase_token');
    const response=await perform('my_access',{},'');
    if(!response||email!==(localStorage.getItem('user_email')||'').trim().toLowerCase()||token!==localStorage.getItem('supabase_token'))return;
    const previous=myAccess.selected;
    myAccess.accounts=response.accounts||[];
    tyokontekstinOmistaja=(localStorage.getItem('user_email')||'').trim().toLowerCase();
    renderMyAccess();
    if(document.documentElement.dataset.soloneEnv==='live' && previous!==myAccess.selected)await window.paivitaTyoskentelyAsiakkuus?.();
  }
  function translate() {
    const t=dict();
    showSignedIn();
    $('member-admin-management-heading').textContent=viewDict().management;
    $('member-admin-package-label').textContent=viewDict().package;
    $('member-admin-package-order').textContent=viewDict().subscription;
    const ids={ 'member-admin-title':'title','member-admin-close':'close','member-admin-customer-label':'customer','member-admin-invite-button':'send','member-admin-save-rights':'save','member-admin-cancel-rights':'cancel','member-admin-rights-title':'rights','member-admin-notice':'notice','member-admin-open':'open' };
    for(const [id,key] of Object.entries(ids)) if($(id)) $(id).textContent=t[key];
    $('member-admin-invite-label').firstChild.textContent=t.invite+' ';
    if(liveInvite()) $('member-admin-notice').textContent=inviteDict().notice;
    if(state.data) renderData();
    renderMyAccess();
  }
  function channelRows(data) {
    const items=[];for(const account of data.channels||[]){
      if(account.aktiivinen === false) continue;
      for(const [field,code,label] of [['fb_page_id','facebook','Facebook'],['ig_account_id','instagram','Instagram'],['linkedin_org_id','linkedin','LinkedIn']]){
        if(account[field]) items.push({sometili_id:account.id,kanava:code,label:label+' · '+(account.sivun_nimi||account[field])});
      }
      if(account.website_active===true && account.website_url){
        const name=({fi:'Verkkosivu',en:'Website',sv:'Webbplats'})[localStorage.getItem('solone_kieli')]||'Verkkosivu';
        items.push({sometili_id:account.id,kanava:'website',label:name+' · '+(account.sivun_nimi||account.website_url)});
      }
    }return items;
  }
  function renderData() {
    const d=state.data,t=dict();if(!d)return;
    const usage=d.usage||{},limit=d.limits||{};
    const plan=d.palvelu||{};
    $('member-admin-package').hidden=false;
    $('member-admin-package-name').textContent=plan.nimi || viewDict().unavailable;
    $('member-admin-package-meta').textContent=plan.laskutusvali==='vuosi'?viewDict().yearly:plan.laskutusvali==='kuukausi'?viewDict().monthly:'';
    const usageRoot=$('member-admin-usage');clear(usageRoot);
    const quotaCard=(label,used,max)=>{
      const card=element('div',undefined,{class:'ma-quota-card'});
      card.append(element('span',label));
      card.append(element('strong',`${used} / ${max}`,{class:'ma-quota-number'}));
      card.append(element('small',`${viewDict().available}: ${Math.max(0,max-used)}`,{class:'ma-quota-footer'}));
      return card;
    };
    usageRoot.append(quotaCard(t.quota,Number(usage.alikayttajia||0),Number(limit.alikayttajia||0)),quotaCard(t.channels,Number(usage.sometileja||0),Number(limit.sometileja||0)));
    const form=$('member-admin-invite-form');form.hidden = Number(limit.alikayttajia||0)===0;
    if(liveInvite()){renderInviteRights(d);form.style.display=form.hidden?'none':'flex';}
    const root=$('member-admin-members');clear(root);root.append(element('h3',t.members));
    const members=d.members||[];if(!members.length)root.append(element('p',t.none));
    for(const member of members){
      const card=element('div');card.style.cssText='border:1px solid #e2e8f0;border-radius:8px;padding:10px;margin:8px 0;';
      const role=member.rooli==='omistaja'?t.owner:member.rooli==='paakayttaja'?t.admin:t.sub;
      card.append(element('strong',(member.kutsuttu_sahkoposti||member.user_id||'—')));
      card.append(element('div',role+' · '+(member.tila==='aktiivinen'?t.active:t.pending)));
      if(member.rooli==='alikayttaja'){
        if(liveInvite() && member.tila==='odottaa'){
          const reserved=(d.rights||[]).filter(r=>r.jasen_id===member.id);
          const summary=element('div',undefined,{class:'ma-pending-rights'});
          summary.style.cssText='font-size:.85rem;margin-top:8px;';
          summary.append(element('strong',inviteDict().pending));
          if(!reserved.length) summary.append(element('div',inviteDict().none));
          for(const r of reserved){
            const channel=channelRows(d).find(c=>c.sometili_id===r.sometili_id&&c.kanava===r.kanava);
            const labels=[r.saa_luonnostella?t.draft:'',r.saa_julkaista?t.publish:'',r.saa_muokata_brandia?t.brand:''].filter(Boolean);
            summary.append(element('div',(channel?.label||r.kanava)+' – '+labels.join(', ')));
          }
          card.append(summary);
        }
        const controls=element('div');controls.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;';
        if(member.tila==='aktiivinen'){
          const edit=element('button',t.edit,{type:'button'});edit.addEventListener('click',()=>showRights(member.id));controls.append(edit);
          const remove=element('button',t.remove,{type:'button'});remove.addEventListener('click',()=>changeMembership('remove',member));controls.append(remove);
        } else {
          const cancel=element('button',t.cancelInvite,{type:'button'});cancel.addEventListener('click',()=>changeMembership('cancel',member));controls.append(cancel);
        }
        card.append(controls);
      } root.append(card);
    }
    if(state.selectedMember) renderRightsEditor();
  }
  function showRights(id) { state.selectedMember=id;$('member-admin-rights-panel').hidden=false;renderRightsEditor(); }
  function renderRightsEditor() {
    const root=$('member-admin-rights-list');const d=state.data;if(!d)return;
    renderChannelRights(root,d,(d.rights||[]).filter(r=>r.jasen_id===state.selectedMember));
  }
  function renderChannelRights(root,d,granted,invite=false){
    clear(root);const t=dict();
    const channels=channelRows(d);if(!channels.length){root.append(element('p',t.noChannels));return;}
    const isTeam=(d.limits?.paakayttajia===3 && d.limits?.alikayttajia===20)
      || (invite && /tiimi/i.test(d.palvelu?.nimi||''));
    channels.forEach(channel=>{
      const row=element('div');row.dataset.account=channel.sometili_id;row.dataset.channel=channel.kanava;
      row.style.cssText='border-bottom:1px solid #e2e8f0;padding:10px 0;';row.append(element('strong',channel.label));
      const found=granted.find(x=>x.sometili_id===channel.sometili_id&&x.kanava===channel.kanava)||{};
      for(const [key,label] of [['saa_luonnostella',t.draft],['saa_julkaista',t.publish],['saa_muokata_brandia',t.brand]]) {
        if(isTeam && key!=='saa_luonnostella')continue;
        const wrapper=element('label');wrapper.style.cssText='display:block;margin:6px 0;font-size:.87rem;';
        const input=element('input',undefined,{type:'checkbox'});input.dataset.right=key;input.checked=Boolean(found[key]);
        input.addEventListener('change',()=>{if(key==='saa_julkaista'&&input.checked){const draft=row.querySelector('[data-right="saa_luonnostella"]');if(draft)draft.checked=true;}if(key==='saa_luonnostella'&&!input.checked){const publish=row.querySelector('[data-right="saa_julkaista"]');if(publish)publish.checked=false;}});
        wrapper.append(input,document.createTextNode(' '+label));row.append(wrapper);
      }root.append(row);
    });
  }
  function collectRights(root){
    const rights=[];for(const row of root?.children||[]){
      if(!row.dataset.account)continue;
      const value=(name)=>Boolean(row.querySelector('[data-right="'+name+'"]')?.checked);
      const publishing=value('saa_julkaista');const draft=value('saa_luonnostella')||publishing;const brand=value('saa_muokata_brandia');
      if(draft||brand||row.dataset.channel==='website') rights.push({sometili_id:row.dataset.account,kanava:row.dataset.channel,saa_luonnostella:draft,saa_julkaista:publishing,saa_muokata_brandia:brand});
    }
    return rights;
  }
  function inviteContext(){return (localStorage.getItem('user_email')||'').trim().toLowerCase()+'|'+state.selected;}
  function resetInviteDraft(){
    if(liveInvite())setInviteMessage('');
    const section=$('member-admin-invite-rights');if(section){section.dataset.context='';clear($('member-admin-invite-rights-list'));}
    $('member-admin-email').value='';
  }
  function renderInviteRights(data){
    let section=$('member-admin-invite-rights');
    if(!section){
      section=element('section',undefined,{id:'member-admin-invite-rights'});
      section.style.cssText='flex:1 1 100%;min-width:0;border:1px solid #e2e8f0;border-radius:8px;padding:12px;box-sizing:border-box;';
      section.append(element('h4',undefined,{id:'member-admin-invite-rights-title'}),element('p',undefined,{id:'member-admin-invite-rights-hint'}),element('div',undefined,{id:'member-admin-invite-rights-list'}));
      $('member-admin-invite-button').before(section);
      const message=element('div',undefined,{id:'member-admin-invite-message',role:'status','aria-live':'polite'});
      message.style.cssText='flex:1 1 100%;min-width:0;font-size:.9rem;overflow-wrap:anywhere;';message.hidden=true;
      $('member-admin-invite-button').before(message);
    }
    const root=$('member-admin-invite-rights-list'),context=inviteContext();
    const retained=section.dataset.context===context?collectRights(root):[];
    if(section.dataset.context!==context){$('member-admin-email').value='';setInviteMessage('');}
    section.dataset.context=context;
    $('member-admin-invite-rights-title').textContent=inviteDict().heading;
    $('member-admin-invite-rights-hint').textContent=inviteDict().hint;
    renderChannelRights(root,data,retained,true);
  }
  async function changeMembership(action, member) {
    const t=dict();if(!confirm(action==='cancel'?t.confirmCancel:t.confirmRemove))return;
    const result=await perform(action,{asiakas_id:state.selected,jasen_id:member.id});
    if(result) await reloadList();
  }
  async function reloadList() {
    if(!state.selected)return;
    const customer=state.selected;
    if(liveInvite()){
      state.data=null;
      const form=$('member-admin-invite-form');form.hidden=true;form.style.display='none';
    }
    const data=await perform('list',{asiakas_id:customer},'');
    if(!data||customer!==state.selected)return;
    state.data=data;state.selectedMember='';$('member-admin-rights-panel').hidden=true;renderData();
  }
  async function renderInvites() {
    const result=await perform('my_invites',{},'');if(!result)return;
    const root=$('member-admin-invites');clear(root);const list=result.invitations||[];if(!list.length)return;
    root.append(element('h3',dict().invitations));
    for(const inv of list){const row=element('div');row.style.cssText='padding:8px;border:1px solid #e2e8f0;margin:6px 0;border-radius:8px;';
      row.append(element('span',(inv.asiakas_nimi||(document.documentElement.dataset.soloneEnv==='live'?(({fi:'Asiakkuus',en:'Account',sv:'Kundkonto'})[localStorage.getItem('solone_kieli')]||'Asiakkuus'):inv.asiakas_id))+' · '+dict().pending+' '));
      const button=element('button',dict().accept,{type:'button'});button.addEventListener('click',async()=>{
        const done=await perform('accept',{asiakas_id:inv.asiakas_id,jasen_id:inv.id});if(done){await loadMyAccess();await renderInvites();await loadAccounts();if(document.documentElement.dataset.soloneEnv==='live'){await window.paivitaTyoskentelyAsiakkuus?.();setMessage(dict().success);}}
      });row.append(button);root.append(row);
    }
  }
  async function loadAccounts() {
    const result=await perform('my_accounts',{},'');if(!result)return;
    state.accounts=result.accounts||[];
    const sel=$('member-admin-customer');clear(sel);
    for(const a of state.accounts){sel.append(element('option',(a.nimi||a.asiakas_id)+' · '+(a.rooli==='omistaja'?dict().owner:dict().admin),{value:a.asiakas_id}));}
    state.selected='';state.data=null;
    if(liveInvite())renderMyAccess();
    await synchronizeManagement();
    if(!state.selected && !myAccess.accounts.length && !$('member-admin-invites').childElementCount)setMessage(dict().empty);
  }
  async function open() {
    if(liveInvite()){state.accounts=[];state.selected='';state.data=null;resetInviteDraft();$('member-admin-management').hidden=true;}
    $('member-admin-modal').style.display='flex';translate();
    await loadMyAccess();await renderInvites();await loadAccounts();
  }
  function close() { $('member-admin-modal').style.display='none';state.selectedMember=''; }
  // Näytä käyttäjän omat odottavat kutsut kirjautumisen jälkeen.
  // Virhe ei estä Somevalvomon muiden toimintojen käyttöä.
  async function tarkistaOdottavatJasenkutsut() {
    try {
      const result = await request('my_invites');
      if ((result.invitations || []).length > 0) await open();
    } catch (error) {
      console.warn('Jäsenkutsujen tarkistus epäonnistui:', error);
    }
  }
  window.tarkistaOdottavatJasenkutsut=tarkistaOdottavatJasenkutsut;
  window.avaaJasenhallinta=open;
  window.suljeJasenhallinta=close;
  window.paivitaJasenhallinnanKieli=translate;
  $('member-admin-myaccess-select').addEventListener('change',async e=>{
    if(document.documentElement.dataset.soloneEnv==='live') {
      await synchronizeManagement();
    }else {
      myAccess.selected=e.target.value;
      renderMyAccess();
      await synchronizeManagement();
      if (typeof window.paivitaTyoskentelyAsiakkuus === 'function') await window.paivitaTyoskentelyAsiakkuus();
    }
  });
  // Sisäinen valitsin on piilotettu, eikä käyttäjä voi vaihtaa hallintakontekstia erikseen.
  $('member-admin-package-order').addEventListener('click',()=>{
    if(typeof window.avaaTilauksetModaali==='function'){
      suljeJasenhallinta();
      window.avaaTilauksetModaali();
    }
  });
  $('member-admin-invite-form').addEventListener('submit',async e=>{
    e.preventDefault();const input=$('member-admin-email'),email=input.value.trim();if(!email||!state.selected)return;
    if(liveInvite()){
      setMessage('');
      if(!state.data||$('member-admin-invite-rights')?.dataset.context!==inviteContext()) {setInviteMessage(inviteDict().stale,true);return;}
      const rights=collectRights($('member-admin-invite-rights-list'));
      if(rights.length>30){setInviteMessage(inviteDict().tooMany,true);return;}
      const context=inviteContext();
      const result=await perform('invite',{asiakas_id:state.selected,email,rights},'',setInviteMessage);
      if(result){
        resetInviteDraft();await reloadList();
        if(context===inviteContext()){
          const message=result.email_sent===false?inviteDict().created:inviteDict().sent;
          if($('member-admin-invite-form').hidden){setMessage(message);}
          else setInviteMessage(message);
        }
      }
      return;
    }
    const result=await perform('invite',{asiakas_id:state.selected,email},dict().inviteSent);
    if(result){input.value='';await reloadList();if(document.documentElement.dataset.soloneEnv==='live')setMessage(result.email_sent===false?(({fi:'Kutsu luotu. Käyttäjä voi hyväksyä sen Somevalvomossa.',en:'Invitation created. The user can accept it in Somevalvomo.',sv:'Inbjudan skapad. Användaren kan godkänna den i Somevalvomo.'})[localStorage.getItem('solone_kieli')]||'Kutsu luotu.')+' '+dict().existing:(({fi:'Kutsu lähetetty.',en:'Invitation sent.',sv:'Inbjudan skickad.'})[localStorage.getItem('solone_kieli')]||dict().inviteSent));else if(result.email_sent===false)setMessage(dict().existing);}
  });
  $('member-admin-save-rights').addEventListener('click',async()=>{
    if(!state.selectedMember||!state.data)return;
    const rights=collectRights($('member-admin-rights-list'));
    const out=await perform(rights.some(r=>r.kanava==='website')?'set_rights_v2':'set_rights',{asiakas_id:state.selected,jasen_id:state.selectedMember,rights});if(out)await reloadList();
  });
  $('member-admin-cancel-rights').addEventListener('click',()=>{state.selectedMember='';$('member-admin-rights-panel').hidden=true;});
})();
