// SolOne Somevalvomo – julkaisutoiminnot. Erotettu testi.html:stä; ei muuta API-reittejä.
    // Kielisanasto käyttöliittymän dynaamisiin ilmoituksiin.
    function solonePostSanasto() {
        const kieli = localStorage.getItem('solone_kieli') || 'fi';
        return tekstit[kieli] || tekstit.fi;
    }

    function soloneLiveAiViesti(code, recovered) {
        const k = localStorage.getItem('solone_kieli') || 'fi';
        const texts = {
            fi: ['Kokeilujakson AI-muotoilukiintiö ei ole käytettävissä.','Asiakkuudella ei ole voimassa olevaa tilausta.','AI-kiintiön tarkistus epäonnistui.',' Luonnos tallennettiin ja voit muokata sitä käsin.',' Luonnos tallennettiin, mutta sen muokattavaa tilaa ei voitu vahvistaa. Tarkista luonnos ennen uutta tallennusta.'],
            en: ['The trial AI formatting allowance is unavailable.','The account has no valid subscription.','The AI allowance could not be checked.',' The draft was saved and can be edited manually.',' The draft was saved, but its editable state could not be confirmed. Check the draft before saving again.'],
            sv: ['Provperiodens AI-kvot är inte tillgänglig.','Kundkontot har inget giltigt abonnemang.','AI-kvoten kunde inte kontrolleras.',' Utkastet sparades och kan redigeras manuellt.',' Utkastet sparades, men redigeringsläget kunde inte bekräftas. Kontrollera utkastet innan du sparar igen.']
        };
        const i = ['LIVE_AI_QUOTA_BLOCKED','LIVE_AI_NO_ACTIVE_ORDER','LIVE_AI_QUOTA_CHECK_FAILED'].indexOf(code);
        if (i < 0) return null;
        const t = texts[k] || texts.fi;
        return t[i] + (recovered === true ? t[3] : recovered === false ? t[4] : '');
    }

    // DEMOssa ennakkotarkistus ei kuluta AI-kiintiötä. LIVE ei kutsu DEMO-toimintoa.
    function soloneOnDemoAiKiintio() {
        return window.location.origin === 'https://demo.solone.fi';
    }

    async function soloneTarkistaDemoAiKiintio() {
        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');
        try {
            const response = await fetch(db.url + '/functions/v1/make-proxy', {
                method: 'POST',
                headers: { 'apikey': db.key, 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'quota-check' })
            });
            const data = await response.json().catch(() => null);
            if (response.ok && data?.allowed === true) return true;
            alert(response.status === 429 && data?.code === 'DEMO_AI_QUOTA_EXHAUSTED'
                ? solonePostSanasto().demoAiQuotaReached : solonePostSanasto().demoAiQuotaCheckFailed);
        } catch (err) {
            alert(solonePostSanasto().demoAiQuotaCheckFailed);
        }
        return false;
    }

    // LIVE V2 and DEMO share this source, but not the Edge Function.
    function solonePostProxyPath() {
        return soloneOnDemoAiKiintio() ? '/functions/v1/make-proxy' : '/functions/v1/make-proxy-v2';
    }

    // P2.6.6: LIVE trial display only; no quota consumption.
    const soloneLiveQuotaLabels = {
        fi: {left:'AI-julkaisumuotoiluja jäljellä',full:'30 AI-muotoilun kokeilukiintiö on käytetty.',paid:'Siirry maksulliseen tilaukseen Tilaus-näkymässä.'},
        en: {left:'AI post formatting uses remaining',full:'The 30-use trial AI formatting allowance is exhausted.',paid:'Go to Subscriptions to choose a paid plan.'},
        sv: {left:'Återstående AI-formateringar',full:'Provperiodens 30 AI-formateringar är förbrukade.',paid:'Gå till Abonnemang för att välja ett betalabonnemang.'}
    };
    function soloneQuotaText() {return soloneLiveQuotaLabels[localStorage.getItem('solone_kieli')]||soloneLiveQuotaLabels.fi;}
    // P2.6.7: no quota is consumed here. Cache only for card presentation;
    // every AI action rechecks the server before any upload, write or notice.
    const soloneLiveQuotaCache = new Map();
    const soloneLiveQuotaPending = new Map();
    let soloneQuotaSession=null;
    function soloneQuotaSessionCheck(){const token=localStorage.getItem('supabase_token');if(soloneQuotaSession!==token){soloneLiveQuotaCache.clear();soloneLiveQuotaPending.clear();soloneQuotaSession=token;}return token;}
    function soloneCachedQuota(id){soloneQuotaSessionCheck();return soloneLiveQuotaCache.get(String(id));}
    function soloneLiveQuotaMessage() { const t=soloneQuotaText();return t.full+' '+t.paid; }
    async function soloneHaeLiveKiintio(id, fresh=false) {
        if(soloneOnDemoAiKiintio()) return {trial:false};
        if(!id) throw new Error(solonePostSanasto().liveNoAccount);
        const token=soloneQuotaSessionCheck();
        const key=String(id), cached=soloneLiveQuotaCache.get(key);
        if(!fresh && cached && Date.now()-cached.at<10000) return cached.data;
        if(soloneLiveQuotaPending.has(key)) return soloneLiveQuotaPending.get(key);
        const job=(async()=>{
            const db=haeSupabaseAsiakas();
            const response=await fetch(db.url+'/functions/v1/make-proxy-v2',{
                method:'POST',headers:{apikey:db.key,Authorization:'Bearer '+token,'Content-Type':'application/json'},
                body:JSON.stringify({action:'ai-quota-status',sometili_id:String(id)})
            });
            const data=await response.json();
            if(!response.ok || typeof data.trial!=='boolean' || (data.trial && typeof data.exhausted!=='boolean') || token!==localStorage.getItem('supabase_token')) throw new Error(solonePostSanasto().liveQuotaCheckFailed);
            soloneLiveQuotaCache.set(key,{at:Date.now(),data});return data;
        })();
        soloneLiveQuotaPending.set(key,job);
        try{return await job;}finally{if(soloneLiveQuotaPending.get(key)===job)soloneLiveQuotaPending.delete(key);}
    }
    async function soloneTarkistaLiveAi(id, postId) {
        if(soloneOnDemoAiKiintio())return true;
        let viesti;
        try { const data=await soloneHaeLiveKiintio(id,true);if(!data.trial||!data.exhausted)return true;viesti=soloneLiveQuotaMessage(); }
        catch(e){viesti=solonePostSanasto().liveQuotaCheckFailed;}
        if(postId){naytaJulkaisunIlmoitus(postId,viesti,'error');const card=document.getElementById('card-'+postId);if(card)soloneLiveKortinKiintio(card,postId);}else alert(viesti);
        return false;
    }
    function soloneLiveKanavaSallittu(tiliId, kanava, oikeus='draft') {
        if(soloneWebCodes[kanava])return soloneWebAllowed(tiliId,kanava,oikeus);
        const parts={FB:['facebook'],IG:['instagram'],LI:['linkedin'],FB_IG:['facebook','instagram'],FB_IG_LI:['facebook','instagram','linkedin'],FACEBOOK:['facebook'],INSTAGRAM:['instagram'],LINKEDIN:['linkedin'],MOLEMMAT:['facebook','instagram']}[String(kanava||'').toUpperCase()];
        const t=kayttajanSometilit.find(x=>String(x.id)===String(tiliId));
        if(!parts||!t||t.aktiivinen===false)return false;
        const ctx=soloneJaettuKohde(tiliId);
        if(ctx?.rooli==='alikayttaja')return parts.every(k=>(ctx.channels||[]).some(c=>String(c.sometili_id)===String(tiliId)&&c.kanava===k&&(oikeus==='publish'?c.saa_julkaista:(c.saa_luonnostella||c.saa_julkaista))));
        const fields={facebook:'fb_page_id',instagram:'ig_account_id',linkedin:'linkedin_org_id'};
        return parts.every(k=>Boolean(t[fields[k]]));
    }
    function soloneLiveLuontikanavaSallittu(tiliId,kanava){
        if(soloneWebCodes[kanava])return soloneWebAllowed(tiliId,kanava);
        return (!soloneJaettuKohde(tiliId)||['FB','IG','LI'].includes(kanava))&&soloneLiveKanavaSallittu(tiliId,kanava);
    }
    function soloneSuodataKanavat(select, allowed) {
        if(!select)return;
        for(const opt of select.options){opt.disabled=!allowed(opt.value);opt.hidden=opt.disabled;}
        if(!allowed(select.value))select.value=Array.from(select.options).find(o=>!o.disabled)?.value||'';
    }
    function soloneLiveKortinKiintio(card, id) {
        if(soloneOnDemoAiKiintio()||!card.dataset.aiSometili)return;
        const account=card.dataset.aiSometili;
        const apply=data=>{
            if(card.dataset.aiSometili!==account)return;
            const full=data.trial&&data.exhausted;
            for(const b of card.querySelectorAll('[data-live-ai], textarea, select, button[onclick^="kaytaOmaaTekstia"], button[onclick^="palautaEnsimmainenVersio"]')){
                if(full){if(!b.dataset.liveQuotaBlocked)b.dataset.liveQuotaWasDisabled=String(b.disabled);b.dataset.liveQuotaBlocked='true';b.disabled=true;b.title=soloneLiveQuotaMessage();b.style.opacity='.5';}
                else if(b.dataset.liveQuotaBlocked){delete b.dataset.liveQuotaBlocked;b.disabled=b.dataset.liveQuotaWasDisabled==='true'||(b.hasAttribute('data-live-ai')&&soloneAiMuotoiluOdottaa.has(String(id)));delete b.dataset.liveQuotaWasDisabled;b.title='';b.style.opacity='';}
            }
            const el=card.querySelector('#julkaisu-ilmoitus-'+id);
            if(full&&el&&!el.textContent){el.dataset.liveQuotaNotice='true';el.textContent=soloneLiveQuotaMessage();el.className='ilmoitus error';el.style.display='block';}
            else if(!full&&el?.dataset.liveQuotaNotice){delete el.dataset.liveQuotaNotice;el.textContent='';el.style.display='none';}
        };
        const cached=soloneCachedQuota(account);if(cached&&Date.now()-cached.at<10000)apply(cached.data);
        soloneHaeLiveKiintio(account).then(apply).catch(()=>{});
    }
    let soloneLiveQuotaUiNonce=0;
    async function soloneNaytaLiveKiintio(sometiliId) {
        const nonce=++soloneLiveQuotaUiNonce;
        let node=document.getElementById('solone-live-ai-kiintio');
        if(!node){
            node=document.createElement('div');node.id='solone-live-ai-kiintio';
            node.setAttribute('role','status');node.setAttribute('aria-live','polite');
            node.style.cssText='padding:10px 12px;margin:10px 0;border:1px solid #cbd5e1;border-radius:8px;font-size:.9rem;';
            document.getElementById('uusi-kohteet')?.insertAdjacentElement('afterend',node);
        }
        if(!node)return;
        node.hidden=true;node.textContent='';
        node.dataset.request='';
        if(soloneOnDemoAiKiintio()||!sometiliId)return;
        const button=document.getElementById('btn-luo-luonnos');
        if(button&&document.getElementById('uusi-tallennus-tyyppi')?.value!=='projekti'){button.dataset.liveQuotaBlocked='true';button.disabled=true;}
        const request=String(sometiliId);
        node.dataset.request=request;
        try{
            const data=await soloneHaeLiveKiintio(request);
            if(nonce!==soloneLiveQuotaUiNonce||node.dataset.request!==request||document.getElementById('uusi-sometili-valinta')?.value!==request)return;
            if(button&&document.getElementById('uusi-tallennus-tyyppi')?.value!=='projekti'&&!button.dataset.liveSaving){button.disabled=Boolean(data.trial&&data.exhausted);if(!button.disabled)delete button.dataset.liveQuotaBlocked;}
            if(data.trial!==true)return;
            const lang=soloneQuotaText();
            node.textContent=lang.left+': '+data.remaining+' / '+data.limit+(data.exhausted?' · '+lang.full+' '+lang.paid:'');
            node.hidden=false;
        }catch{if(nonce===soloneLiveQuotaUiNonce&&node.dataset.request===request){node.textContent=solonePostSanasto().liveQuotaCheckFailed;node.hidden=false;}}
    }

    let soloneDemoLuonnosAvausKaynnissa = false;

    // Uuden someluonnoksen kuvatarkistus: virhe näkyy kuvanvalinnan vieressä.
    function soloneLuonnoksenKuvavirhe(nayta) {
        const alue = document.getElementById('uusi-kuva-virhe');
        if (!alue) {
            if (nayta) alert(solonePostSanasto().draftImageRequired);
            return;
        }
        alue.textContent = solonePostSanasto().draftImageRequired;
        alue.style.display = nayta ? 'block' : 'none';
        if (nayta) alue.scrollIntoView({block: 'nearest'});
    }

    // Apufunktio valitun tiedoston nimen näyttämiseen
    function paivitaValittuTiedostoNimi(input) {
        const span = document.getElementById('tiedosto-nimi-span');
        if (input.files && input.files[0]) {
            span.textContent = input.files[0].name;
            soloneLuonnoksenKuvavirhe(false);
        }
    }

    // --- ÄLYKÄS LAITTEEN OMA / WEB SPEECH API SANELU (TUNNISTAA KIELESTÄ RIIPPUMATTA) ---
    function kaynnistaSanelu() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            alert(solonePostSanasto().dictationUnsupported);
            return;
        }

        const recognition = new SpeechRecognition();
        
        // Haetaan käyttäjän laitteen tai selaimen oletuskieli automaattisesti, 
        // jotta se tukee suoraan myös turkkia, hindiä, nepalia tai mitä tahansa kieltä!
        recognition.lang = navigator.language || 'fi-FI';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        const saneluNappi = document.getElementById('btn-sanelu');
        const rawKentta = document.getElementById('uusi-raw-teksti');

        recognition.onstart = function() {
            if (saneluNappi) {
                saneluNappi.style.backgroundColor = '#ef4444';
                saneluNappi.textContent = solonePostSanasto().dictationListening;
            }
        };

        recognition.onresult = function(event) {
            const puheTeksti = event.results[0][0].transcript;
            if (rawKentta) {
                rawKentta.value = rawKentta.value ? rawKentta.value + ' ' + puheTeksti : puheTeksti;
            }
        };

        recognition.onerror = function(event) {
            console.error("Saneluvirhe:", event.error);
            naytaIlmoitus(solonePostSanasto().dictationError + event.error, "error");
        };

        recognition.onend = function() {
            if (saneluNappi) {
                saneluNappi.style.backgroundColor = '#64748b';
                saneluNappi.textContent = solonePostSanasto().btnDictation;
            }
        };

        recognition.start();
    }


    function paivitaLuoNapinTeksti() {
        const nappi = document.getElementById('btn-luo-luonnos');
        const ohita = document.getElementById('uusi-ohita-ai')?.checked;
        const aktiivinenKieli = localStorage.getItem('solone_kieli') || 'fi';
        if (nappi) {
            if (aktiivinenKieli === 'en') {
                nappi.textContent = ohita ? '💾 Save draft as-is' : '🚀 Create & Process with AI';
            } else if (aktiivinenKieli === 'sv') {
                nappi.textContent = ohita ? '💾 Spara utkast som det är' : '🚀 Skapa & bearbeta med AI';
            } else {
                nappi.textContent = ohita ? '💾 Tallenna luonnos sellaisenaan' : '🚀 Luo ja käsittele AI:lla';
            }
        }
    }

    async function optimoiKuva(tiedosto) {
        if (!tiedosto) return tiedosto;
        
        const onKuva = (tiedosto.type && tiedosto.type.startsWith('image/')) || 
                       /\.(jpe?g|png|webp|heic)$/i.test(tiedosto.name);
        
        if (!onKuva) return tiedosto;

        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const MAX_KOKO = 1920;
                    let width = img.width;
                    let height = img.height;

                    if (width > height) {
                        if (width > MAX_KOKO) {
                            height = Math.round((height * MAX_KOKO) / width);
                            width = MAX_KOKO;
                        }
                    } else {
                        if (height > MAX_KOKO) {
                            width = Math.round((width * MAX_KOKO) / height);
                            height = MAX_KOKO;
                        }
                    }

                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;

                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);

                    canvas.toBlob((blob) => {
                        if (!blob) {
                            resolve(tiedosto);
                            return;
                        }
                        const uusiNimi = tiedosto.name.replace(/\.[^/.]+$/, "") + ".jpg";
                        const optimoituTiedosto = new File([blob], uusiNimi, {
                            type: 'image/jpeg',
                            lastModified: Date.now()
                        });
                        resolve(optimoituTiedosto);
                    }, 'image/jpeg', 0.85);
                };
                img.onerror = () => resolve(tiedosto);
                img.src = e.target.result;
            };
            reader.onerror = () => resolve(tiedosto);
            reader.readAsDataURL(tiedosto);
        });
    }


    function kaynnistaMakeSkenaario(id) {
        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');
        // Palauta kuittaus kutsujalle. HTTP 200 ei vielä todista somejulkaisua.
        return fetch(db.url + solonePostProxyPath(), {
            method: 'POST',
            headers: { 'apikey': db.key, 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'publish', id: id })
        }).then(response => {
            if (!response.ok) throw new Error('HTTP ' + response.status);
        });
    }

    let kayttajanSometilit = [];
    let sometilienLatausVirhe = false;

    // Säilytä käyttäjän valitsema ajastusaika automaattisen korttipäivityksen yli.
    // Arvo lähetetään tietokantaan vasta, kun käyttäjä hyväksyy julkaisun.
    const soloneAjastusValinnat = new Map();
    function muistaAjastusValinta(id, arvo) {
        soloneAjastusValinnat.set(String(id), arvo);
    }

    // Uuden luonnoksen AI-käsittelyilmoitus näkyy tallennetun käsittelytilan ajan.
    let soloneSeurattavaLuonnosId = null;
    let soloneKasittelyilmoitusTeksti = null;


    function kasitteleProjektiValinta(arvo) {
        const uusiSyottoLohko = document.getElementById('uusi-projekti-syotto-lohko');
        if (arvo === '_UUSI_') {
            uusiSyottoLohko.style.display = 'block';
            document.getElementById('uusi-projekti-nimi-syotto').focus();
        } else {
            uusiSyottoLohko.style.display = 'none';
        }
    }

    async function lataaProjektienNimetValikkoon() {
        const token = localStorage.getItem('supabase_token');
        const valikko = document.getElementById('uusi-projekti-valinta');
        if (!valikko || !token) return;

        try {
            const res = await fetch(`${SUPABASE_URL}/rest/v1/solone_projektit?select=projekti`, {
                headers: { 'apikey': ANON_KEY, 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) return;
            const data = await res.json();
            const uniikit = [...new Set(data.map(d => d.projekti).filter(Boolean))];

            if (!uniikit.includes('SolOne')) uniikit.unshift('SolOne');

            let html = uniikit.map(p => `<option value="${p}">${p}</option>`).join('');
            html += '<option value="_UUSI_">+ Luo uusi projekti...</option>';
            valikko.innerHTML = html;
        } catch (e) {
            console.log("Projektien nimien haku ei onnistunut:", e);
        }
    }

    function vaihdaTallennusTyyppi(tyyppi) {
        soloneLuonnoksenKuvavirhe(false);
        const someKentat = document.getElementById('uusi-kohteet');
        const profiiliLohko = document.getElementById('uusi-profiili-lohko');
        const sometiliLohko = document.getElementById('uusi-sometili-valinta-lohko');
        const projektiKentat = document.getElementById('projekti-lisakentat');
        const luoNappi = document.getElementById('btn-luo-luonnos');
        const otsikkoTeksti = document.getElementById('label-raw-teksti');
        const liiteTeksti = document.getElementById('label-liitetiedosto');

        if (tyyppi === 'projekti') {
            if (someKentat) someKentat.style.display = 'none';
            if (profiiliLohko) profiiliLohko.style.display = 'none';
            if (sometiliLohko) sometiliLohko.style.display = 'none';
            if (projektiKentat) projektiKentat.style.display = 'block';
            if (otsikkoTeksti) otsikkoTeksti.textContent = 'Työvaiheen nimi / Tehtävä:';
            if (liiteTeksti) liiteTeksti.textContent = 'Liitetiedosto tai kuva (tallentuu yksityiseen säilöön):';
            luoNappi.textContent = '📁 Tallenna projektilistaan';
            if(!soloneOnDemoAiKiintio())luoNappi.disabled=!tilaOnAktiivinen();
        } else {
            if (someKentat) someKentat.style.display = 'grid';
            if (profiiliLohko) profiiliLohko.style.display = 'block';
            if (sometiliLohko && kayttajanSometilit && kayttajanSometilit.length > 0) sometiliLohko.style.display = 'block';
            if (projektiKentat) projektiKentat.style.display = 'none';
            if (otsikkoTeksti) otsikkoTeksti.textContent = 'Julkaisun aihe / Alkuperäinen teksti:';
            if (liiteTeksti) liiteTeksti.textContent = solonePostSanasto().lblSelectImage;
            paivitaLuoNapinTeksti();
            if(!soloneOnDemoAiKiintio()&&document.getElementById('uusi-sometili-valinta')?.value)void soloneNaytaLiveKiintio(document.getElementById('uusi-sometili-valinta').value);
        }
    }

    let soloneUudenLuonnoksenJaettuId = null;
    let soloneJaetunLuonnoksenValikot = null;
    const soloneJaetutKanavat = { FB: 'facebook', IG: 'instagram', LI: 'linkedin' };
    function soloneJaetunLuonnoksenKanavaSallittu(ctx, tiliId, kanava) {
        return Boolean(ctx && soloneJaetutKanavat[kanava] && (ctx.channels || []).some(c =>
            c.sometili_id === tiliId && c.kanava === soloneJaetutKanavat[kanava] &&
            (c.saa_luonnostella || c.saa_julkaista)));
    }
    function solonePalautaLuonnoksenKanavat() {
        const saved = soloneJaetunLuonnoksenValikot;
        if (!saved) return;
        saved.tili.removeEventListener('change', saved.update);
        for (const opt of [...saved.kanava.options])if(opt.dataset.k14Web)opt.remove();
        for (const [opt, disabled, hidden] of saved.options) { opt.disabled = disabled; opt.hidden = hidden; }
        saved.kanava.value = saved.value;
        soloneJaetunLuonnoksenValikot = null;
    }
    function soloneRajaaLuonnoksenKanavat(ctx, tili, kanava) {
        solonePalautaLuonnoksenKanavat();
        const options = Array.from(kanava.options).map(o => [o, o.disabled, o.hidden]);
        const update = () => {
            for (const [opt] of options) {
                const allowed = soloneJaetunLuonnoksenKanavaSallittu(ctx, tili.value, opt.value);
                opt.disabled = !allowed; opt.hidden = !allowed;
            }
            if (!soloneJaetunLuonnoksenKanavaSallittu(ctx, tili.value, kanava.value)) {
                kanava.value = options.find(([o]) => !o.disabled)?.[0].value || '';
            }
        };
        soloneJaetunLuonnoksenValikot = {tili, kanava, options, update, value: kanava.value};
        tili.addEventListener('change', update);
        update();
    }
    async function soloneJaetunKortinPyynto(id, action, extra={}){
        const ctx=soloneJaettuKohde(document.getElementById('card-'+id)?.dataset.aiSometili);
        if(!ctx)throw new Error(solonePostSanasto().liveChannelUnavailable);
        const db=haeSupabaseAsiakas();
        const res=await fetch(db.url+'/functions/v1/shared-drafts',{method:'POST',headers:{apikey:db.key,Authorization:'Bearer '+localStorage.getItem('supabase_token'),'Content-Type':'application/json'},body:JSON.stringify({action,asiakas_id:ctx.asiakas_id,id,...extra})});
        return res;
    }
    async function soloneLuoJaettuLuonnos(ctx, tiedot, tiedosto) {
        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');
        if (!token || !soloneJaetunLuonnoksenKanavaSallittu(ctx, tiedot.sometili_id, tiedot.kanava))
            throw new Error(solonePostSanasto().subscriptionRequiredCreate);
        let image_b64;
        if (tiedosto) {
            const kuva = await optimoiKuva(tiedosto);
            if (kuva.type !== 'image/jpeg' || kuva.size > 4800000) throw new Error('JPEG, max. 4.8 MB');
            image_b64 = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result).split(',')[1]);
                reader.onerror = () => reject(new Error('Image read failed'));
                reader.readAsDataURL(kuva);
            });
        }
        const current = soloneJaettuKohde(tiedot.sometili_id);
        if (localStorage.getItem('supabase_token') !== token || document.getElementById('uusi-sometili-valinta')?.value !== tiedot.sometili_id || current?.asiakas_id !== ctx.asiakas_id || !soloneJaetunLuonnoksenKanavaSallittu(current, tiedot.sometili_id, tiedot.kanava))
            throw new Error(solonePostSanasto().subscriptionRequiredCreate);
        const res = await fetch(db.url + '/functions/v1/shared-drafts', {
            method: 'POST', headers: {'apikey': db.key, 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'},
            body: JSON.stringify({...tiedot, action: 'create', asiakas_id: ctx.asiakas_id,
                kanava: soloneJaetutKanavat[tiedot.kanava], image_b64})
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.id) throw new Error(data?.error || 'HTTP ' + res.status);
        return data;
    }

    async function avaaUusiPostausModaali() {
        const jaettu = soloneOnDemoAiKiintio()?soloneJaetunLuonnoksenKonteksti():null;
        const avausVersio=soloneTyokontekstiVersio;
        if (soloneOnDemoAiKiintio() && !tilaOnAktiivinen()) {
            alert(solonePostSanasto().subscriptionRequiredCreate);
            return false;
        }
        if (soloneOnDemoAiKiintio()) {
            if (soloneDemoLuonnosAvausKaynnissa) return false;
            soloneDemoLuonnosAvausKaynnissa = true;
            try {
                if (!await soloneTarkistaDemoAiKiintio()) return false;
            } finally {
                soloneDemoLuonnosAvausKaynnissa = false;
            }
        }

        if(!soloneOnDemoAiKiintio()) {
            if(soloneDemoLuonnosAvausKaynnissa)return false;
            soloneDemoLuonnosAvausKaynnissa=true;
            try {
                await lataaKayttajanSometilit();
                await soloneWebRefresh();
                const eligible=kayttajanSometilit.filter(t=>['FB','IG','LI','WEB'].some(k=>soloneLiveKanavaSallittu(t.id,k)));
                const ids=eligible.map(t=>t.id);
                if(!ids.length && localStorage.getItem('user_email')!=='pasi@solone.fi'){alert(solonePostSanasto().liveNoAccount);return false;}
                if(ids.length){
                    const quotas=await Promise.allSettled(ids.map(id=>soloneHaeLiveKiintio(id,true)));
                    if(!quotas.some(q=>q.status==='fulfilled'&&(!q.value.trial||!q.value.exhausted))){
                        alert(quotas.every(q=>q.status==='fulfilled'&&q.value.trial&&q.value.exhausted)?soloneLiveQuotaMessage():solonePostSanasto().liveQuotaCheckFailed);return false;
                    }
                }
                if(avausVersio!==soloneTyokontekstiVersio)return false;
            }catch(e){alert(e.message||solonePostSanasto().liveQuotaCheckFailed);return false;}
            finally{soloneDemoLuonnosAvausKaynnissa=false;}
        }
        solonePalautaLuonnoksenKanavat();
        soloneUudenLuonnoksenJaettuId = jaettu?.asiakas_id || null;
        document.getElementById('uusi-raw-teksti').value = '';
        const ohitaAiValinta = document.getElementById('uusi-ohita-ai');
        if (ohitaAiValinta) ohitaAiValinta.checked = false;

        const kuvaInput = document.getElementById('uusi-kuva-tiedosto');
        if (kuvaInput) kuvaInput.value = '';

        const previewLohko = document.getElementById('kopioitu-kuva-preview-lohko');
        if (previewLohko) previewLohko.style.display = 'none';
        kopioituKuvaUrl = null;

        const muistiinpanoInput = document.getElementById('uusi-projekti-muistiinpano');
        if (muistiinpanoInput) muistiinpanoInput.value = '';
        const linkkiInput = document.getElementById('uusi-projekti-linkki');
        if (linkkiInput) linkkiInput.value = '';
        const uusiNimiInput = document.getElementById('uusi-projekti-nimi-syotto');
        if (uusiNimiInput) uusiNimiInput.value = '';
        kasitteleProjektiValinta('SolOne');

        const tallennusTyyppiValitsin = document.getElementById('uusi-tallennus-tyyppi');
        if (tallennusTyyppiValitsin) tallennusTyyppiValitsin.value = 'some';
        vaihdaTallennusTyyppi('some');

        const email = localStorage.getItem('user_email');
        const adminLohko = document.getElementById('admin-tallennustyyppi-lohko');
        if (adminLohko) {
            const onAdmin = !jaettu && (email === 'pasi@solone.fi');
            adminLohko.style.display = onAdmin ? 'block' : 'none';
            if (onAdmin) {
                lataaProjektienNimetValikkoon();
            }
        }

        if(soloneOnDemoAiKiintio())await lataaKayttajanSometilit();
        if (jaettu && soloneJaetunLuonnoksenKonteksti()?.asiakas_id !== jaettu.asiakas_id) return false;

        const lohko = document.getElementById('uusi-sometili-valinta-lohko');
        const select = document.getElementById('uusi-sometili-valinta');
        const aktiivinenKieli = localStorage.getItem('solone_kieli') || 'fi';
        const sanasto = tekstit[aktiivinenKieli];

        if (lohko && select) {
            if(!soloneOnDemoAiKiintio())select.replaceChildren();
            if (kayttajanSometilit && kayttajanSometilit.length > 0) {
                lohko.style.display = 'block';
                select.innerHTML = '';
                kayttajanSometilit.forEach(function(t) {
                    if (jaettu) {
                        if (!Object.keys(soloneJaetutKanavat).some(k => soloneJaetunLuonnoksenKanavaSallittu(jaettu,t.id,k))) return;
                        const option = document.createElement('option');
                        option.value = t.id; option.textContent = soloneDemoNimiTai(t, t.sivun_nimi || 'Oma sivu');
                        select.appendChild(option);
                        return;
                    }
                    if(!soloneOnDemoAiKiintio() && !['FB','IG','LI','WEB'].some(k=>soloneLiveKanavaSallittu(t.id,k)))return;
                    const option=document.createElement('option');option.value=t.id||'';option.textContent=soloneNaytettavaSometiliNimi(t)+(t.ensisijainen?sanasto.defaultOption:'');option.selected=Boolean(t.ensisijainen);select.append(option);
                });
            } else {
                lohko.style.display = 'none';
            }
        }

        if (!soloneOnDemoAiKiintio() && !jaettu && select) {
            // P2.6.8b: prefer the owner's primary eligible account regardless of quota.
            // A full quota locks creation for that account, never switches the destination.
            const primary = kayttajanSometilit.find(t => t.ensisijainen &&
                t.asiakastunnus === nykyinenAsiakastunnus &&
                Array.from(select.options).some(o => o.value === String(t.id)));
            if (primary) select.value = String(primary.id);
            const kanava=document.getElementById('uusi-kanava');
            const options=Array.from(kanava.options).map(o=>[o,o.disabled,o.hidden]);
            const update=()=>{soloneWebAppendOptions(kanava,select.value);soloneSuodataKanavat(kanava,k=>soloneLiveLuontikanavaSallittu(select.value,k));};
            soloneJaetunLuonnoksenValikot={tili:select,kanava,options,update,value:kanava.value};
            select.addEventListener('change',update);update();
        }
        if (jaettu) {
            const kanava = document.getElementById('uusi-kanava');
            if (!select?.value || !kanava) return false;
            soloneRajaaLuonnoksenKanavat(jaettu, select, kanava);
        }
        paivitaLuoNapinTeksti();
        const quotaSelect=document.getElementById('uusi-sometili-valinta');
        if(quotaSelect&&!quotaSelect.dataset.liveQuotaBound){
            quotaSelect.addEventListener('change',()=>soloneNaytaLiveKiintio(quotaSelect.value));
            quotaSelect.dataset.liveQuotaBound='true';
        }
        void soloneNaytaLiveKiintio(quotaSelect?.value);
        document.getElementById('uusi-postaus-modaali').style.display = 'flex';
        paivitaKielet(aktiivinenKieli);
        return true;
    }

    function suljeUusiPostausModaali() {
        soloneUiDraftAi(false);
        ++soloneLiveQuotaUiNonce;
        const button=document.getElementById('btn-luo-luonnos');if(button?.dataset.liveQuotaBlocked){delete button.dataset.liveQuotaBlocked;button.disabled=false;}
        solonePalautaLuonnoksenKanavat();
        soloneUudenLuonnoksenJaettuId = null;
        document.getElementById('uusi-postaus-modaali').style.display = 'none';
        kopioituKuvaUrl = null;
        const previewLohko = document.getElementById('kopioitu-kuva-preview-lohko');
        if (previewLohko) previewLohko.style.display = 'none';
    }

    async function kloonaaVanhaJulkaisu(rawTeksti, profiili, kanava, kuvaUrl) {
        if (soloneOnDemoAiKiintio() && !tilaOnAktiivinen()) {
            alert(solonePostSanasto().subscriptionRequiredClone);
            return;
        }

        if (soloneOnDemoAiKiintio()) {
            if (!await avaaUusiPostausModaali()) return;
        } else {
            if(!await avaaUusiPostausModaali())return;
        }
        
        document.getElementById('uusi-raw-teksti').value = rawTeksti || '';
        
        const profiiliSelect = document.getElementById('uusi-profiili');
        if (profiiliSelect && profiili) profiiliSelect.value = profiili;
        
        const kanavaSelect = document.getElementById('uusi-kanava');
        if (kanavaSelect && kanava && (soloneOnDemoAiKiintio() || Array.from(kanavaSelect.options).some(o=>o.value===kanava&&!o.disabled))) kanavaSelect.value = kanava;
        
        kopioituKuvaUrl = kuvaUrl || null;
        
        const previewLohko = document.getElementById('kopioitu-kuva-preview-lohko');
        const previewImg = document.getElementById('kopioitu-kuva-img');
        
        if (kopioituKuvaUrl && previewLohko && previewImg) {
            let toimivaKuvaUrl = kopioituKuvaUrl;
            let kuvaId = '';
            if (toimivaKuvaUrl.includes('id=')) {
                kuvaId = toimivaKuvaUrl.split('id=')[1].split('&')[0];
            } else if (toimivaKuvaUrl.includes('/d/')) {
                kuvaId = toimivaKuvaUrl.split('/d/')[1].split('/')[0];
            }
            if (kuvaId) {
                toimivaKuvaUrl = 'https://lh3.googleusercontent.com/d/' + kuvaId;
            }
            previewImg.src = toimivaKuvaUrl;
            previewLohko.style.display = 'block';
            naytaIlmoitus(solonePostSanasto().cloneWithImage);
        } else {
            if (previewLohko) previewLohko.style.display = 'none';
            naytaIlmoitus(solonePostSanasto().cloneWithoutImage);
        }
    }

    function poistaKopioituKuva() {
        kopioituKuvaUrl = null;
        const previewLohko = document.getElementById('kopioitu-kuva-preview-lohko');
        if (previewLohko) previewLohko.style.display = 'none';
        naytaIlmoitus(solonePostSanasto().clonedImageRemoved);
    }

    async function luoUusiPostausKantaan() {
        const selectedId=document.getElementById('uusi-sometili-valinta')?.value;
        const jaettu=soloneOnDemoAiKiintio()?soloneJaetunLuonnoksenKonteksti():soloneJaettuKohde(selectedId);
        if(soloneOnDemoAiKiintio()&&!tilaOnAktiivinen())return;
        if(!soloneOnDemoAiKiintio()&&!jaettu&&!tilaOnAktiivinen())return;

        const rawTeksti = document.getElementById('uusi-raw-teksti').value.trim();
        const kuvaInput = document.getElementById('uusi-kuva-tiedosto');
        const valittuTiedosto = kuvaInput && kuvaInput.files ? kuvaInput.files[0] : null;
        const profiili = document.getElementById('uusi-profiili').value;
        const kanava = document.getElementById('uusi-kanava').value;
        const kohdekieli = document.getElementById('uusi-kohdekieli').value;
        const nappi = document.getElementById('btn-luo-luonnos');
        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');

        const tallennusTyyppiElem = document.getElementById('uusi-tallennus-tyyppi');
        const onProjekti = tallennusTyyppiElem && tallennusTyyppiElem.value === 'projekti';

        if (!rawTeksti) {
            alert(onProjekti ? solonePostSanasto().alertTyövaiheNimi : solonePostSanasto().alertJulkaisuAihe);
            return;
        }

        if(nappi.disabled)return;
        // Projektin liitetiedosto säilyy vapaaehtoisena. Sama kuvatarkistus kaikille somekanaville.
        if (!onProjekti && !valittuTiedosto && !(typeof kopioituKuvaUrl === 'string' && kopioituKuvaUrl.trim())) {
            soloneLuonnoksenKuvavirhe(true);
            return;
        }
        soloneLuonnoksenKuvavirhe(false);
        const liveTiliId=document.getElementById('uusi-sometili-valinta')?.value;
        const liveContextVersion=soloneTyokontekstiVersio;
        nappi.disabled = true;
        if(!soloneOnDemoAiKiintio())nappi.dataset.liveSaving='true';
        if(!soloneOnDemoAiKiintio()&&!onProjekti){
            const id=liveTiliId;
            if(!soloneLiveLuontikanavaSallittu(id,kanava)||!await soloneTarkistaLiveAi(id)||document.getElementById('uusi-sometili-valinta')?.value!==id||document.getElementById('uusi-kanava')?.value!==kanava||liveContextVersion!==soloneTyokontekstiVersio||token!==localStorage.getItem('supabase_token')){
                if(!soloneLiveLuontikanavaSallittu(id,kanava))alert(solonePostSanasto().liveChannelUnavailable);
                delete nappi.dataset.liveSaving;nappi.disabled=false;paivitaLuoNapinTeksti();void soloneNaytaLiveKiintio(document.getElementById('uusi-sometili-valinta')?.value);return;
            }
        }
        nappi.textContent = '⏳ Tallennetaan...';

        if (soloneOnDemoAiKiintio() && !onProjekti && !document.getElementById('uusi-ohita-ai')?.checked) {
            if (!await soloneTarkistaDemoAiKiintio()) {
                delete nappi.dataset.liveSaving; nappi.disabled = false;
                paivitaLuoNapinTeksti();
                return;
            }
        }

        if(!onProjekti&&!document.getElementById('uusi-ohita-ai')?.checked)soloneUiDraftAi(true,'k14UiAiPrepare');
        if (!onProjekti&&soloneWebLive()&&soloneWebCodes[kanava]) {
            let created=null;
            const webControls=[...document.getElementById('uusi-postaus-modaali').querySelectorAll('input,textarea,select,button')].map(e=>[e,e.disabled]);for(const [e] of webControls)e.disabled=true;
            try {
                await soloneWebNewDraft({account:liveTiliId,channel:kanava,raw:rawTeksti,profile:profiili,language:kohdekieli,file:valittuTiedosto,clone:kopioituKuvaUrl,ai:!document.getElementById('uusi-ohita-ai')?.checked,
                    onCreated:id=>{created=id;},progress:key=>{nappi.textContent=soloneWebT(key);if(liveContextVersion===soloneTyokontekstiVersio&&token===localStorage.getItem('supabase_token')&&document.getElementById('uusi-postaus-modaali')?.style.display==='flex')soloneUiDraftAi(true,key);}});
                if(liveContextVersion===soloneTyokontekstiVersio&&token===localStorage.getItem('supabase_token')){suljeUusiPostausModaali();vaihdaValvomoNakyma('tyopoyta');naytaIlmoitus(soloneWebT('webSaved'));}
            }catch(e){if(liveContextVersion===soloneTyokontekstiVersio&&token===localStorage.getItem('supabase_token')){if(created||e.id){suljeUusiPostausModaali();vaihdaValvomoNakyma('tyopoyta');}naytaIlmoitus(soloneWebError(e)+(created?' · '+soloneWebT('webSaved'):''),'error');}}
            finally{soloneUiDraftAi(false);for(const [e,disabled] of webControls)e.disabled=disabled;delete nappi.dataset.liveSaving;nappi.disabled=false;paivitaLuoNapinTeksti();if(liveContextVersion===soloneTyokontekstiVersio&&token===localStorage.getItem('supabase_token')){await haeValvomonTiedot(true);void soloneNaytaLiveKiintio(liveTiliId);}}
            return;
        }
        if (jaettu) {
            try {
                if (onProjekti || kopioituKuvaUrl) throw new Error(solonePostSanasto().subscriptionRequiredCreate);
                const sometili_id = document.getElementById('uusi-sometili-valinta')?.value;
                const ai = !document.getElementById('uusi-ohita-ai')?.checked;
                const result = await soloneLuoJaettuLuonnos(jaettu, {sometili_id, kanava, raw_text:rawTeksti, profiili, kohdekieli, ai}, valittuTiedosto);
                // Älä sulje toisen asiakkuuden lomaketta, jos konteksti vaihtui pyynnön aikana.
                if (liveContextVersion===soloneTyokontekstiVersio && document.getElementById('uusi-sometili-valinta')?.value===sometili_id) suljeUusiPostausModaali();
                if (liveContextVersion===soloneTyokontekstiVersio && token===localStorage.getItem('supabase_token')) {
                    if (ai && result.ai_started === true) {
                        soloneSeurattavaLuonnosId = String(result.id);
                        soloneKasittelyilmoitusTeksti = solonePostSanasto().notifAiProcessing;
                        naytaIlmoitus(soloneKasittelyilmoitusTeksti, 'success', true);
                    } else if (result.warning) naytaIlmoitus(soloneLiveAiViesti(result.warning_code, result.draft_recovered) || result.warning, 'error');
                    else naytaIlmoitus(solonePostSanasto().notifDraftCreated);
                    vaihdaValvomoNakyma('tyopoyta');
                    haeValvomonTiedot(true);
                }
            } catch (err) {
                alert(solonePostSanasto().draftCreateErrorPrefix + err.message);
            } finally {
                soloneUiDraftAi(false);
                delete nappi.dataset.liveSaving; nappi.disabled = false;
                paivitaLuoNapinTeksti();
            }
            return; // Ei koskaan vanhalle REST- tai make-proxy-polulle.
        }

        if (onProjekti) {
            try {
                let tiedostoPath = null;

                if (valittuTiedosto) {
                    const paate = valittuTiedosto.name.includes('.') ? '.' + valittuTiedosto.name.split('.').pop().toLowerCase() : '';
                    const tiedostoNimi = 'doc_' + Date.now() + paate;
                    
                    const uploadRes = await fetch(db.url + '/storage/v1/object/projekti-dokumentit/' + tiedostoNimi, {
                        method: 'POST',
                        headers: {
                            'apikey': db.key,
                            'Authorization': 'Bearer ' + token,
                            'x-upsert': 'true'
                        },
                        body: valittuTiedosto
                    });

                    if (!uploadRes.ok) {
                        const errJson = await uploadRes.json().catch(function() { return {}; });
                        throw new Error(errJson.message || ("Tiedoston lataus suojattuun kansioon epäonnistui: status " + uploadRes.status));
                    }

                    tiedostoPath = 'private:' + tiedostoNimi;
                }

                const valittuProjektiArvo = document.getElementById('uusi-projekti-valinta').value;
                let projektiNimi = valittuProjektiArvo;
                if (valittuProjektiArvo === '_UUSI_') {
                    projektiNimi = document.getElementById('uusi-projekti-nimi-syotto').value.trim() || 'SolOne';
                }

                const kategoria = document.getElementById('uusi-projekti-kategoria').value;
                const prio = document.getElementById('uusi-projekti-prio').value;
                const tila = document.getElementById('uusi-projekti-tila').value;
                const muistiinpano = document.getElementById('uusi-projekti-muistiinpano').value.trim();
                const ulkoinenLinkki = document.getElementById('uusi-projekti-linkki').value.trim();

                const lopullinenDokumenttiUrl = tiedostoPath || ulkoinenLinkki || null;

                const res = await fetch(db.url + '/rest/v1/solone_projektit', {
                    method: 'POST',
                    headers: {
                        'apikey': db.key,
                        'Authorization': 'Bearer ' + token,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        projekti: projektiNimi,
                        vaihe_nimi: rawTeksti,
                        kategoria: kategoria,
                        prioriteetti: prio,
                        tila: tila,
                        muistiinpanot: muistiinpano || null,
                        dokumentti_url: lopullinenDokumenttiUrl
                    })
                });

                if (!res.ok) throw new Error("Projektin tallennus kantaan epäonnistui.");

                suljeUusiPostausModaali();
                naytaIlmoitus(solonePostSanasto().projectSaved);
            } catch (err) {
                alert(solonePostSanasto().saveErrorPrefix + err.message);
            } finally {
                delete nappi.dataset.liveSaving; nappi.disabled = false;
                nappi.textContent = '📁 Tallenna projektilistaan';
            }
            return;
        }

        try {
            let lopullinenKuvaUrl = null;

            if (valittuTiedosto) {
                const kasiteltyTiedosto = await optimoiKuva(valittuTiedosto);
                const tiedostoNimi = 'live_' + Date.now() + '.jpg';

                const uploadRes = await fetch(db.url + '/storage/v1/object/somekuvat/' + tiedostoNimi, {
                    method: 'POST',
                    headers: {
                        'apikey': db.key,
                        'Authorization': 'Bearer ' + token,
                        'Content-Type': 'image/jpeg',
                        'x-upsert': 'true'
                    },
                    body: kasiteltyTiedosto
                });

                if (!uploadRes.ok) {
                    const errJson = await uploadRes.json().catch(function() { return {}; });
                    throw new Error("Kuvan lataus epäonnistui: " + (errJson.message || uploadRes.statusText));
                }

                lopullinenKuvaUrl = db.url + '/storage/v1/object/public/somekuvat/' + tiedostoNimi;
            } else if (kopioituKuvaUrl) {
                lopullinenKuvaUrl = kopioituKuvaUrl;
            }

            const valintaElem = document.getElementById('uusi-sometili-valinta');
            if(!soloneOnDemoAiKiintio()&&(liveContextVersion!==soloneTyokontekstiVersio||token!==localStorage.getItem('supabase_token')||valintaElem?.value!==liveTiliId||!soloneLiveKanavaSallittu(liveTiliId,kanava)))throw new Error(solonePostSanasto().liveChannelUnavailable);
            const valittuSometiliId = (valintaElem && valintaElem.value) 
                ? valintaElem.value 
                : (kayttajanSometilit && kayttajanSometilit[0] ? kayttajanSometilit[0].id : null);

            const valittuTiliOlio = kayttajanSometilit.find(function(t) { return t.id === valittuSometiliId; });
            const sivunNimiArvo = valittuTiliOlio ? valittuTiliOlio.sivun_nimi : null;

            const ohitaAiValittu = document.getElementById('uusi-ohita-ai') ? document.getElementById('uusi-ohita-ai').checked : false;

            const postRes = await fetch(db.url + '/rest/v1/somepostaukset', {
                method: 'POST',
                headers: {
                    'apikey': db.key,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify([{
                    raw_text: rawTeksti,
                    julkaisuteksti: ohitaAiValittu ? rawTeksti : null,
                    kuva_url: lopullinenKuvaUrl,
                    julkaisuprofiili: profiili,
                    profile_id: profiili,
                    target_channel: kanava,
                    alusta: kanava,
                    kohdekieli: kohdekieli,
                    asiakastunnus: nykyinenAsiakastunnus,
                    sometili_id: valittuSometiliId,
                    sivun_nimi: sivunNimiArvo,
                    status: ohitaAiValittu ? 'odotetaan' : 'kasittelyssa',
                    luotu_aika: new Date().toISOString()
                }])
            });

            if (!postRes.ok) throw new Error("Tietokantaan tallennus epäonnistui.");
            const luodutRivit = await postRes.json();
            const uusiRivi = luodutRivit[0];

            suljeUusiPostausModaali();

            // Näytä juuri luotu luonnos Työpöydällä myös historiasta tai ajastetuista tultaessa.
            if (liveContextVersion === soloneTyokontekstiVersio && token === localStorage.getItem('supabase_token')) {
                const tyopoytaSuodatin = document.getElementById('tyopoyta-suodatin-tili');
                if (tyopoytaSuodatin && tyopoytaSuodatin.value !== 'KAIKKI' && tyopoytaSuodatin.value !== String(valittuSometiliId)) {
                    tyopoytaSuodatin.value = 'KAIKKI';
                }
                vaihdaValvomoNakyma('tyopoyta');
            }

            if (ohitaAiValittu) {
                naytaIlmoitus(solonePostSanasto().notifDraftCreated);
                haeValvomonTiedot(true);
            } else {
                soloneSeurattavaLuonnosId = String(uusiRivi.id);
                soloneKasittelyilmoitusTeksti = solonePostSanasto().notifAiProcessing;
                naytaIlmoitus(soloneKasittelyilmoitusTeksti, 'success', true);
                haeValvomonTiedot(true);

                fetch(db.url + solonePostProxyPath(), {
                    method: 'POST',
                    headers: { 
                        'apikey': db.key,
                        'Authorization': 'Bearer ' + token,
                        'Content-Type': 'application/json' 
                    },
                    body: JSON.stringify({
                        action: 'new-draft',
                        id: uusiRivi.id,
                        tyyli: profiili,
                        rawTeksti: rawTeksti,
                        kuvaUrl: lopullinenKuvaUrl,
                        kohdekieli: kohdekieli
                    })
                }).then(async response => {
                    if (response.ok) return;
                    const data = await response.json().catch(() => null);
                    const liveViesti = !soloneOnDemoAiKiintio() && soloneLiveAiViesti(data?.code, data?.draft_recovered);
                    if (soloneSeurattavaLuonnosId === String(uusiRivi.id)) {
                        const viesti = soloneKasittelyilmoitusTeksti;
                        soloneSeurattavaLuonnosId = null;
                        soloneKasittelyilmoitusTeksti = null;
                        if (typeof suljeKasittelyilmoitus === 'function') suljeKasittelyilmoitus(viesti);
                    }
                    const sanasto = solonePostSanasto();
                    const quota = response.status === 429 && data?.code === 'DEMO_AI_QUOTA_EXHAUSTED';
                    const viesti = liveViesti || (quota
                        ? (data.draft_recovered === true ? sanasto.demoAiQuotaDraftRecovered : sanasto.demoAiQuotaDraftUnconfirmed)
                        : sanasto.demoAiDraftUnconfirmed);
                    naytaIlmoitus(viesti, 'error');
                    naytaJulkaisunIlmoitus(uusiRivi.id, viesti, 'error');
                    haeValvomonTiedot();
                }).catch(err => console.error("Virhe reitittimen kutsussa:", err));
            }

        } catch (err) {
            alert(solonePostSanasto().draftCreateErrorPrefix + err.message);
        } finally {
            soloneUiDraftAi(false);
            delete nappi.dataset.liveSaving; nappi.disabled = false;
            paivitaLuoNapinTeksti();
        }
    }

    async function paivitaTarkastuksenPohjalta(id, nappiElem) {
        const tarkastusKentta = document.getElementById('tarkastus-' + id);
        const muokattuTarkastus = tarkastusKentta ? tarkastusKentta.value.trim() : '';
        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');

        const aktiivinenKieli = localStorage.getItem('solone_kieli') || 'fi';
        const sanasto = tekstit[aktiivinenKieli] || tekstit.fi;

        if (!muokattuTarkastus) {
            naytaJulkaisunIlmoitus(id, solonePostSanasto().verificationEmpty, 'error');
            return;
        }

        if(!soloneOnDemoAiKiintio()){
            if(nappiElem?.disabled)return;
            if(nappiElem)nappiElem.disabled=true;
            const card=document.getElementById('card-'+id);
            if(!soloneLiveKanavaSallittu(card?.dataset.aiSometili,card?.dataset.aiKanava)){naytaJulkaisunIlmoitus(id,solonePostSanasto().liveChannelUnavailable,'error');if(nappiElem)nappiElem.disabled=false;return;}
            if(!await soloneTarkistaLiveAi(card?.dataset.aiSometili,id)||!card?.isConnected){if(nappiElem&&!nappiElem.dataset.liveQuotaBlocked)nappiElem.disabled=false;return;}
        }
        if (nappiElem) {
            nappiElem.disabled = true;
            nappiElem.textContent = sanasto.btnPäivitetään;
        }

        const reviewProgress={ctx:soloneJulkaisuKonteksti(),text:document.getElementById('card-'+id)?.dataset.aiLahtoteksti||'',ack:false};
        soloneUiStopReview(id);soloneUiReview.set(String(id),reviewProgress);soloneUiCardAi(document.getElementById('card-'+id),'review',true);
        try {
            const saved=soloneJaettuKohde(document.getElementById('card-'+id)?.dataset.aiSometili)?await soloneJaetunKortinPyynto(id,'update',{tarkastusteksti:muokattuTarkastus}):await fetch(db.url + '/rest/v1/somepostaukset?id=eq.' + id, {
                method: 'PATCH', headers: {'apikey':db.key,'Authorization':'Bearer '+token,'Content-Type':'application/json','Prefer':'return=minimal'},
                body:JSON.stringify({tarkastusteksti:muokattuTarkastus})
            });
            if(!soloneOnDemoAiKiintio()&&!saved.ok)throw new Error('HTTP '+saved.status);

            const response = await fetch(db.url + solonePostProxyPath(), {
                method: 'POST',
                headers: { 
                    'apikey': db.key,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json' 
                },
                body: JSON.stringify({
                    action: 'ai-update',
                    id: id,
                    tarkastusteksti: muokattuTarkastus
                })     
            });

            if (response.ok) {
                soloneUiReviewWait(id,reviewProgress);
                naytaJulkaisunIlmoitus(id, solonePostSanasto().notifVerificationSent, 'success');
                setTimeout(function() { haeValvomonTiedot(); }, 4000);
            } else if (soloneOnDemoAiKiintio() && response.status === 429) {
                naytaJulkaisunIlmoitus(id, solonePostSanasto().demoAiQuotaReached, 'error');
                if (nappiElem) {
                    nappiElem.disabled = false;
                    nappiElem.textContent = sanasto.btnPaivitaTarkastus;
                }
            } else {
                const data = await response.json().catch(() => null);
                const liveViesti = !soloneOnDemoAiKiintio() && soloneLiveAiViesti(data?.code);
                if (!liveViesti) throw new Error("Virhe Make-kutsussa");
                naytaJulkaisunIlmoitus(id, liveViesti, 'error');
                if (nappiElem) {
                    nappiElem.disabled = false;
                    nappiElem.textContent = sanasto.btnPaivitaTarkastus;
                }
            }
        } catch (err) {
            console.error('Virhe:', err);
            naytaJulkaisunIlmoitus(id, sanasto.virhePäivitys, 'error');
            if (nappiElem) {
                nappiElem.disabled = false;
                nappiElem.textContent = sanasto.btnPaivitaTarkastus;
            }
        } finally {if(!reviewProgress.ack&&soloneUiReview.get(String(id))===reviewProgress)soloneUiStopReview(id);}
    }

    async function poistaJulkaisuKannasta(id) {
        if (!confirm(solonePostSanasto().confirmPoistaJulkaisu)) return;
        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');

        try {
            const res = await fetch(db.url + '/rest/v1/somepostaukset?id=eq.' + id, {
    method: 'DELETE',
    headers: {
        'apikey': db.key,
        'Authorization': 'Bearer ' + token,
        'Prefer': 'return=representation'
    }
});

if (!res.ok) {
    throw new Error("Poisto epäonnistui (HTTP " + res.status + ")");
}

const poistetutRivit = await res.json();

if (!Array.isArray(poistetutRivit) ||
    poistetutRivit.length !== 1 ||
    String(poistetutRivit[0].id) !== String(id)) {
    throw new Error("Julkaisua ei poistettu. Tarkista käyttöoikeudet.");
}

            naytaIlmoitus(solonePostSanasto().archiveDeleted);
            viimeisinHistoriaData = viimeisinHistoriaData.filter(function(j) { return j.id !== id; });
            suodataHistoria();
        } catch (e) {
            naytaIlmoitus(solonePostSanasto().archiveDeleteErrorPrefix + e.message, 'error');
        }
    }

    async function kaytaOmaaTekstia(id) {
        if(!soloneOnDemoAiKiintio()&&!await soloneTarkistaLiveAi(document.getElementById('card-'+id)?.dataset.aiSometili,id))return;
        const rawKentta = document.getElementById('raw-teksti-' + id);
        const julkaisuKentta = document.getElementById('teksti-' + id);
        const omaTeksti = rawKentta ? rawKentta.value : '';

        if (!omaTeksti) {
            naytaJulkaisunIlmoitus(id, solonePostSanasto().rawEmpty, 'error');
            return;
        }

        if (julkaisuKentta) {
            julkaisuKentta.value = omaTeksti;
        }

        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');

        try {
            const updateRes = soloneJaettuKohde(document.getElementById('card-'+id)?.dataset.aiSometili)?await soloneJaetunKortinPyynto(id,'update',{julkaisuteksti:omaTeksti}):await fetch(db.url + '/rest/v1/somepostaukset?id=eq.' + id, {method:'PATCH',headers:{'apikey':db.key,'Authorization':'Bearer '+token,'Content-Type':'application/json','Prefer':'return=minimal'},body:JSON.stringify({julkaisuteksti:omaTeksti})});

            if (!updateRes.ok) throw new Error("Tallennus epäonnistui");
            naytaJulkaisunIlmoitus(id, solonePostSanasto().notifTextCopied);
        } catch (e) {
            naytaJulkaisunIlmoitus(id, solonePostSanasto().saveErrorPrefix + e.message, 'error');
        }
    }


    // Korttikohtaiset ilmoitukset säilyvät automaattisen DOM-uudelleenpiirron yli.
    const soloneJulkaisunIlmoitukset = new Map();
    const soloneAiMuotoiluOdottaa = new Map();

    // Näytä muokkauspalautteet kyseisen julkaisun yhteydessä, älä sivun yläosassa.
    function naytaJulkaisunIlmoitus(id, viesti, tyyppi) {
        soloneJulkaisunIlmoitukset.set(String(id), { viesti: viesti, tyyppi: tyyppi || 'success' });
        const alue = document.getElementById('julkaisu-ilmoitus-' + id);
        if (!alue) {
            // Julkaisukortti saattaa poistua automaattisen tietopäivityksen aikana.
            // Älä silloin vieritä sivua yläosan yleisilmoitukseen.
            console.warn('Julkaisukohtainen ilmoitusalue ei ole enää näkyvissä:', id);
            return;
        }
        alue.textContent = viesti;
        alue.className = 'ilmoitus ' + (tyyppi || 'success');
        alue.style.display = 'block';
    }

    // Julkaisutoiminnon palaute on eri asia kuin AI-muotoilun ilmoitus.
    const soloneJulkaisuKaynnissa = new Set();
    let soloneJulkaisuMuutosVersio = 0;
    let soloneJulkaisuPalaute = null;
    function soloneJulkaisuKonteksti() {
        return {versio:soloneTyokontekstiVersio, email:localStorage.getItem('user_email')};
    }
    function soloneJulkaisuKontekstiSama(k) {
        return Boolean(k && localStorage.getItem('supabase_token') &&
            k.versio===soloneTyokontekstiVersio && k.email===localStorage.getItem('user_email'));
    }
    // K14 v1.3: UI-only progress; no new API calls, locks or publication states.
    const soloneUiPublishing=new Map(), soloneUiReview=new Map();
    function soloneUiProgress(kind,detailKey,active=true){
        const sanasto=solonePostSanasto(), node=document.createElement('div');
        node.className='k14-progress';node.dataset.kind=kind;node.setAttribute('role','status');node.setAttribute('aria-live','polite');
        const title=document.createElement('div');title.className='k14-progress-title';
        const spinner=document.createElement('span');spinner.className='k14-progress-spinner';spinner.setAttribute('aria-hidden','true');
        if(active)title.append(spinner);title.append(document.createTextNode(sanasto[!active?'k14UiUnconfirmedTitle':kind==='publish'?'k14UiPublishing':'k14UiAi']));
        const detail=document.createElement('div');detail.className='k14-progress-detail';detail.textContent=sanasto[detailKey||(kind==='publish'?'k14UiPublishingDetail':'k14UiAiDetail')];
        const track=document.createElement('div');track.className='k14-progress-track';track.setAttribute('aria-hidden','true');node.append(title,detail);if(active)node.append(track);return node;
    }
    function soloneUiPiirraJulkaisu(){
        const host=document.getElementById('k14-publish-progress');if(!host)return;
        for(const [id,p] of soloneUiPublishing)if(!soloneJulkaisuKontekstiSama(p.ctx)){clearTimeout(p.timer);soloneUiPublishing.delete(id);}
        const visible=soloneValittuNakyma==='tyopoyta'&&soloneUiPublishing.size>0;
        host.hidden=!visible;
        if(!visible){host.replaceChildren();return;}
        const lang=localStorage.getItem('solone_kieli')||'fi';
        // Avoid repeated announcements and restarting animation on every polling cycle.
        const signature=JSON.stringify([lang,...Array.from(soloneUiPublishing,([id,p])=>[id,Boolean(p.timedOut)])]);
        if(host.dataset.signature!==signature||!host.firstChild){host.replaceChildren(...Array.from(soloneUiPublishing,([id,p])=>soloneUiProgress('publish',p.timedOut?'publishUnconfirmed':undefined,!p.timedOut)));host.dataset.signature=signature;}
    }
    function soloneUiStartPublish(id,ctx){
        if(!soloneJulkaisuKontekstiSama(ctx))return;
        id=String(id);soloneUiPublishing.set(id,{ctx});vaihdaValvomoNakyma('tyopoyta');soloneUiPiirraJulkaisu();
        document.getElementById('k14-publish-progress')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    }
    function soloneUiStopPublish(id){const p=soloneUiPublishing.get(String(id));if(p)clearTimeout(p.timer);soloneUiPublishing.delete(String(id));soloneUiPiirraJulkaisu();}
    function soloneUiWaitPublish(id){
        const p=soloneUiPublishing.get(String(id));if(!p)return;
        // An acknowledgement is not proof of publication. Bound the visual wait only.
        p.timer=setTimeout(()=>{if(soloneUiPublishing.get(String(id))!==p)return;p.timedOut=true;soloneUiPiirraJulkaisu();},180000);
    }
    function soloneUiCardAi(card,kind,show,key,active=true){
        if(!card)return;
        const old=card.querySelector('[data-k14-ai-progress="'+kind+'"]');
        if(!show){old?.remove();return;}
        if(old&&active===Boolean(old.querySelector('.k14-progress-spinner'))){if(key)old.querySelector('.k14-progress-detail').textContent=solonePostSanasto()[key];return;}old?.remove();
        const anchor=kind==='web'?card.querySelector('button[data-i18n="webAiFormat"]'):kind==='review'?card.querySelector('#tarkastus-'+card.id.slice(5)):card.querySelector('#btn-reformat-'+card.id.slice(5));
        if(!anchor)return;
        const node=soloneUiProgress('ai',key,active);node.dataset.k14AiProgress=kind;
        // Below the action group, not inside the profile/button grid.
        const group=kind==='format'?anchor.parentElement.parentElement:anchor.parentElement;group.insertAdjacentElement('afterend',node);
    }
    function soloneUiDraftAi(show,key){
        const host=document.getElementById('k14-draft-progress');if(!host)return;
        host.hidden=!show;host.replaceChildren();if(show)host.append(soloneUiProgress('ai',key));
    }
    function soloneUiStopReview(id){const key=String(id),p=soloneUiReview.get(key);if(p)clearTimeout(p.timer);soloneUiReview.delete(key);soloneUiCardAi(document.getElementById('card-'+id),'review',false);}
    function soloneUiReviewWait(id,p){
        if(soloneUiReview.get(String(id))!==p)return;p.ack=true;
        soloneUiCardAi(document.getElementById('card-'+id),'review',true,'k14UiAiWait');
        p.timer=setTimeout(()=>{if(soloneUiReview.get(String(id))!==p)return;p.timedOut=true;if(soloneJulkaisuKontekstiSama(p.ctx))soloneUiCardAi(document.getElementById('card-'+id),'review',true,'k14UiAiUnconfirmed',false);},180000);
    }
    function soloneUiObserve(data){
        for(const [id,p] of soloneUiPublishing){const j=data.find(r=>String(r.id)===id);if(!soloneJulkaisuKontekstiSama(p.ctx)||j&&['julkaistu','virhe','hylatty'].includes(j.status))soloneUiStopPublish(id);}
        for(const [id,p] of soloneUiReview){const j=data.find(r=>String(r.id)===id);if(j?.status==='kasittelyssa')p.seenProcessing=true;if(!soloneJulkaisuKontekstiSama(p.ctx)||j&&p.ack&&j.status!=='kasittelyssa'&&(p.seenProcessing||String(j.julkaisuteksti||'')!==p.text||['virhe','hylatty','julkaistu'].includes(j.status)))soloneUiStopReview(id);}
    }

    function solonePiirraJulkaisuPalaute() {
        soloneUiPiirraJulkaisu();
        const floating=document.getElementById('solone-julkaisu-palaute');
        if (!floating) return;
        document.querySelectorAll('[data-julkaisu-palaute]').forEach(el=>{el.textContent='';el.style.display='none';});
        floating.hidden=true;
        const p=soloneJulkaisuPalaute;
        if (!p || !soloneJulkaisuKontekstiSama(p.konteksti)) {soloneJulkaisuPalaute=null;return;}
        const sanasto=solonePostSanasto();
        const viesti=sanasto[p.avain] || p.avain;
        const local=document.getElementById('julkaisu-toiminto-'+p.id);
        if (local && soloneValittuNakyma==='tyopoyta' && !p.uiImmediate) {
            local.textContent=viesti;
            local.className='ilmoitus '+p.tyyppi;
            local.style.display='block';
        } else {
            const msg=document.getElementById('solone-julkaisu-palaute-teksti');
            msg.textContent=viesti;
            floating.className='ilmoitus '+p.tyyppi;
            document.getElementById('solone-julkaisu-palaute-sulje').textContent=sanasto.btnClose;
            floating.hidden=false;
        }
    }
    function soloneSuljeJulkaisuPalaute() {soloneJulkaisuPalaute=null;solonePiirraJulkaisuPalaute();}
    function soloneNaytaJulkaisuPalaute(id,konteksti,avain,tyyppi='info',seuraa=false) {
        if(!soloneJulkaisuKontekstiSama(konteksti))return;
        const uiImmediate=soloneUiPublishing.has(String(id))||(avain!=='publishSaving'&&soloneJulkaisuPalaute?.id===String(id)&&soloneJulkaisuPalaute.uiImmediate===true&&soloneJulkaisuKontekstiSama(soloneJulkaisuPalaute.konteksti));
        if(tyyppi==='error'||tyyppi==='success'||avain==='notifRejected')soloneUiStopPublish(id);
        else if(avain==='publishRequested')soloneUiWaitPublish(id);
        soloneJulkaisuPalaute={id:String(id),konteksti,avain,tyyppi,seuraa,uiImmediate};
        solonePiirraJulkaisuPalaute();
        // K14 E1.0.1: only successful schedule actions expire. A newer
        // message must never be dismissed by an earlier action's timer.
        if(tyyppi==='success' && (avain==='scheduleCancelled'||avain==='scheduleChanged')) {
            const palaute=soloneJulkaisuPalaute;
            setTimeout(()=>{if(soloneJulkaisuPalaute===palaute)soloneSuljeJulkaisuPalaute();},6000);
        }
    }
    function soloneTarkistaJulkaisuPalaute(data) {
        const p=soloneJulkaisuPalaute;
        if(!p?.seuraa || !soloneJulkaisuKontekstiSama(p.konteksti))return;
        const j=data.find(r=>String(r.id)===p.id);
        if(j?.status==='julkaistu')soloneNaytaJulkaisuPalaute(p.id,p.konteksti,soloneOnDemoAiKiintio()?'publishDemoDone':'publishConfirmed','success');
        else if(j?.status==='virhe')soloneNaytaJulkaisuPalaute(p.id,p.konteksti,'publishUnconfirmed','error');
    }
    // Säilytä käsin muokattu julkaisuteksti, jos palvelimelta haettu lähtöteksti ei ole muuttunut.
    // Kun AI palauttaa uuden tuloksen tai oma teksti on tallennettu, käytetään uutta tietokantaversiota.
    function soloneSailytaJulkaisuteksti(vanha,uusi,id) {
        if(uusi.dataset.k14Version)return;
        const a=vanha?.querySelector('#teksti-'+id), b=uusi.querySelector('#teksti-'+id);
        if(a && b && !a.readOnly && !b.readOnly && a.defaultValue===b.defaultValue && a.value!==a.defaultValue) b.value=a.value;
    }

    // K14 E1: shared schedule controls, LIVE V2 only. The server decides whether
    // the scheduled row is still unclaimed and whether the actor may change it.
    function soloneScheduleError(e){
        const code=String(e?.message||'');
        return ['SCHEDULE_INVALID','SCHEDULE_FORBIDDEN','SCHEDULE_CONFLICT','SCHEDULE_UNCONFIRMED'].includes(code)?code:'SCHEDULE_UNCONFIRMED';
    }
    function soloneScheduleLocal(d){
        return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
    }
    async function soloneScheduleRequest(post,operation,at,token){
        const db=haeSupabaseAsiakas();
        const payload={action:'schedule-'+operation,id:post.id,sometili_id:post.sometili_id,expected_channel:post.target_channel,expected_route:post.alusta||post.target_channel,expected_at:post.ajastettu_aika};
        if(post.website_content?.version)payload.version=post.website_content.version;
        if(operation==='reschedule')payload.scheduled_at=at;
        const res=await fetch(db.url+'/functions/v1/make-proxy-v2',{method:'POST',headers:{apikey:db.key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload)});
        const result=await res.json().catch(()=>null);
        if(!res.ok)throw Error(result?.error||'SCHEDULE_UNCONFIRMED');
        if(result?.id!==post.id||(operation==='cancel'?(result.status!=='odotetaan'||result.scheduled_at!==null):(result.status!=='hyvaksytty'||Date.parse(result.scheduled_at)!==Date.parse(at))))throw Error('SCHEDULE_UNCONFIRMED');
        return result;
    }
    function soloneScheduleControls(post,submit){
        const root=soloneWebEl('div',null,{class:'nappi-ryhma',style:'flex-wrap:wrap;margin-top:12px;'});
        const at=soloneWebField(root,'webScheduleAt','input',{type:'datetime-local'});
        const previous=new Date(post.ajastettu_aika);
        if(Number.isFinite(previous.getTime()))at.value=soloneScheduleLocal(previous);
        let pending=false;
        const selected=()=>{const d=new Date(at.value);return at.value&&Number.isFinite(d.getTime())&&d.getTime()>Date.now()&&soloneScheduleLocal(d)===at.value?d:null;};
        const update=()=>{change.disabled=pending||!selected()||at.value===soloneScheduleLocal(previous);cancel.disabled=pending;at.disabled=pending;};
        const run=async(operation)=>{
            if(pending)return;
            const d=selected();if(operation==='reschedule'&&(!d||at.value===soloneScheduleLocal(previous)))return;
            if(!confirm(soloneWebT(operation==='cancel'?'scheduleCancelConfirm':'scheduleChangeConfirm')+(operation==='reschedule'?' '+d.toLocaleString(document.documentElement.lang||'fi'):'')))return;
            pending=true;update();try{await submit(operation,operation==='reschedule'?d.toISOString():null);}finally{pending=false;update();}
        };
        const change=soloneWebButton('scheduleChange',()=>void run('reschedule'),true),cancel=soloneWebButton('scheduleCancel',()=>void run('cancel'));
        for(const event of ['input','change'])at.addEventListener(event,e=>{e.stopPropagation();update();});
        root.append(change,cancel);update();return root;
    }
    async function soloneSocialManageSchedule(post,operation,at){
        const id=String(post.id),context=soloneJulkaisuKonteksti(),token=localStorage.getItem('supabase_token');
        if(document.documentElement.dataset.soloneEnv!=='live'||!soloneJulkaisuKontekstiSama(context)||soloneJulkaisuKaynnissa.has(id))return;
        soloneJulkaisuKaynnissa.add(id);++soloneJulkaisuMuutosVersio;
        try{
            await soloneScheduleRequest(post,operation,at,token);
            if(soloneJulkaisuKontekstiSama(context)&&token===localStorage.getItem('supabase_token')){
                soloneAjastusValinnat.delete(id);
                soloneNaytaJulkaisuPalaute(id,context,operation==='cancel'?'scheduleCancelled':'scheduleChanged','success');
                if(operation==='cancel')vaihdaValvomoNakyma('tyopoyta');
            }
        }catch(e){if(token===localStorage.getItem('supabase_token'))soloneNaytaJulkaisuPalaute(id,context,soloneScheduleError(e),'error');}
        finally{soloneJulkaisuKaynnissa.delete(id);++soloneJulkaisuMuutosVersio;if(soloneJulkaisuKontekstiSama(context)&&token===localStorage.getItem('supabase_token'))await haeValvomonTiedot(true);}
    }

    function luoKorttiHtml(julkaisu, onHistoria, webBase=false) {
        if(!webBase&&soloneWebLive()&&julkaisu.k14Web)return soloneWebCard(julkaisu);
        onHistoria = onHistoria || false;
        const aktiivinenKieli = localStorage.getItem('solone_kieli') || 'fi';
        const sanasto = tekstit[aktiivinenKieli];

        const pvm = julkaisu.luotu_aika ? new Date(julkaisu.luotu_aika).toLocaleString('fi-FI') : '-';
        const card = document.createElement('div');
        // Säilytä julkaisun oma kohdekieli myös profiilia vaihdettaessa.
        card.dataset.kohdekieli = julkaisu.kohdekieli || 'Suomi';
        card.dataset.aiSometili = String(julkaisu.sometili_id || '');
        card.dataset.aiKanava = String(julkaisu.target_channel || julkaisu.alusta || '');
        // Vertaa AI:n tulosta tietokannasta haettuun tekstiin, ei käyttäjän muokkaamaan kenttään.
        card.dataset.aiLahtoteksti = String(julkaisu.julkaisuteksti || '');
        card.dataset.aiLahtotarkastus = String(julkaisu.tarkastusteksti || '');
        
        if (julkaisu.status === 'kasittelyssa' || julkaisu.status === 'julkaistaan') {
            card.className = 'julkaisu-card kasittelyssa';
            card.id = 'card-' + julkaisu.id;
            let htmlK = '';
            htmlK += '<div class="tilamerkinta kasittelyssa-badge">' + (julkaisu.status === 'julkaistaan' ? ({fi:'Julkaistaan',en:'Publishing',sv:'Publicerar'})[aktiivinenKieli] : sanasto.postProcessing) + '</div>';
            const laatijaK = (webBase ? julkaisu.k14_laatija_sahkoposti : julkaisu.asiakastunnus) || sanasto.unknownAuthor;
            htmlK += '<div class="meta-info"><span><strong>' + sanasto.metaLuotu + '</strong> ' + pvm + '</span><span><strong>' + sanasto.metaLaatija + '</strong> ' + laatijaK + '</span>' + (webBase && julkaisu.asiakastunnus ? '<span><strong>' + sanasto.k14Customer + '</strong> ' + julkaisu.asiakastunnus + '</span>' : '') + '</div>';
            htmlK += '<label class="field-label">' + sanasto.lblRawTextCard + '</label>';
            htmlK += '<textarea class="teksti-alue" readonly>' + (julkaisu.raw_text || '') + '</textarea>';
            card.innerHTML = htmlK;
            card.querySelector('.tilamerkinta').insertAdjacentElement('afterend',soloneUiProgress(julkaisu.status==='julkaistaan'?'publish':'ai'));
            return card;
        }

        const onHylatty = julkaisu.status === 'hylatty';
        const onVirhe = julkaisu.status === 'virhe';
        // Hyväksytty ja ajastettu julkaisu odottaa varsinaista julkaisutulosta.
        const onAjastettu = julkaisu.status === 'hyvaksytty' && Boolean(julkaisu.ajastettu_aika);
        card.className = 'julkaisu-card' + (onHistoria ? ((onHylatty || onVirhe) ? ' hylatty-kortti' : (onAjastettu ? '' : ' historia')) : '');
        card.id = 'card-' + julkaisu.id;

        const nykyinenAlusta = (julkaisu.target_channel || julkaisu.alusta || 'FB_IG').trim();
        const nykyinenProfiili = (julkaisu.julkaisuprofiili || julkaisu.profile_id || 'Yleinen').trim();

        let htmlSisalto = '';

       if (onHistoria) {
            if (onVirhe) {
                htmlSisalto += '<div class="tilamerkinta hylatty-badge">' + sanasto.historiaVirhe + '</div>';
                if (julkaisu.virhe_viesti) {
                    htmlSisalto += '<div style="background: #ffeeec; color: #b91c1c; padding: 10px; border-radius: 6px; font-size: 0.85rem; margin-bottom: 12px; border: 1px solid #fecaca;"><strong>' + sanasto.historyErrorReason + '</strong> ' + julkaisu.virhe_viesti + '</div>';
                }
            } else if (onHylatty) {
                htmlSisalto += '<div class="tilamerkinta hylatty-badge">' + sanasto.historiaHylatty + '</div>';
            } else if (onAjastettu) {
                const ajastettuOtsikko = ({ fi: 'AJASTETTU', en: 'SCHEDULED', sv: 'SCHEMALAGD' })[aktiivinenKieli] || 'AJASTETTU';
                htmlSisalto += '<div class="tilamerkinta" style="background-color:#d97706">' + ajastettuOtsikko + '</div>';
            } else {
                htmlSisalto += '<div class="tilamerkinta">' + sanasto.historiaJulkaistu + '</div>';
            }
        }
        
        let kanavaTeksti = nykyinenAlusta;
        if(webBase&&soloneWebChannelKeys[nykyinenAlusta]) {
            kanavaTeksti=soloneWebT(soloneWebChannelKeys[nykyinenAlusta]);
        } else if (nykyinenAlusta === 'FB_IG_LI') {
            kanavaTeksti = sanasto.chanAllText;
        } else if (nykyinenAlusta === 'FB_IG' || nykyinenAlusta === 'Molemmat') {
            kanavaTeksti = sanasto.chanMetaText;
        } else if (nykyinenAlusta === 'LI') {
            kanavaTeksti = sanasto.chanLiText;
        } else if (nykyinenAlusta === 'FB' || nykyinenAlusta === 'Facebook') {
            kanavaTeksti = sanasto.chanFbText;
        } else if (nykyinenAlusta === 'IG' || nykyinenAlusta === 'Instagram') {
            kanavaTeksti = sanasto.chanIgText;
        }

        let aikaTeksti = '';
        if (onAjastettu) {
            aikaTeksti = '<span><strong>' + sanasto.metaAjastettu + '</strong> ' + new Date(julkaisu.ajastettu_aika).toLocaleString('fi-FI') + '</span>';
        } else if (julkaisu.julkaistu_aika && julkaisu.status === 'julkaistu') {
            aikaTeksti = '<span><strong>' + sanasto.metaJulkaistu + '</strong> ' + new Date(julkaisu.julkaistu_aika).toLocaleString('fi-FI') + '</span>';
        } else if (julkaisu.ajastettu_aika) {
            aikaTeksti = '<span><strong>' + sanasto.metaAjastettu + '</strong> ' + new Date(julkaisu.ajastettu_aika).toLocaleString('fi-FI') + '</span>';
        } else if (onHistoria) {
            aikaTeksti = '<span><strong>' + sanasto.metaJulkaistu + '</strong> ' + sanasto.metaVälitön + '</span>';
        }

        const valittuTiliOlio = kayttajanSometilit.find(function(t) { return t.id === julkaisu.sometili_id; });
        const alkuperainenSivunNimi = julkaisu.sivun_nimi || (valittuTiliOlio ? valittuTiliOlio.sivun_nimi : (kayttajanSometilit[0] ? kayttajanSometilit[0].sivun_nimi : sanasto.defaultPage));
        const sivunNimiTeksti = soloneDemoNimiTai({...valittuTiliOlio, sivun_nimi: alkuperainenSivunNimi}, alkuperainenSivunNimi);

        const laatijaTeksti = (webBase ? julkaisu.k14_laatija_sahkoposti : julkaisu.asiakastunnus) || sanasto.unknownAuthor;
        const julkaisijaTeksti = julkaisu.julkaissut_kayttaja || null;

        let tekijaKenttaHtml = '';
        if (!julkaisijaTeksti) {
            tekijaKenttaHtml = '<span><strong>' + sanasto.metaLaatija + '</strong> ' + laatijaTeksti + '</span>';
        } else if (julkaisijaTeksti === laatijaTeksti && !webBase) {
            tekijaKenttaHtml = '<span><strong>' + sanasto.metaLaatija + ' & ' + sanasto.metaJulkaisija.toLowerCase() + ':</strong> ' + laatijaTeksti + '</span>';
        } else {
            tekijaKenttaHtml = '<span><strong>' + sanasto.metaLaatija + '</strong> ' + laatijaTeksti + '</span><span><strong>' + sanasto.metaJulkaisija + '</strong> ' + julkaisijaTeksti + '</span>';
        }

        htmlSisalto += '<div class="meta-info">';
        htmlSisalto += '<span><strong>' + sanasto.metaLuotu + '</strong> ' + pvm + '</span>';
        htmlSisalto += tekijaKenttaHtml;
        if(webBase && julkaisu.asiakastunnus) htmlSisalto += '<span><strong>' + sanasto.k14Customer + '</strong> ' + julkaisu.asiakastunnus + '</span>';
        htmlSisalto += '<span><strong>' + sanasto.metaKohdesivu + '</strong> ' + sivunNimiTeksti + '</span>';
        htmlSisalto += '<span><strong>' + sanasto.metaProfiili + '</strong> ' + nykyinenProfiili + '</span>';
        htmlSisalto += '<span><strong>' + sanasto.metaKanava + '</strong> ' + kanavaTeksti + '</span>';
        htmlSisalto += aikaTeksti;
        htmlSisalto += '</div>';

        if (julkaisu.kuva_url) {
            let toimivaKuvaUrl = julkaisu.kuva_url;
            let kuvaId = '';

            if (toimivaKuvaUrl.includes('id=')) {
                kuvaId = toimivaKuvaUrl.split('id=')[1].split('&')[0];
            } else if (toimivaKuvaUrl.includes('/d/')) {
                kuvaId = toimivaKuvaUrl.split('/d/')[1].split('/')[0];
            }

            if (kuvaId) {
                toimivaKuvaUrl = 'https://lh3.googleusercontent.com/d/' + kuvaId;
            }

            htmlSisalto += '<img src="' + toimivaKuvaUrl + '" class="kuva-esikatselu" alt="Esikatselukuva" style="object-fit: contain;">';
        }

        htmlSisalto += '<label class="field-label">' + sanasto.lblRawTextCard + '</label>';
        htmlSisalto += '<textarea id="raw-teksti-' + julkaisu.id + '" class="teksti-alue"' + (onHistoria ? ' readonly' : '') + '>' + (julkaisu.raw_text || '') + '</textarea>';

        if (!onHistoria) {
            htmlSisalto += '<div class="grid-valinnat">'; 
            htmlSisalto += '<div>';
            htmlSisalto += '<label class="field-label">' + sanasto.lblProfile + '</label>';
            const prof = julkaisu.julkaisuprofiili || 'Yleinen';
            htmlSisalto += '<select id="profiili-' + julkaisu.id + '" class="valinta-kentta" onchange="paivitaProfiiliKantaan(\'' + julkaisu.id + '\', this.value)">';
            htmlSisalto += '  <option value="Yleinen"' + (prof === 'Yleinen' ? ' selected' : '') + '>' + sanasto.profGeneral + '</option>';
            htmlSisalto += '  <option value="Oma tyyli"' + (prof === 'Oma tyyli' ? ' selected' : '') + '>' + sanasto.profOwnStyle + '</option>';
            htmlSisalto += '  <option value="Säilytä teksti (vain emojit & tagit)"' + (prof === 'Säilytä teksti (vain emojit & tagit)' ? ' selected' : '') + '>' + sanasto.profKeepText + '</option>';
            htmlSisalto += '  <option value="Yritys & B2B"' + (prof === 'Yritys & B2B' ? ' selected' : '') + '>Yritys & B2B</option>';
            htmlSisalto += '  <option value="Yritys & B2C"' + (prof === 'Yritys & B2C' ? ' selected' : '') + '>Yritys & B2C</option>';
            htmlSisalto += '  <option value="Somesisällöntuottaja"' + (prof === 'Somesisällöntuottaja' ? ' selected' : '') + '>' + sanasto.profCreator + '</option>';
            htmlSisalto += '  <option value="Yhdistys/yhteisö"' + (prof === 'Yhdistys/yhteisö' ? ' selected' : '') + '>' + sanasto.profCommunity + '</option>';
            htmlSisalto += '  <option value="Blogi"' + (prof === 'Blogi' ? ' selected' : '') + '>' + sanasto.profBlog + '</option>';
            htmlSisalto += '</select>';
            htmlSisalto += '</div>';

            htmlSisalto += '<div style="display: flex; gap: 8px; flex-wrap: wrap;">';
            htmlSisalto += '<button type="button" id="btn-reformat-' + julkaisu.id + '" class="btn-reformat" data-live-ai onclick="muotoileAIlla(\'' + julkaisu.id + '\')">' + sanasto.btnMuotoileAi + '</button>';
            htmlSisalto += '<button type="button" class="btn-reformat" style="background-color: #0284c7;" onclick="kaytaOmaaTekstia(\'' + julkaisu.id + '\')">' + sanasto.btnKaytaOmaa + '</button>';
            
            if (julkaisu.alkuperainen_ai_teksti) {
                htmlSisalto += '<button type="button" class="btn-reformat" style="background-color: #64748b;" onclick="palautaEnsimmainenVersio(\'' + julkaisu.id + '\')">' + sanasto.btnPalautaVersio + '</button>';
            }
            htmlSisalto += '</div>';
            htmlSisalto += '</div>';
        }

        // --- TARKASTUSTEKSTILAATIKKO (NÄKYY VAIN JOS SISÄLTÖÄ ON) ---
        if (julkaisu.tarkastusteksti) {
            htmlSisalto += '<div style="background: #fff7ed; border: 1px solid #fdba74; padding: 12px; border-radius: 8px; margin-bottom: 18px;">';
            htmlSisalto += '<label class="field-label" style="color: #c2410c;">' + sanasto.tarkistusOtsikko + '</label>';
            htmlSisalto += '<textarea id="tarkastus-' + julkaisu.id + '" class="teksti-alue" style="border-color: #fdba74; height: 250px; min-height: 150px; resize: vertical;"' + (onHistoria ? ' readonly' : '') + '>' + (julkaisu.tarkastusteksti || '') + '</textarea>';
            if (!onHistoria) {
                htmlSisalto += '<button type="button" class="btn-testi" data-live-ai style="background-color: #f97316; width: 100%; border: none;" onclick="paivitaTarkastuksenPohjalta(\'' + julkaisu.id + '\', this)">' + sanasto.btnPaivitaTarkastus + '</button>';
            }
            htmlSisalto += '</div>';
        }

        // Julkaisukohtainen palaute julkaisutekstin yläpuolella.
        // Ei vieritystä eikä automaattista katoamista (vältetään näkymän hyppäys).
        if (!onHistoria) {
            htmlSisalto += '<div id="julkaisu-ilmoitus-' + julkaisu.id + '" class="ilmoitus" role="status" aria-live="polite" style="display:none;"></div>';
        }

        htmlSisalto += '<label class="field-label">' + sanasto.lblJulkaisuteksti + '</label>';
        htmlSisalto += '<textarea id="teksti-' + julkaisu.id + '" class="teksti-alue" style="height: 250px; min-height: 150px; resize: vertical;"' + (onHistoria ? ' readonly' : '') + '>' + '</textarea>';

        if (!onHistoria) {
            let valmisAika = '';
            if (julkaisu.ajastettu_aika) {
                const d = new Date(julkaisu.ajastettu_aika);
                const vuosi = d.getFullYear();
                const kuukausi = String(d.getMonth() + 1).padStart(2, '0');
                const paiva = String(d.getDate()).padStart(2, '0');
                const tunnit = String(d.getHours()).padStart(2, '0');
                const minuutit = String(d.getMinutes()).padStart(2, '0');
                valmisAika = `${vuosi}-${kuukausi}-${paiva}T${tunnit}:${minuutit}`;
            }
            // Käyttäjän keskeneräinen valinta on etusijalla kortin automaattipäivityksessä.
            if (soloneAjastusValinnat.has(String(julkaisu.id))) {
                valmisAika = soloneAjastusValinnat.get(String(julkaisu.id));
            }

            htmlSisalto += '<div class="grid-valinnat">'; 
            
            if (kayttajanSometilit && kayttajanSometilit.length > 0) {
                const oletusTiliId = (kayttajanSometilit.find(function(t) { return t.ensisijainen; }) || kayttajanSometilit[0]).id;
                const aktiivinenTiliId = julkaisu.sometili_id || oletusTiliId;

                htmlSisalto += '<div>';
                htmlSisalto += '<label class="field-label">' + sanasto.lblTargetPage + '</label>';
                htmlSisalto += '<select id="sometili-' + julkaisu.id + '" class="valinta-kentta" onchange="paivitaSometiliKantaan(\'' + julkaisu.id + '\', this.value)">';
                kayttajanSometilit.forEach(function(t) {
                    htmlSisalto += '<option value="' + t.id + '"' + (aktiivinenTiliId === t.id ? ' selected' : '') + '>' + soloneDemoNimiTai(t, t.sivun_nimi) + (t.ensisijainen ? sanasto.defaultOption : '') + '</option>';
                });
                htmlSisalto += '</select>';
                htmlSisalto += '</div>';
            }

            htmlSisalto += '<div>';
            htmlSisalto += '<label class="field-label">' + sanasto.lblChannel + '</label>';
            htmlSisalto += '<select id="alusta-' + julkaisu.id + '" class="valinta-kentta">';
            htmlSisalto += '<option value="FB_IG_LI"' + (nykyinenAlusta === 'FB_IG_LI' || nykyinenAlusta === 'Kaikki' ? ' selected' : '') + '>' + sanasto.chanAll + '</option>';
            htmlSisalto += '<option value="FB_IG"' + (nykyinenAlusta === 'FB_IG' || nykyinenAlusta === 'Molemmat' ? ' selected' : '') + '>' + sanasto.chanMeta + '</option>';
            htmlSisalto += '<option value="LI"' + (nykyinenAlusta === 'LI' ? ' selected' : '') + '>' + sanasto.chanLi + '</option>';
            htmlSisalto += '<option value="FB"' + (nykyinenAlusta === 'FB' || nykyinenAlusta === 'Facebook' ? ' selected' : '') + '>' + sanasto.chanFb + '</option>';
            htmlSisalto += '<option value="IG"' + (nykyinenAlusta === 'IG' || nykyinenAlusta === 'Instagram' ? ' selected' : '') + '>' + sanasto.chanIg + '</option>';
            htmlSisalto += '</select>';
            htmlSisalto += '</div>';

            htmlSisalto += '<div>';
            htmlSisalto += '<label class="field-label">' + sanasto.lblAjastaValinnainen + '</label>';
            htmlSisalto += '<input type="datetime-local" id="ajastus-' + julkaisu.id + '" class="aika-kentta" value="' + valmisAika + '" oninput="muistaAjastusValinta(\'' + julkaisu.id + '\', this.value)" onchange="muistaAjastusValinta(\'' + julkaisu.id + '\', this.value)">';
            htmlSisalto += '</div>';
            htmlSisalto += '</div>';

            htmlSisalto += '<div id="julkaisu-toiminto-' + julkaisu.id + '" data-julkaisu-palaute class="ilmoitus" role="status" aria-live="polite" style="display:none;margin-bottom:0;"></div>';
            htmlSisalto += '<div class="nappi-ryhma">';
            htmlSisalto += '<button class="btn-hyvaksy" onclick="paivitaStatus(\'' + julkaisu.id + '\', \'hyvaksytty\')">' + sanasto.btnHyvaksyJonoon + '</button>';
            htmlSisalto += '<button class="btn-pika" onclick="paivitaStatus(\'' + julkaisu.id + '\', \'hyvaksytty\', true);">' + sanasto.btnJulkaiseHeti + '</button>';
            htmlSisalto += '<button class="btn-hylkaa" onclick="paivitaStatus(\'' + julkaisu.id + '\', \'hylatty\')">' + sanasto.btnHylkaa + '</button>';
            htmlSisalto += '</div>';
        }

        if (onHistoria && !webBase) {
            const turvattuTeksti = (julkaisu.raw_text || '').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/"/g, '&quot;');
            const turvattuKuvaUrl = julkaisu.kuva_url || '';
            htmlSisalto += '<div style="margin-top: 15px; border-top: 1px solid var(--border-color); padding-top: 12px; display: flex; flex-direction: column; gap: 8px;">';
            htmlSisalto += '<button type="button" class="btn-pika" style="background-color: #0284c7; width: 100%;" onclick="kloonaaVanhaJulkaisu(\'' + turvattuTeksti + '\', \'' + (julkaisu.julkaisuprofiili || 'Yleinen') + '\', \'' + (julkaisu.target_channel || 'FB_IG') + '\', \'' + turvattuKuvaUrl + '\')">' + sanasto.btnKloonaa + '</button>';
            
            if (onHylatty || onVirhe) {
                htmlSisalto += '<button type="button" class="btn-hylkaa" style="width: 100%;" onclick="poistaJulkaisuKannasta(\'' + julkaisu.id + '\')">' + sanasto.btnPoistaArkistosta + '</button>';
            }
            
            htmlSisalto += '</div>';
        }

        card.innerHTML = htmlSisalto;
        // Aseta tekstisisältö DOM-arvona (ei HTML:nä), myös rivinvaihdot ja erikoismerkit säilyvät.
        const julkaisuKentta = card.querySelector('#teksti-'+julkaisu.id);
        if(julkaisuKentta) {
            julkaisuKentta.defaultValue = String(julkaisu.julkaisuteksti ?? '');
            julkaisuKentta.value = julkaisuKentta.defaultValue;
        }
        if(!webBase&&!onHistoria&&!soloneOnDemoAiKiintio()){
            const select=card.querySelector('#sometili-'+julkaisu.id),channel=card.querySelector('#alusta-'+julkaisu.id);
            if(select&&channel){
                for(const opt of select.options){
                    const currentScope=soloneJaettuKohde(card.dataset.aiSometili)?.asiakas_id||'own';
                    const otherScope=soloneJaettuKohde(opt.value)?.asiakas_id||'own';
                    opt.disabled=opt.value!==card.dataset.aiSometili&&(otherScope!==currentScope||!['FB','IG','LI'].some(k=>soloneLiveKanavaSallittu(opt.value,k,'publish')));
                    opt.hidden=opt.disabled;
                }
                select.value=card.dataset.aiSometili||select.value;
                const canPublish=soloneLiveKanavaSallittu(card.dataset.aiSometili,card.dataset.aiKanava,'publish');
                if(canPublish)soloneSuodataKanavat(channel,k=>soloneLiveKanavaSallittu(select.value,k,'publish'));
                else {select.disabled=true;channel.disabled=true;for(const b of card.querySelectorAll('button[onclick^="paivitaStatus"]'))b.disabled=true;}
            }
            soloneLiveKortinKiintio(card,julkaisu.id);
        }
        if (!webBase && !onHistoria) {
            const tunnus = String(julkaisu.id);
            const muotoilu = soloneAiMuotoiluOdottaa.get(tunnus);
            // Kuittaus ei vielä tarkoita valmistumista. Odota tietokannasta uutta tulosta.
            if (muotoilu && muotoilu.kuitattu &&
                (String(julkaisu.julkaisuteksti || '') !== muotoilu.teksti ||
                 String(julkaisu.tarkastusteksti || '') !== muotoilu.tarkastus)) {
                clearTimeout(muotoilu.ajastin);
                soloneAiMuotoiluOdottaa.delete(tunnus);
                soloneJulkaisunIlmoitukset.delete(tunnus);
            }
            if (soloneAiMuotoiluOdottaa.has(tunnus)) {
                soloneUiCardAi(card,'format',true,muotoilu?.kuitattu?'k14UiAiWait':'k14UiAiDetail');
                const nappi = card.querySelector('#btn-reformat-' + tunnus);
                if (nappi) {
                    nappi.disabled = true;
                    nappi.textContent = sanasto.formattingInProgress;
                }
            }
            const reviewProgress=soloneUiReview.get(tunnus);if(reviewProgress&&soloneJulkaisuKontekstiSama(reviewProgress.ctx))soloneUiCardAi(card,'review',true,reviewProgress.timedOut?'k14UiAiUnconfirmed':reviewProgress.ack?'k14UiAiWait':'k14UiAiDetail',!reviewProgress.timedOut);
            const tallessa = soloneJulkaisunIlmoitukset.get(tunnus);
            const ilmoitusAlue = card.querySelector('#julkaisu-ilmoitus-' + tunnus);
            if (tallessa && ilmoitusAlue) {
                ilmoitusAlue.textContent = tallessa.viesti;
                ilmoitusAlue.className = 'ilmoitus ' + tallessa.tyyppi;
                ilmoitusAlue.style.display = 'block';
            }
        }
        if(!webBase&&onAjastettu&&document.documentElement.dataset.soloneEnv==='live'&&['FB','IG','FB_IG','FACEBOOK','INSTAGRAM','MOLEMMAT'].includes(String(julkaisu.target_channel||'').trim().toUpperCase())&&soloneLiveKanavaSallittu(julkaisu.sometili_id,julkaisu.target_channel,'publish')){
            card.append(soloneScheduleControls(julkaisu,(operation,at)=>soloneSocialManageSchedule(julkaisu,operation,at)));
        }
        if(!webBase&&!onHistoria)soloneWebBindSocialCard(card,julkaisu);
        return card;
    }

    async function muotoileAIlla(id) {
        const rawTeksti = document.getElementById('raw-teksti-' + id) ? document.getElementById('raw-teksti-' + id).value : '';
        const profiiliSelect = document.getElementById('profiili-' + id);
        const profiili = profiiliSelect ? profiiliSelect.value : 'Yleinen';
        const reformatNappi = document.getElementById('btn-reformat-' + id);
        const tunnus = String(id);
        if (soloneAiMuotoiluOdottaa.has(tunnus)) return;
        const lahtoKortti = document.getElementById('card-' + id);
        if (!lahtoKortti) return;
        const muotoilu = { teksti: lahtoKortti.dataset.aiLahtoteksti || '',
            tarkastus: lahtoKortti.dataset.aiLahtotarkastus || '', kuitattu: false };
        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');

        if (!rawTeksti && document.getElementById('raw-teksti-' + id)) {
            naytaJulkaisunIlmoitus(id, solonePostSanasto().rawEmpty, 'error');
            return;
        }

        if(!soloneOnDemoAiKiintio()){
            if(reformatNappi?.disabled)return;
            if(reformatNappi)reformatNappi.disabled=true;
            if(!soloneLiveKanavaSallittu(lahtoKortti.dataset.aiSometili,lahtoKortti.dataset.aiKanava)){naytaJulkaisunIlmoitus(id,solonePostSanasto().liveChannelUnavailable,'error');if(reformatNappi)reformatNappi.disabled=false;return;}
            if(!await soloneTarkistaLiveAi(lahtoKortti.dataset.aiSometili,id)||!lahtoKortti.isConnected){if(reformatNappi&&!reformatNappi.dataset.liveQuotaBlocked)reformatNappi.disabled=false;return;}
        }
        soloneAiMuotoiluOdottaa.set(tunnus, muotoilu);
        soloneUiCardAi(lahtoKortti,'format',true);
        naytaJulkaisunIlmoitus(id, solonePostSanasto().formattingInProgress, 'success');
        if (reformatNappi) {
            reformatNappi.disabled = true;
            reformatNappi.textContent = solonePostSanasto().formattingInProgress;
        }

        try {
            const tallennus = soloneJaettuKohde(document.getElementById('card-'+id)?.dataset.aiSometili)?await soloneJaetunKortinPyynto(id,'update',{profiili,raw_text:rawTeksti}):await fetch(db.url + '/rest/v1/somepostaukset?id=eq.' + id, {
                method: 'PATCH',
                headers: {
                    'apikey': db.key,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify({
                    profile_id: profiili,
                    raw_text: rawTeksti,
                    kuva_url: document.querySelector('#card-' + id + ' .kuva-esikatselu')?.src || null
                })
            });

            if (!tallennus.ok) throw new Error('HTTP ' + tallennus.status);

            const cardElem = document.getElementById('card-' + id) || document.querySelector('.julkaisu-card:not(.historia)');
            const kuvaElem = cardElem ? cardElem.querySelector('.kuva-esikatselu') : null;
            const kuvaUrlValmis = kuvaElem ? kuvaElem.src : null;

            const response = await fetch(db.url + solonePostProxyPath(), {
                method: 'POST',
                headers: { 
                    'apikey': db.key,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json' 
                },
                body: JSON.stringify({
                    action: 'ai-format',
                    id: id,
                    tyyli: profiili,
                    rawTeksti: rawTeksti,
                    kuvaUrl: kuvaUrlValmis,
                    kohdekieli: document.getElementById('card-' + id)?.dataset.kohdekieli || 'Suomi'
                })     
            });

            if (response.ok) {
                muotoilu.kuitattu = true;
                soloneUiCardAi(document.getElementById('card-'+id),'format',true,'k14UiAiWait');
                naytaJulkaisunIlmoitus(id, solonePostSanasto().notifFormatSent, 'success');
                // Jos tulos ei muutu, valmistumista ei voi todentaa pelkällä tekstivertailulla.
                // Älä jätä painiketta pysyvästi lukkoon tai ilmoita onnistumisesta ilman näyttöä.
                muotoilu.ajastin = setTimeout(function() {
                    if (soloneAiMuotoiluOdottaa.get(tunnus) !== muotoilu) return;
                    soloneAiMuotoiluOdottaa.delete(tunnus);
                    soloneUiCardAi(document.getElementById('card-'+id),'format',false);
                    const kieli = localStorage.getItem('solone_kieli') || 'fi';
                    const viesti = ({
                        fi: 'AI-muotoilun valmistumista ei voitu vielä vahvistaa. Tarkista julkaisuteksti ennen uutta pyyntöä.',
                        en: 'AI formatting completion could not yet be confirmed. Check the post text before sending a new request.',
                        sv: 'Det gick ännu inte att bekräfta att AI-formateringen är klar. Kontrollera inläggstexten innan du skickar en ny begäran.'
                    })[kieli] || 'AI-muotoilun valmistumista ei voitu vielä vahvistaa. Tarkista julkaisuteksti ennen uutta pyyntöä.';
                    naytaJulkaisunIlmoitus(id, viesti, 'error');
                    const nykyinenNappi = document.getElementById('btn-reformat-' + id);
                    if (nykyinenNappi) {
                        nykyinenNappi.disabled = false;
                        nykyinenNappi.textContent = solonePostSanasto().btnMuotoileAi;
                    }
                }, 180000);
                setTimeout(function() { haeValvomonTiedot(); }, 4000);
            } else {
                soloneAiMuotoiluOdottaa.delete(tunnus);
                soloneUiCardAi(document.getElementById('card-'+id),'format',false);
                soloneJulkaisunIlmoitukset.delete(tunnus);
                const data = !soloneOnDemoAiKiintio() ? await response.json().catch(() => null) : null;
                const liveViesti = soloneLiveAiViesti(data?.code);
                if (liveViesti) naytaJulkaisunIlmoitus(id, liveViesti, 'error');
                else naytaJulkaisunIlmoitus(id, soloneOnDemoAiKiintio() && response.status === 429
                    ? solonePostSanasto().demoAiQuotaReached : solonePostSanasto().formatRequestError, 'error');
                const nykyinenNappi = document.getElementById('btn-reformat-' + id);
                if (nykyinenNappi) {
                    nykyinenNappi.disabled = false;
                    nykyinenNappi.textContent = solonePostSanasto().btnMuotoileAi;
                }
            }
        } catch (err) {
            soloneAiMuotoiluOdottaa.delete(tunnus);
            soloneUiCardAi(document.getElementById('card-'+id),'format',false);
            soloneJulkaisunIlmoitukset.delete(tunnus);
            console.error('Virhe:', err);
            naytaJulkaisunIlmoitus(id, solonePostSanasto().formatNetworkError, 'error');
            const nykyinenNappi = document.getElementById('btn-reformat-' + id);
            if (nykyinenNappi) {
                nykyinenNappi.disabled = false;
                nykyinenNappi.textContent = solonePostSanasto().btnMuotoileAi;
            }
        }
  }

    // Näkymäkohtainen suodatus pitää tietokantahaun ja oikeudet ennallaan.
    let viimeisinTyopoytaData = [];
    let viimeisinAjastetutData = [];
    // Käännä vain DEMOn kuvitteelliset tilit olemassa olevalla DEMO-sovittimella.
    function soloneDemoNimiTai(tili, alkuperainen) {
        if (soloneOnDemoAiKiintio() && document.documentElement.dataset.soloneEnv === 'demo' &&
            typeof window.soloneDemoSometiliNimi === 'function') {
            return window.soloneDemoSometiliNimi(tili) || alkuperainen;
        }
        return alkuperainen;
    }
    function soloneNaytettavaSometiliNimi(tili) {
        const name=soloneDemoNimiTai(tili, tili.sivun_nimi||'Nimetön sivu');
        return !soloneOnDemoAiKiintio()&&tili.jaettu_asiakas_id ? name+' · '+solonePostSanasto().tagJaettuOikeus : name;
    }
    function soloneValitunTilinJulkaisut(data, valikonId) {
        const select = document.getElementById(valikonId);
        const id = select ? select.value : 'KAIKKI';
        return id === 'KAIKKI' ? data : data.filter(function(j) { return String(j.sometili_id) === id; });
    }
    function suodataTyopoyta() {
        const lista = document.getElementById('julkaisut-lista');
        if (!lista) return;
        const julkaisut = soloneValitunTilinJulkaisut(viimeisinTyopoytaData, 'tyopoyta-suodatin-tili');
        const vanhat=new Map(Array.from(lista.children).map(c=>[c.id,c]));
        lista.replaceChildren();
        if (!julkaisut.length) {
            const tyhja = document.createElement('div');
            tyhja.className = 'tyhja-tila';
            tyhja.textContent = soloneNakymaSanasto().eiTyopoydalla;
            lista.appendChild(tyhja);
        } else {
            julkaisut.forEach(function(j) {
                const card=luoKorttiHtml(j,false);
                soloneSailytaJulkaisuteksti(vanhat.get(card.id),card,j.id);
                lista.appendChild(card);
            });
        }
        solonePiirraJulkaisuPalaute();
    }
    function suodataAjastetut() {
        naytaAjastetut(viimeisinAjastetutData);
    }

    // Kolmen näkymän käyttöliittymä: ei uusia julkaisutiloja tai tietokantamuutoksia.
    let soloneValittuNakyma = 'tyopoyta';
    const soloneNakymaTekstit = {
        fi: {tyopoyta:'Työpöytä', ajastetut:'Ajastetut', historia:'Julkaisuhistoria', eiAjastettuja:'Ei ajastettuja julkaisuja.', eiTyopoydalla:'Ei käsiteltäviä julkaisuja.'},
        en: {tyopoyta:'Workspace', ajastetut:'Scheduled', historia:'Publication history', eiAjastettuja:'No scheduled posts.', eiTyopoydalla:'No posts requiring attention.'},
        sv: {tyopoyta:'Arbetsyta', ajastetut:'Schemalagda', historia:'Publiceringshistorik', eiAjastettuja:'Inga schemalagda inlägg.', eiTyopoydalla:'Inga inlägg att behandla.'}
    };
    function soloneNakymaSanasto() {
        return soloneNakymaTekstit[localStorage.getItem('solone_kieli') || 'fi'] || soloneNakymaTekstit.fi;
    }
    function paivitaValvomoNakymaKieli() {
        const labels = soloneNakymaSanasto();
        if(!soloneOnDemoAiKiintio()&&document.getElementById('uusi-postaus-modaali')?.style.display==='flex')void soloneNaytaLiveKiintio(document.getElementById('uusi-sometili-valinta')?.value);
        ['tyopoyta','ajastetut','historia'].forEach(function(n) {
            const btn = document.getElementById('nakymavalinta-' + n);
            if (btn) btn.textContent = labels[n];
            const otsikko = document.querySelector('[data-solone-nakymateksti="' + n + '"]');
            if (otsikko) otsikko.textContent = labels[n];
        });
        solonePiirraJulkaisuPalaute();
    }
    function vaihdaValvomoNakyma(nakyma) {
        if (!['tyopoyta','ajastetut','historia'].includes(nakyma)) return;
        soloneValittuNakyma = nakyma;
        ['tyopoyta','ajastetut','historia'].forEach(function(n) {
            const paneeli = document.getElementById('nakymapaneeli-' + n);
            if (paneeli) { paneeli.hidden = n !== nakyma; paneeli.style.display = n === nakyma ? '' : 'none'; }
            const btn = document.getElementById('nakymavalinta-' + n);
            if (btn) btn.setAttribute('aria-pressed', String(n === nakyma));
        });
        paivitaValvomoNakymaKieli();
        solonePiirraJulkaisuPalaute();
    }
    function naytaAjastetut(data) {
        const lista = document.getElementById('ajastetut-lista');
        if (!lista) return;
        lista.textContent = '';
        const suodatetut = soloneValitunTilinJulkaisut(data, 'ajastetut-suodatin-tili');
        if (!suodatetut.length) {
            const tyhja = document.createElement('div');
            tyhja.className = 'tyhja-tila';
            tyhja.textContent = soloneNakymaSanasto().eiAjastettuja;
            lista.appendChild(tyhja);
            return;
        }
        suodatetut.forEach(function(julkaisu) { lista.appendChild(luoKorttiHtml(julkaisu, true)); });
    }

    function paivitaHistoriaSuodatinValikko() {
        if (!Array.isArray(kayttajanSometilit)) return;
        const lang = localStorage.getItem('solone_kieli') || 'fi';
        const sanasto = tekstit[lang] || tekstit.fi;
        ['tyopoyta-suodatin-tili', 'ajastetut-suodatin-tili', 'historia-suodatin-tili'].forEach(function(id) {
            const valikko = document.getElementById(id);
            if (!valikko) return;
            const valittu = valikko.value || 'KAIKKI';
            valikko.replaceChildren();
            const kaikki = document.createElement('option');
            kaikki.value = 'KAIKKI';
            kaikki.textContent = sanasto.filterAllAccounts;
            valikko.appendChild(kaikki);
            kayttajanSometilit.forEach(function(tili) {
                const option = document.createElement('option');
                option.value = String(tili.id);
                option.textContent = soloneNaytettavaSometiliNimi(tili);
                valikko.appendChild(option);
            });
            if (Array.from(valikko.options).some(function(o) { return o.value === valittu; })) {
                valikko.value = valittu;
            }
        });
    }

    function suodataHistoria(nollaaSivu) {
        if (nollaaSivu) {
            historiaSivu = 0;
        }
        const historiaLista = document.getElementById('historia-lista');
        const valikko = document.getElementById('historia-suodatin-tili');
        if (!historiaLista) return;

        const aktiivinenKieli = localStorage.getItem('solone_kieli') || 'fi';
        const sanasto = tekstit[aktiivinenKieli] || tekstit.fi;

        const valittuTiliId = valikko ? valikko.value : 'KAIKKI';
        
        let naytettavat = viimeisinHistoriaData;
        if (valittuTiliId !== 'KAIKKI') {
            naytettavat = viimeisinHistoriaData.filter(function(j) {
                return j.sometili_id === valittuTiliId;
            });
        }

        if (!naytettavat || naytettavat.length === 0) {
            historiaLista.innerHTML = '<div class="tyhja-tila">' + sanasto.historyEmpty + '</div>';
            return;
        }

        const maxSivut = Math.ceil(naytettavat.length / HISTORIA_SIVUKOKO);
        if (historiaSivu >= maxSivut) {
            historiaSivu = Math.max(0, maxSivut - 1);
        }

        const aloitusIndeksi = historiaSivu * HISTORIA_SIVUKOKO;
        const sivuData = naytettavat.slice(aloitusIndeksi, aloitusIndeksi + HISTORIA_SIVUKOKO);

        historiaLista.innerHTML = '';
        sivuData.forEach(function(julkaisu) {
            historiaLista.appendChild(luoKorttiHtml(julkaisu, true));
        });

        if (naytettavat.length > HISTORIA_SIVUKOKO) {
            const naviDiv = document.createElement('div');
            naviDiv.style.cssText = 'display: flex; justify-content: space-between; align-items: center; margin-top: 15px; padding: 10px 0; gap: 10px; flex-wrap: wrap;';
            
            const btnEdelliset = document.createElement('button');
            btnEdelliset.type = 'button';
            btnEdelliset.className = 'btn-testi';
            btnEdelliset.style.width = 'auto';
            btnEdelliset.textContent = sanasto.historiaUudemmat;
            btnEdelliset.disabled = (historiaSivu === 0);
            if (historiaSivu === 0) btnEdelliset.style.opacity = '0.5';
            btnEdelliset.onclick = function() {
                if (historiaSivu > 0) {
                    historiaSivu--;
                    suodataHistoria(false);
                    historiaLista.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            };

            const infoSpan = document.createElement('span');
            infoSpan.style.cssText = 'font-size: 0.85rem; color: var(--text-muted); font-weight: 500;';
            infoSpan.textContent = sanasto.historiaSivuInfo
                .replace('{sivu}', (historiaSivu + 1))
                .replace('{max}', maxSivut)
                .replace('{yht}', naytettavat.length);

            const btnSeuraavat = document.createElement('button');
            btnSeuraavat.type = 'button';
            btnSeuraavat.className = 'btn-testi';
            btnSeuraavat.style.width = 'auto';
            btnSeuraavat.textContent = sanasto.historiaVanhemmat;
            btnSeuraavat.disabled = (historiaSivu >= maxSivut - 1);
            if (historiaSivu >= maxSivut - 1) btnSeuraavat.style.opacity = '0.5';
            btnSeuraavat.onclick = function() {
                if (historiaSivu < maxSivut - 1) {
                    historiaSivu++;
                    suodataHistoria(false);
                    historiaLista.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            };

            naviDiv.appendChild(btnEdelliset);
            naviDiv.appendChild(infoSpan);
            naviDiv.appendChild(btnSeuraavat);
            historiaLista.appendChild(naviDiv);
        }
    }

    let soloneTyokontekstiVersio=0;
    window.paivitaTyoskentelyAsiakkuus=async function(){
        if(soloneOnDemoAiKiintio())return;
        const version=++soloneTyokontekstiVersio;
        soloneWebClose(true);
        soloneSuljeJulkaisuPalaute();
        suljeUusiPostausModaali();
        soloneOnAktiivinenTilaus=false;paivitaValvomonLukitusTila(false);
        kayttajanSometilit=[];viimeisinTyopoytaData=[];viimeisinAjastetutData=[];viimeisinHistoriaData=[];
        paivitaHistoriaSuodatinValikko();suodataTyopoyta();suodataAjastetut();suodataHistoria(true);
        await lataaKayttajanSometilit();
        if(version===soloneTyokontekstiVersio)await haeValvomonTiedot(true);
    };
    function soloneRajaaTyokontekstinJulkaisut(data){
        if(soloneOnDemoAiKiintio())return data;
        const ids=new Set(kayttajanSometilit.map(t=>String(t.id)));
        return data.filter(j=>{
            const ctx=soloneJaettuKohde(j.sometili_id);
            return ctx?ids.has(String(j.sometili_id))&&soloneLiveKanavaSallittu(j.sometili_id,j.target_channel||j.alusta):ids.has(String(j.sometili_id))||j.asiakastunnus===nykyinenAsiakastunnus;
        });
    }
    async function haeValvomonTiedot(pakotaPaivitys = false) {
        const contextVersion=soloneTyokontekstiVersio;
        const julkaisuVersio=soloneJulkaisuMuutosVersio;
        const aktiivinenElementti = document.activeElement;
        const kirjoittaaParhaillaan = aktiivinenElementti && 
            ['TEXTAREA', 'INPUT', 'SELECT'].includes(aktiivinenElementti.tagName);

        if (soloneJulkaisuKaynnissa.size || (kirjoittaaParhaillaan && !pakotaPaivitys)) {
            if (automaattiPäivitysAjastin) clearTimeout(automaattiPäivitysAjastin);
            automaattiPäivitysAjastin = setTimeout(haeValvomonTiedot, 2000);
            return;
        }
        const odottavatLista = document.getElementById('julkaisut-lista');
        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');

        if (!token) {
            naytaKirjautumisIkkuna();
            return;
        }

        try {
            const headers = {
                'apikey': db.key,
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json'
            };

            await tarkistaAktiivinenTilausOhjaus();

            // Työpöytä ja Ajastetut haetaan historian 100 tietueen rajasta riippumatta.
            const resOdottavat = await fetch(db.url + '/rest/v1/somepostaukset?status=in.(odotetaan,kasittelyssa,hyvaksytty,julkaistaan)&order=luotu_aika.desc', { method: 'GET', headers: headers });
            if (resOdottavat.status === 401) { kirjauduUlos(); return; }
            if (!resOdottavat.ok) throw new Error('Avoimien julkaisujen haku epäonnistui (HTTP ' + resOdottavat.status + ')');
            let avoimet = await resOdottavat.json();
            if (!Array.isArray(avoimet)) throw new Error('Avoimien julkaisujen vastaus ei ollut lista.');
            avoimet=soloneRajaaTyokontekstinJulkaisut(avoimet);
            const webRows=await soloneWebRefresh();
            const openStates=['odotetaan','kasittelyssa','hyvaksytty','julkaistaan'];
            avoimet=[...new Map([...avoimet,...webRows.filter(p=>openStates.includes(p.status))].map(p=>[String(p.id),p])).values()];
            // Työpöytä: uusin ensin. LIVE Ajastetut: lähin ajastus ensin.
            const aikaArvo = function(j, kentta) {
                const aika = Date.parse(j[kentta] || j.luotu_aika || '');
                return Number.isFinite(aika) ? aika : 0;
            };
            const dataAjastetut = avoimet.filter(function(j) {
                return j.status === 'hyvaksytty' && Boolean(j.ajastettu_aika);
            }).sort(function(a,b) { return aikaArvo(a, 'ajastettu_aika') - aikaArvo(b, 'ajastettu_aika'); });
            const dataOdottavat = avoimet.filter(function(j) {
                return !(j.status === 'hyvaksytty' && Boolean(j.ajastettu_aika));
            }).sort(function(a,b) { return aikaArvo(b, 'luotu_aika') - aikaArvo(a, 'luotu_aika'); });

            const resHistoria = await fetch(db.url + '/rest/v1/somepostaukset?status=not.in.(odotetaan,kasittelyssa,hyvaksytty,julkaistaan)&order=luotu_aika.desc&limit=100', { method: 'GET', headers: headers });
            if (resHistoria.status === 401) { kirjauduUlos(); return; }
            if (!resHistoria.ok) throw new Error('Julkaisuhistorian haku epäonnistui (HTTP ' + resHistoria.status + ')');
            let dataHistoria = await resHistoria.json();
            if (!Array.isArray(dataHistoria)) throw new Error('Julkaisuhistorian vastaus ei ollut lista.');
            if(contextVersion!==soloneTyokontekstiVersio)return;
            // Haku voi olla alkanut ennen klikkausta tai tekstikenttään siirtymistä.
            if(soloneJulkaisuKaynnissa.size || julkaisuVersio!==soloneJulkaisuMuutosVersio ||
                (!pakotaPaivitys && ['TEXTAREA','INPUT','SELECT'].includes(document.activeElement?.tagName))) {
                if (automaattiPäivitysAjastin) clearTimeout(automaattiPäivitysAjastin);
                automaattiPäivitysAjastin=setTimeout(haeValvomonTiedot,2000);
                return;
            }
            dataHistoria=soloneRajaaTyokontekstinJulkaisut(dataHistoria);
            dataHistoria=[...new Map([...dataHistoria,...webRows.filter(p=>!openStates.includes(p.status))].map(p=>[String(p.id),p])).values()];
            // Julkaisuhistoria: uusin julkaisu ensin; puuttuva julkaisuajankohta -> luontiaika.
            dataHistoria.sort(function(a,b) { return aikaArvo(b, 'julkaistu_aika') - aikaArvo(a, 'julkaistu_aika'); });

            // Päättele valmistuminen tietokantaan tallennetusta tilasta, ei Make-kutsun kuittauksesta.
            if (soloneSeurattavaLuonnosId && resOdottavat.ok && resHistoria.ok &&
                Array.isArray(dataOdottavat) && Array.isArray(dataHistoria)) {
                const seurattu = [...dataOdottavat, ...dataAjastetut, ...dataHistoria].find(function(j) {
                    return String(j.id) === soloneSeurattavaLuonnosId;
                });
                if (seurattu && seurattu.status !== 'kasittelyssa') {
                    const viimeisinKasittelyViesti = soloneKasittelyilmoitusTeksti;
                    soloneSeurattavaLuonnosId = null;
                    soloneKasittelyilmoitusTeksti = null;
                    if (typeof suljeKasittelyilmoitus === 'function') suljeKasittelyilmoitus(viimeisinKasittelyViesti);
                } else if (seurattu && soloneKasittelyilmoitusTeksti) {
                    const ilmoitus = document.getElementById('ilmoitus-alue');
                    // Palauta vain, jos muu ilmoitus ei ole syrjäyttänyt käsittelyilmoitusta.
                    if (ilmoitus && ilmoitus.style.display === 'none') {
                        naytaIlmoitus(soloneKasittelyilmoitusTeksti, 'success', true);
                    }
                }
            }

            soloneUiObserve([...dataOdottavat,...dataAjastetut,...dataHistoria]);
            viimeisinTyopoytaData = dataOdottavat;
            viimeisinAjastetutData = dataAjastetut;
            viimeisinHistoriaData = dataHistoria;
            paivitaHistoriaSuodatinValikko();
            suodataTyopoyta();
            suodataAjastetut();
            suodataHistoria(false);
            soloneTarkistaJulkaisuPalaute([...dataOdottavat,...dataAjastetut,...dataHistoria]);

            if (automaattiPäivitysAjastin) clearTimeout(automaattiPäivitysAjastin);

            const onKäsittelyssä = dataOdottavat && dataOdottavat.some(function(j) { return j.status === 'kasittelyssa'; });
            const vive = onKäsittelyssä ? 2000 : 4000;

            automaattiPäivitysAjastin = setTimeout(haeValvomonTiedot, vive);

        } catch (error) {
            console.error("Valvomo-virhe:", error);
            naytaIlmoitus('Virhe ladattaessa tietoja: ' + error.message, 'error');
        }
    }

    async function paivitaStatus(id, uusiStatus, kaynnistaPika) {
        const tunnus=String(id), card=document.getElementById('card-'+id);
        if(!card || soloneJulkaisuKaynnissa.has(tunnus))return;
        const konteksti=soloneJulkaisuKonteksti();
        if(!soloneJulkaisuKontekstiSama(konteksti))return;
        if(uusiStatus==='hyvaksytty' && soloneAiMuotoiluOdottaa.has(tunnus)){
            soloneNaytaJulkaisuPalaute(id,konteksti,'publishWaitAi','error');return;
        }
        const controls=Array.from(card.querySelectorAll('button,textarea,select,input')).map(el=>[el,el.disabled]);
        soloneJulkaisuKaynnissa.add(tunnus);++soloneJulkaisuMuutosVersio;
        let hyvaksytty=false,lahetysAloitettu=false;
        try {
            // Snapshot values synchronously before locking or quota checks.
            // LIVE V2: jaetun asiakkuuden tilaus ei ole jäsenen oma tilaus.
            // Älä avaa muita omistajan toimintoja; V2 tarkistaa oikeudet palvelimella.
            const jaettuKonteksti=!soloneOnDemoAiKiintio()?soloneJaettuKohde(card?.dataset.aiSometili):null;
            const jaettuJulkaisu=Boolean(jaettuKonteksti);
            if (!jaettuJulkaisu && !tilaOnAktiivinen()) {
                soloneNaytaJulkaisuPalaute(id,konteksti,'subscriptionRequiredPublish','error');
                return;
            }

            kaynnistaPika = kaynnistaPika || false;
            const muokattuRawTeksti = document.getElementById('raw-teksti-' + id).value;
            const tekstiKentta = document.getElementById('teksti-' + id);
            const muokattuTeksti = tekstiKentta.value;
            const tallennettuTeksti = tekstiKentta.defaultValue;
            const valittuProfiili = document.getElementById('profiili-' + id).value;
            const valittuKanava = document.getElementById('alusta-' + id).value;
            if(soloneWebLive()&&soloneWebCodes[valittuKanava]){soloneNaytaJulkaisuPalaute(id,konteksti,'liveChannelUnavailable','error');return;}
            const valittuAika = document.getElementById('ajastus-' + id).value;
        
            const sometiliSelect = document.getElementById('sometili-' + id);
            let valittuSometiliId = sometiliSelect ? sometiliSelect.value : null;

            if (!valittuSometiliId && kayttajanSometilit && kayttajanSometilit.length > 0) {
                const oletus = kayttajanSometilit.find(function(t) { return t.ensisijainen; }) || kayttajanSometilit[0];
                valittuSometiliId = oletus.id;
            }

            for(const [el] of controls)el.disabled=true;
            if(kaynnistaPika)soloneUiStartPublish(id,konteksti);
            soloneNaytaJulkaisuPalaute(id,konteksti,'publishSaving');
            // Lue kaikki kentät ennen ensimmäistä await-kutsua. Täysi kiintiö ei saa
            // hiljaisesti vaihtaa käyttäjän muokkaamaa tekstiä aikaisempaan versioon.
            let vainTallennettu=false;
            if(!soloneOnDemoAiKiintio()){
                let q;
                try{q=await soloneHaeLiveKiintio(card.dataset.aiSometili,true);}
                catch{soloneNaytaJulkaisuPalaute(id,konteksti,'liveQuotaCheckFailed','error');return;}
                if(!soloneJulkaisuKontekstiSama(konteksti))return;
                vainTallennettu=Boolean(q.trial&&q.exhausted);
                if(vainTallennettu && muokattuTeksti!==tallennettuTeksti){
                    soloneNaytaJulkaisuPalaute(id,konteksti,'publishQuotaUnsaved','error');return;
                }
            }
            if(vainTallennettu)valittuSometiliId=card.dataset.aiSometili;
            const tarkistettavaKanava=vainTallennettu?card.dataset.aiKanava:valittuKanava;
            if(!soloneOnDemoAiKiintio() && !soloneLiveKanavaSallittu(valittuSometiliId,tarkistettavaKanava,'publish')){soloneNaytaJulkaisuPalaute(id,konteksti,'liveChannelUnavailable','error');return;}
            if (jaettuJulkaisu) {
                const kanavat = { FB: ['facebook'], IG: ['instagram'], LI: ['linkedin'],
                    FB_IG: ['facebook', 'instagram'], FB_IG_LI: ['facebook', 'instagram', 'linkedin'] }[tarkistettavaKanava];
                const oikeudet = jaettuKonteksti.channels || [];
                if (!sometiliSelect?.value || !Array.isArray(kanavat) || !kanavat.every(k => oikeudet.some(c =>
                        c.sometili_id === valittuSometiliId && c.kanava === k && c.saa_julkaista === true))) {
                    soloneNaytaJulkaisuPalaute(id,konteksti,'publishNoRights','error');
                    return;
                }
            }

            const valittuTili = kayttajanSometilit.find(function(t) { return t.id === valittuSometiliId; });
            const sivunNimi = valittuTili ? valittuTili.sivun_nimi : null;

            const db = haeSupabaseAsiakas();

            if(!soloneJulkaisuKontekstiSama(konteksti))return;
            const updatePayload = {
                status: uusiStatus,
                raw_text: muokattuRawTeksti,
                julkaisuteksti: muokattuTeksti,
                profile_id: valittuProfiili,
                target_channel: valittuKanava,
                alusta: valittuKanava,
                sometili_id: valittuSometiliId,
                sivun_nimi: sivunNimi,
                ajastettu_aika: kaynnistaPika ? null : (valittuAika ? new Date(valittuAika).toISOString() : null),
                julkaistu_aika: (kaynnistaPika || (uusiStatus === 'hyvaksytty' && !valittuAika)) ? new Date().toISOString() : null,
                julkaissut_kayttaja: (uusiStatus === 'hyvaksytty' || kaynnistaPika) ? nykyinenAsiakastunnus : null
            };

            const response = soloneOnDemoAiKiintio() ? await fetch(db.url + '/rest/v1/somepostaukset?id=eq.' + id, {
                method: 'PATCH',
                headers: {
                    'apikey': db.key,
                    'Authorization': 'Bearer ' + localStorage.getItem('supabase_token'),
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify(updatePayload)
            }) : await fetch(db.url + solonePostProxyPath(), {
                method: 'POST',
                headers: {
                    'apikey': db.key,
                    'Authorization': 'Bearer ' + localStorage.getItem('supabase_token'),
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    action: 'set-status', id, status: uusiStatus,
                    ...(!vainTallennettu?{raw_text:muokattuRawTeksti,julkaisuteksti:muokattuTeksti,profile_id:valittuProfiili,target_channel:valittuKanava,sometili_id:valittuSometiliId}:{}),
                    ajastettu_aika: updatePayload.ajastettu_aika
                })
            });

            if (!response.ok) throw new Error('HTTP '+response.status);
            const kuittaus=await response.json();
            if(soloneOnDemoAiKiintio()) {
                if(!Array.isArray(kuittaus)||kuittaus.length!==1||String(kuittaus[0].id)!==String(id)||kuittaus[0].status!==uusiStatus||kuittaus[0].julkaisuteksti!==muokattuTeksti)throw new Error('Tallennuskuittaus ei vastaa pyyntöä');
            } else if(kuittaus?.success!==true||String(kuittaus.id)!==String(id))throw new Error('Tallennuskuittaus ei vastaa pyyntöä');
            hyvaksytty=true;
            soloneAjastusValinnat.delete(String(id));
            if(!soloneJulkaisuKontekstiSama(konteksti))return;
            if (kaynnistaPika) {
                soloneNaytaJulkaisuPalaute(id,konteksti,'publishSending');
                lahetysAloitettu=true;
                await kaynnistaMakeSkenaario(id);
                if(soloneOnDemoAiKiintio()) soloneNaytaJulkaisuPalaute(id,konteksti,'publishDemoDone','success');
                else soloneNaytaJulkaisuPalaute(id,konteksti,'publishRequested','info',true);
            } else if (uusiStatus === 'hyvaksytty') {
                soloneNaytaJulkaisuPalaute(id,konteksti,valittuAika?'publishScheduled':'notifApprovedQueue','success');
            } else {
                soloneNaytaJulkaisuPalaute(id,konteksti,'notifRejected','info');
            }
        } catch (error) {
            console.error('Julkaisutoiminto:',error);
            soloneNaytaJulkaisuPalaute(id,konteksti,lahetysAloitettu?'publishUnconfirmed':'publishSaveUnconfirmed','error',lahetysAloitettu);
        } finally {
            soloneJulkaisuKaynnissa.delete(tunnus);++soloneJulkaisuMuutosVersio;
            if(!hyvaksytty){for(const [el,disabled] of controls)if(el.isConnected)el.disabled=disabled || el.dataset.liveQuotaBlocked==='true';}
            if(soloneJulkaisuKontekstiSama(konteksti)){
                if(automaattiPäivitysAjastin)clearTimeout(automaattiPäivitysAjastin);
                automaattiPäivitysAjastin=setTimeout(haeValvomonTiedot,1200);
            }
        }
    }


    async function paivitaProfiiliKantaan(id, uusiProfiili) {
        if(!soloneOnDemoAiKiintio()&&!await soloneTarkistaLiveAi(document.getElementById('card-'+id)?.dataset.aiSometili,id))return;
        if (uusiProfiili === 'Oma tyyli') {
            const sometiliSelect = document.getElementById('sometili-' + id);
            let tiliId = sometiliSelect ? sometiliSelect.value : null;

            if (!tiliId && kayttajanSometilit && kayttajanSometilit.length > 0) {
                const oletus = kayttajanSometilit.find(t => t.ensisijainen) || kayttajanSometilit[0];
                tiliId = oletus.id;
            }

            const valittuTili = kayttajanSometilit.find(t => t.id === tiliId);

            if (!valittuTili || !valittuTili.custom_brand_prompt) {
                alert(solonePostSanasto().alertBrandPromptPuuttuu);
                const profSelect = document.getElementById('profiili-' + id);
                if (profSelect) profSelect.value = 'Yleinen';
                uusiProfiili = 'Yleinen';
            }
        }

        const db = haeSupabaseAsiakas();
        try {
            const response=soloneJaettuKohde(document.getElementById('card-'+id)?.dataset.aiSometili)?await soloneJaetunKortinPyynto(id,'update',{profiili:uusiProfiili}):await fetch(db.url + '/rest/v1/somepostaukset?id=eq.' + id, {
                method: 'PATCH',headers:{'apikey':db.key,'Authorization':'Bearer '+localStorage.getItem('supabase_token'),'Content-Type':'application/json','Prefer':'return=minimal'},
                body:JSON.stringify({julkaisuprofiili:uusiProfiili,profile_id:uusiProfiili})
            });
            if(!response.ok)throw new Error('HTTP '+response.status);
        } catch (e) {
            console.error("Profiilin tallennus epäonnistui:", e);
        }
    }

    async function paivitaSometiliKantaan(id, uusiTiliId) {
        if(!soloneOnDemoAiKiintio()){
            const card=document.getElementById('card-'+id),channel=document.getElementById('alusta-'+id),select=document.getElementById('sometili-'+id);
            if(!card||!channel||!select||select.disabled)return;
            const oldAccount=card.dataset.aiSometili,oldChannel=card.dataset.aiKanava;
            if(!await soloneTarkistaLiveAi(oldAccount,id)){select.value=oldAccount;return;}
            const restore=()=>{select.value=oldAccount;soloneSuodataKanavat(channel,k=>soloneLiveKanavaSallittu(oldAccount,k,'publish'));if(Array.from(channel.options).some(o=>o.value===oldChannel&&!o.disabled))channel.value=oldChannel;};
            soloneSuodataKanavat(channel,k=>soloneLiveKanavaSallittu(uusiTiliId,k,'publish'));
            if(!channel.value){restore();naytaJulkaisunIlmoitus(id,solonePostSanasto().liveChannelUnavailable,'error');return;}
            if(soloneWebCodes[channel.value]){restore();return;}
            const nextChannel=channel.value,db=haeSupabaseAsiakas();
            select.disabled=true;channel.disabled=true;
            try{
                const response=await fetch(db.url+'/functions/v1/make-proxy-v2',{method:'POST',headers:{apikey:db.key,Authorization:'Bearer '+localStorage.getItem('supabase_token'),'Content-Type':'application/json'},body:JSON.stringify({action:'set-target',id,sometili_id:uusiTiliId,target_channel:nextChannel})});
                if(!response.ok)throw new Error('HTTP '+response.status);
                card.dataset.aiSometili=String(uusiTiliId);card.dataset.aiKanava=nextChannel;
                if(soloneWebScope(oldAccount)?.active||soloneWebScope(uusiTiliId)?.active)void haeValvomonTiedot(true);
                naytaJulkaisunIlmoitus(id,solonePostSanasto().notifPageUpdated);
                soloneLiveKortinKiintio(card,id);
            }catch(e){restore();naytaJulkaisunIlmoitus(id,solonePostSanasto().actionErrorPrefix+e.message,'error');}
            finally{select.disabled=Boolean(select.dataset.liveQuotaBlocked);channel.disabled=Boolean(channel.dataset.liveQuotaBlocked);}
            return;
        }
        const db = haeSupabaseAsiakas();
        const valittuTili = kayttajanSometilit.find(function(t) { return t.id === uusiTiliId; });
        const sivunNimi = valittuTili ? valittuTili.sivun_nimi : null;

        try {
            await fetch(db.url + '/rest/v1/somepostaukset?id=eq.' + id, {
                method: 'PATCH',
                headers: {
                    'apikey': db.key,
                    'Authorization': 'Bearer ' + localStorage.getItem('supabase_token'),
                    'Content-Type': 'application/json',
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify({
                    sometili_id: uusiTiliId || null,
                    sivun_nimi: sivunNimi
                })
            });
            naytaJulkaisunIlmoitus(id, solonePostSanasto().notifPageUpdated);
        } catch (e) {
            console.error("Sometilin tallennus epäonnistui:", e);
        }
    }

    async function palautaEnsimmainenVersio(id) {
        if(!soloneOnDemoAiKiintio()&&!await soloneTarkistaLiveAi(document.getElementById('card-'+id)?.dataset.aiSometili,id))return;
        if (!confirm(solonePostSanasto().confirmPalautaVersio)) {
            return;
        }

        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');

        try {
            const res = await fetch(db.url + '/rest/v1/somepostaukset?id=eq.' + id + '&select=alkuperainen_ai_teksti', {
                method: 'GET',
                headers: {
                    'apikey': db.key,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json'
                }
            });
            const data = await res.json();
            const haettuTeksti = data && data[0] ? data[0].alkuperainen_ai_teksti : null;

            if (!haettuTeksti) {
                naytaJulkaisunIlmoitus(id, solonePostSanasto().restoreVersionMissing, 'error');
                return;
            }

            const updateRes = soloneJaettuKohde(document.getElementById('card-'+id)?.dataset.aiSometili)?await soloneJaetunKortinPyynto(id,'update',{julkaisuteksti:haettuTeksti}):await fetch(db.url + '/rest/v1/somepostaukset?id=eq.' + id, {method:'PATCH',headers:{'apikey':db.key,'Authorization':'Bearer '+token,'Content-Type':'application/json','Prefer':'return=minimal'},body:JSON.stringify({julkaisuteksti:haettuTeksti})});

            if (!updateRes.ok) {
                throw new Error("Tallennus tietokantaan epäonnistui.");
            }

            const tekstikentta = document.getElementById('teksti-' + id);
            if (tekstikentta) {
                tekstikentta.value = haettuTeksti;
            }

            naytaJulkaisunIlmoitus(id, solonePostSanasto().notifVersionRestored, 'success');

        } catch (err) {
            console.error("Virhe palautuksessa:", err);
            naytaJulkaisunIlmoitus(id, solonePostSanasto().restoreVersionErrorPrefix + err.message, 'error');
        }
    }
    // K14 v1.1: same existing dropdowns and normal workspace; no separate list/dialog.
    const soloneWebCodes={WEB:['website'],FB_WEB:['website','facebook'],IG_WEB:['website','instagram'],FB_IG_WEB:['website','facebook','instagram']};
    const soloneManagedSocial={FB:['facebook'],IG:['instagram'],FB_IG:['facebook','instagram'],LI:['linkedin']};
    const soloneWebChannelKeys={WEB:'webOnly',FB_WEB:'webFb',IG_WEB:'webIg',FB_IG_WEB:'webFbIg'};
    const soloneWebScopes=new Map(),soloneWebEdits=new Map(),soloneWebNotices=new Map();
    let soloneWebContext='',soloneWebRefreshSerial=0;
    function soloneWebLive(){return document.documentElement.dataset.soloneEnv==='live'&&!soloneOnDemoAiKiintio();}
    function soloneWebT(key){return (tekstit[localStorage.getItem('solone_kieli')]||tekstit.fi)[key]||tekstit.fi[key]||key;}
    function soloneWebEl(tag,text,attrs={}){const e=document.createElement(tag);if(text!==undefined&&text!==null)e.textContent=String(text);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;}
    function soloneWebButton(key,fn,primary=false){const b=soloneWebEl('button',soloneWebT(key),{type:'button',class:primary?'btn-hyvaksy':'btn-testi','data-i18n':key});b.addEventListener('click',fn);return b;}
    function soloneWebField(parent,key,tag='textarea',attrs={}){const label=soloneWebEl('label',null,{class:'field-label'});label.append(soloneWebEl('span',soloneWebT(key),{'data-i18n':key}));const field=soloneWebEl(tag,null,{class:tag==='textarea'?'teksti-alue':'valinta-kentta',...attrs});label.append(field);parent.append(label);return field;}
    function soloneWebToday(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
    function soloneWebEmpty(){return Object.fromEntries(['fi','en','sv'].map(k=>[k,{title:'',category:'',summary:'',alt:'',body:[]}]));}
    function soloneWebScopeKey(){return JSON.stringify([localStorage.getItem('supabase_token'),soloneTyokontekstiVersio]);}
    function soloneWebClose(){soloneWebScopes.clear();soloneWebEdits.clear();soloneWebNotices.clear();soloneWebContext='';++soloneWebRefreshSerial;}
    function soloneWebScope(id){return soloneWebLive()&&soloneWebContext===soloneWebScopeKey()?soloneWebScopes.get(String(id)):null;}
    function soloneWebAllowed(id,code,right='draft'){const scope=soloneWebScope(id);return !!scope?.active&&!!soloneWebCodes[code]&&soloneWebCodes[code].every(c=>(scope[right==='publish'?'publish_channels':'draft_channels']||[]).includes(c));}
    function soloneManagedAllowed(id,code,right='draft'){const scope=soloneWebScope(id);if(soloneWebCodes[code])return soloneWebAllowed(id,code,right);return !!scope?.active&&!!soloneManagedSocial[code]&&soloneManagedSocial[code].every(c=>(scope[right==='publish'?'publish_channels':'draft_channels']||[]).includes(c))&&soloneLiveKanavaSallittu(id,code,right);}
    async function soloneWebCall(account,action,payload={},token=localStorage.getItem('supabase_token'),context=soloneTyokontekstiVersio){
        if(!soloneWebLive()||!token||token!==localStorage.getItem('supabase_token')||context!==soloneTyokontekstiVersio)throw Error('WEB_FORBIDDEN');
        const db=haeSupabaseAsiakas();
        const res=await fetch(db.url+'/functions/v1/make-proxy-v2',{method:'POST',headers:{apikey:db.key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action:'website-'+action,sometili_id:account,...payload})});
        const data=await res.json().catch(()=>null);
        if(token!==localStorage.getItem('supabase_token')||context!==soloneTyokontekstiVersio)throw Error('WEB_FORBIDDEN');
        if(!res.ok||!data){const err=Error(data?.error||'WEB_UNCONFIRMED');err.status=res.status;err.id=data?.id;throw err;}return data;
    }
    function soloneWebError(e){const code=String(e?.message||'');return /^WEB_[A-Z_]+$|^LIVE_AI_[A-Z_]+$/.test(code)&&tekstit.fi[code]?soloneWebT(code):soloneWebT('WEB_UNCONFIRMED');}
    async function soloneWebRefresh(){
        if(!soloneWebLive()||!localStorage.getItem('supabase_token'))return [];
        const context=soloneWebScopeKey(),serial=++soloneWebRefreshSerial,ids=new Set();
        if(soloneWebContext!==context){soloneWebScopes.clear();soloneWebEdits.clear();soloneWebNotices.clear();soloneWebContext=context;}
        // Existing account visibility is authoritative for social channels. Only add WEB candidates.
        for(const t of kayttajanSometilit)if(t.website_active===true||t.website_target_id||t.website_url)ids.add(String(t.id));
        for(const ctx of window.soloneTyoskentelyAsiakkuudet?.()||[])for(const c of ctx.channels||[])if(c.kanava==='website'&&(c.saa_luonnostella||c.saa_julkaista)&&kayttajanSometilit.some(t=>String(t.id)===String(c.sometili_id)))ids.add(String(c.sometili_id));
        for(const id of soloneWebScopes.keys())if(kayttajanSometilit.some(t=>String(t.id)===id))ids.add(id);
        const results=await Promise.all([...ids].map(async id=>{try{return [id,await soloneWebCall(id,'list')];}catch(e){return [id,{error:e}];}}));
        if(serial!==soloneWebRefreshSerial||context!==soloneWebScopeKey())return [...soloneWebScopes.values()].flatMap(s=>s.posts||[]);
        const next=new Map();
        for(const [id,d] of results){
            if(d.error){const previous=soloneWebScopes.get(id);if(previous?.posts?.length&&![401,403,404].includes(d.error.status))next.set(id,{...previous,active:false,draft_channels:[],publish_channels:[],stale:true});continue;}
            if(!Array.isArray(d.posts))continue;
            next.set(id,d);
        }
        soloneWebScopes.clear();for(const [id,d] of next)soloneWebScopes.set(id,d);
        return [...next.values()].flatMap(d=>d.posts.map(p=>({...p,k14Web:true,k14Stale:!!d.stale})));
    }
    function soloneWebAppendOptions(select,id,right='draft'){
        if(!select)return;
        const wanted=select.value;
        for(const opt of [...select.options])if(opt.dataset.k14Web)opt.remove();
        for(const [code,key] of Object.entries(soloneWebChannelKeys))if(soloneWebAllowed(id,code,right))select.append(soloneWebEl('option',soloneWebT(key),{value:code,'data-i18n':key,'data-k14-web':'1'}));
        if([...select.options].some(o=>o.value===wanted&&!o.disabled))select.value=wanted;
    }
    function soloneWebExpected(p){return {id:p.id,version:p.website_content.version,expected_social:p.julkaisuteksti||'',expected_image:p.kuva_url||'',expected_channel:p.target_channel};}
    async function soloneWebImage64(file){const blob=await optimoiKuva(file);if(!blob||blob.type!=='image/jpeg'||blob.size>4800000)throw Error('WEB_INVALID');return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('WEB_INVALID'));reader.readAsDataURL(blob);});}
    async function soloneWebNewDraft({account,channel,raw,profile,language,file,clone,ai,onCreated,progress}){
        const token=localStorage.getItem('supabase_token'),context=soloneTyokontekstiVersio,call=(a,p)=>soloneWebCall(account,a,p,token,context);
        if(!soloneWebAllowed(account,channel)||!raw.trim())throw Error('WEB_INVALID');
        if(!file&&clone){const prefix=haeSupabaseAsiakas().url.replace(/\/$/,'')+'/storage/v1/object/public/somekuvat/';if(!clone.startsWith(prefix))throw Error('WEB_INVALID');const r=await fetch(clone,{redirect:'error'});if(!r.ok)throw Error('WEB_IMAGE_FAILED');file=new File([await r.blob()],'clone.jpg');}
        if(!file)throw Error('WEB_INCOMPLETE');
        const image_b64=await soloneWebImage64(file);if(document.getElementById('uusi-sometili-valinta')?.value!==account||document.getElementById('uusi-kanava')?.value!==channel)throw Error('WEB_CONFLICT');
        const social=ai?'':(channel==='WEB'?'':raw),created=await call('create',{channel,raw_text:raw,profile,language,date:soloneWebToday(),illustration:false,translations:soloneWebEmpty(),social_text:social,image_b64});
        if(!created.id||!created.version||!created.image_url)throw Error('WEB_UNCONFIRMED');
        onCreated(created.id);
        let expected={id:created.id,version:created.version,expected_social:social,expected_image:created.image_url,expected_channel:channel};
        if(ai){
            progress('webAiLoading');const formatted=await call('ai-format',expected);expected.version=formatted.version;
            if(channel!=='WEB'){progress('k14SocialLoading');await call('social-format',expected);}
        }
        return created.id;
    }
    function soloneWebStatus(p){
        if(p.status==='hylatty')return soloneWebT('historiaHylatty');
        if(p.status==='odotetaan')return soloneWebT(p.approved?'webApproved':'webDraft');
        if(p.status==='kasittelyssa')return soloneWebT('postProcessing');
        if(p.status==='hyvaksytty'&&p.ajastettu_aika)return soloneWebT('webScheduled')+' – '+new Date(p.ajastettu_aika).toLocaleString(document.documentElement.lang||'fi');
        return soloneWebT(({julkaistaan:'webPublishing',julkaistu:'webPublished',virhe:'webPublishFailed',hyvaksytty:'webPublishing'})[p.status]||'webPublishUnconfirmed');
    }
    function soloneWebResults(root,p){
        if(p.channel_results===null){root.append(soloneWebEl('p',soloneWebT('webResultsUnavailable')));return;}
        const names={facebook:'Facebook',instagram:'Instagram',linkedin:'LinkedIn',website:soloneWebT('webChannelWebsite')},states={pending:'webChannelPending',published:'webChannelPublished',failed:'webChannelFailed',unknown:'webChannelUnknown'};
        // Channel results describe the original publication event, never subsequent story management.
        const rows=soloneWebEl('div',null,{class:'k14-channel-results'});
        for(const channel of Object.keys(names))for(const r of p.channel_results||[])if(r.channel===channel&&states[r.state])rows.append(soloneWebEl('p',names[channel]+': '+soloneWebT(states[r.state])));
        if(rows.childElementCount)root.append(rows);
    }
    function soloneStoryPublished(p){return !!p&&['julkaistu','virhe'].includes(p.status)&&(p.channel_results||[]).some(r=>r.channel==='website'&&r.state==='published'&&/^solone-[0-9a-f]{40}$/.test(r.remote_id||''))&&!!p.story_management?.version;}
    function soloneStoryInfo(root,p){
        if(!soloneStoryPublished(p))return;
        const m=p.story_management,r=p.channel_results.find(x=>x.channel==='website'&&x.state==='published');
        if(m.deleted||m.pending)root.append(soloneWebEl('p',soloneWebT(m.deleted?'webStoryRemoved':'webStoryPending')));
        if(!m.deleted&&!m.pending)root.append(soloneWebEl('a',soloneWebT('webStoryOpen'),{href:'https://road.solone.fi/#'+r.remote_id,target:'_blank',rel:'noopener noreferrer'}));
    }
    function soloneWebEscape(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
    function soloneWebCard(p){
        const id=String(p.id),account=String(p.sometili_id),scope=soloneWebScope(account),active=!!scope?.active&&!p.k14Stale;
        const draft=active&&p.status==='odotetaan'&&soloneManagedAllowed(account,p.target_channel),story=soloneStoryPublished(p),manage=active&&story&&!p.story_management.deleted&&(scope.publish_channels||[]).includes('website');
        const content=(story?p.story_management:p.website_content)||{},version=content.version;
        // Reuse the exact original ordinary card markup, button groups and styles. No separate WEB card layout.
        const safe={...p,raw_text:soloneWebEscape(p.raw_text),tarkastusteksti:soloneWebEscape(p.tarkastusteksti),sivun_nimi:soloneWebEscape(p.sivun_nimi||scope?.name),asiakastunnus:soloneWebEscape(p.asiakastunnus),k14_laatija_sahkoposti:soloneWebEscape(p.k14_laatija_sahkoposti),julkaissut_kayttaja:soloneWebEscape(p.julkaissut_kayttaja),virhe_viesti:soloneWebEscape(p.virhe_viesti)};
        try{const u=new URL(p.kuva_url);if(u.protocol!=='https:')throw Error('image');safe.kuva_url=soloneWebEscape(u.href);}catch{safe.kuva_url='';}
        const card=luoKorttiHtml(safe,!draft,true);card.dataset.k14Version=version||'missing';
        // Remove every legacy inline mutation handler from WEB rows; ordinary card handlers are unchanged.
        const legacyButtons=[...card.querySelectorAll('button[onclick]')];
        const oldAction=prefix=>legacyButtons.find(b=>(b.getAttribute('onclick')||'').startsWith(prefix));
        const formatBtn=oldAction('muotoileAIlla'),ownBtn=oldAction('kaytaOmaaTekstia'),restoreBtn=oldAction('palautaEnsimmainenVersio'),reviewBtn=oldAction('paivitaTarkastuksenPohjalta');
        const schedule=card.querySelector('.btn-hyvaksy'),publish=card.querySelector('.btn-pika'),reject=card.querySelector('.btn-hylkaa');
        for(const b of [ownBtn,restoreBtn])if(b)b.setAttribute('data-live-ai','');
        for(const el of card.querySelectorAll('[onclick],[onchange],[oninput]')){el.removeAttribute('onclick');el.removeAttribute('onchange');el.removeAttribute('oninput');}
        // Correct WEB status, including inactive drafts and unknown publication results.
        const oldBadge=card.querySelector('.tilamerkinta');if(oldBadge&&['kasittelyssa','julkaistaan'].includes(p.status)){}else if(oldBadge)oldBadge.textContent=soloneWebStatus(p);else card.prepend(soloneWebEl('div',soloneWebStatus(p),{class:'tilamerkinta'}));
        const resultArea=soloneWebEl('div');soloneWebResults(resultArea,p);soloneStoryInfo(resultArea,p);card.insertBefore(resultArea,card.querySelector('.meta-info')||card.firstChild);
        if(!active)resultArea.append(soloneWebEl('p',soloneWebT(p.k14Stale?'WEB_UNCONFIRMED':'WEB_INACTIVE'),{role:'status'}));
        if(['kasittelyssa','julkaistaan'].includes(p.status)){
            const existing=soloneJulkaisunIlmoitukset.get(id);
            if(existing){const n=soloneWebEl('div',existing.viesti,{id:'julkaisu-ilmoitus-'+id,class:'ilmoitus '+existing.tyyppi,role:'status','aria-live':'polite',style:'display:block;'});card.append(n);}
            const w=soloneWebNotices.get(id);if(w)card.append(soloneWebEl('div',w.text,{id:'verkkosisalto-ilmoitus-'+id,class:'ilmoitus '+w.type,role:'status','aria-live':'polite',style:'display:block;'}));
            return card;
        }
        const fields={},mark=(el,key)=>{fields[key]=el;el.dataset.k14Field=key;return el;};
        const raw=mark(card.querySelector('#raw-teksti-'+id),'raw');raw.value=p.raw_text||'';
        const social=mark(card.querySelector('#teksti-'+id),'social');social.value=p.julkaisuteksti||'';
        const profile=mark(card.querySelector('#profiili-'+id)||soloneWebEl('input',null,{value:p.julkaisuprofiili||'Yleinen'}),'profile');
        // The normal target language belongs to Uusi luonnos/Pika and is retained on this card, not replaced by WEB language tabs.
        const language=mark(soloneWebEl('input',null,{type:'hidden',value:p.kohdekieli||'Suomi'}),'language');card.append(language);
        const review=mark(card.querySelector('#tarkastus-'+id)||soloneWebEl('textarea'),'review');review.value=p.tarkastusteksti||'';
        const channel=mark(card.querySelector('#alusta-'+id)||soloneWebEl('select'),'channel');
        const target=card.querySelector('#sometili-'+id);
        if(target){target.value=account;target.disabled=true;target.title=soloneWebT('k14FixedTarget');}
        if(draft){soloneWebAppendOptions(channel,account);soloneSuodataKanavat(channel,k=>soloneManagedAllowed(account,k));}
        if(![...channel.options].some(o=>o.value===p.target_channel))channel.append(soloneWebEl('option',soloneWebT(soloneWebChannelKeys[p.target_channel]||'webChannelWebsite'),{value:p.target_channel}));channel.value=p.target_channel;
        const socialLabel=social.previousElementSibling,sourceActions=formatBtn?.parentElement,reviewWrap=card.contains(review)?review.parentElement:null;
        const webWrap=soloneWebEl('section',null,{style:'border-top:1px solid var(--border-color);padding-top:12px;margin:6px 0 18px;'});
        webWrap.append(soloneWebEl('h3',soloneWebT('k14WebContent')));
        // Exact position approved in the preview: after publication/review text and before the original target/schedule grid.
        const targetGrid=channel.closest('.grid-valinnat');if(targetGrid)card.insertBefore(webWrap,targetGrid);else card.append(webWrap);
        const date=mark(soloneWebField(webWrap,'webDate','input',{type:'date'}),'date');date.value=content.date||soloneWebToday();
        const illustration=mark(soloneWebField(webWrap,'webIllustration','input',{type:'checkbox'}),'illustration');illustration.checked=content.illustration===true;
        const tabs=soloneWebEl('div',null,{role:'tablist',class:'nappi-ryhma'});webWrap.append(tabs);const groups={},inputs={};
        for(const k of ['fi','en','sv']){
            const group=soloneWebEl('div',null,{id:'k14-'+id+'-'+k,role:'tabpanel'});groups[k]=group;webWrap.append(group);inputs[k]={};
            const t=content.translations?.[k]||{};
            const extra=soloneWebEl('details');extra.append(soloneWebEl('summary',soloneWebT('k14More')));
            for(const [f,key,rows,max] of [['title','webTitle',2,500],['summary','webSummary',3,3000],['body','webBody',7,150000],['category','webCategory',1,500],['alt','webAlt',2,500]]){
                const el=mark(soloneWebField(['category','alt'].includes(f)?extra:group,key,'textarea',{rows,maxlength:max}),k+'_'+f);el.value=f==='body'?(t.body||[]).join('\n\n'):(t[f]||'');inputs[k][f]=el;
            }group.append(extra);
        }
        let lang=['fi','en','sv'].includes(document.documentElement.lang)?document.documentElement.lang:'fi';
        function selectLang(k){lang=k;for(const [name,g] of Object.entries(groups))g.hidden=name!==k;for(const b of tabs.children)b.setAttribute('aria-selected',String(b.dataset.lang===k));}
        for(const k of ['fi','en','sv']){const b=soloneWebEl('button',({fi:'Suomi',en:'English',sv:'Svenska'})[k],{type:'button',class:'btn-testi',role:'tab','aria-controls':'k14-'+id+'-'+k,'data-lang':k});b.onclick=()=>selectLang(k);tabs.append(b);}selectLang(lang);
        const webNotice=soloneWebEl('div',null,{id:'verkkosisalto-ilmoitus-'+id,role:'status','aria-live':'polite',class:'ilmoitus',style:'display:none;'});webWrap.append(webNotice);
        const buttons=soloneWebEl('div',null,{class:'nappi-ryhma',style:'flex-wrap:wrap;'});if(!draft)webWrap.append(buttons);
        const notice=card.querySelector('#julkaisu-ilmoitus-'+id);
        const bottomNotice=card.querySelector('#julkaisu-toiminto-'+id);
        // Existing notice boxes, class names and feedback lifecycle are not replaced.
        const existingNotice=soloneJulkaisunIlmoitukset.get(id);
        if(existingNotice&&notice){notice.textContent=existingNotice.viesti;notice.className='ilmoitus '+existingNotice.tyyppi;notice.style.display='block';}
        function tell(key,error=false,where='web',progress=false){
            const text=tekstit.fi[key]?soloneWebT(key):key,type=error?'error':progress?'info':'success';
            if(where==='social'&&notice){naytaJulkaisunIlmoitus(id,text,type);return;}
            if(where==='bottom'&&bottomNotice){soloneNaytaJulkaisuPalaute(id,soloneJulkaisuKonteksti(),key,type);return;}
            // Additional WEB-only notice. No overwrite of social or publication notices.
            webNotice.textContent=text;webNotice.className='ilmoitus '+type;webNotice.style.display='block';soloneWebNotices.set(id,{text,type});
        }
        const previousNotice=soloneWebNotices.get(id);if(previousNotice){webNotice.textContent=previousNotice.text;webNotice.className='ilmoitus '+previousNotice.type;webNotice.style.display='block';}
        function snapshot(){return Object.fromEntries(Object.entries(fields).map(([k,el])=>[k,el.type==='checkbox'?el.checked:el.value]));}
        const profileHome=draft?profile.parentElement:null,profileGrid=profileHome?.parentElement;
        const webActions=draft?soloneWebEl('div',null,{class:'nappi-ryhma'}):null;
        function updateVisibility(){
            const webOnly=channel.value==='WEB';social.hidden=webOnly;if(socialLabel)socialLabel.hidden=webOnly;if(sourceActions)sourceActions.hidden=webOnly;if(reviewWrap)reviewWrap.hidden=webOnly;if(notice)notice.hidden=webOnly;webWrap.hidden=!soloneWebCodes[channel.value];
            if(profileHome&&profileGrid&&webActions){
                // Move the existing field (not a copy), only for a WEB-only draft.
                if(webOnly&&profileHome.parentElement!==webActions)webActions.prepend(profileHome);
                if(!webOnly&&profileHome.parentElement!==profileGrid)profileGrid.prepend(profileHome);
                profileGrid.hidden=webOnly;
                webActions.classList.toggle('k14-web-only-profile',webOnly);
            }
        }
        const saved=soloneWebEdits.get(id);
        if(saved&&saved.version===version&&(draft||manage)){for(const [k,v] of Object.entries(saved.values))if(fields[k]){if(fields[k].type==='checkbox')fields[k].checked=v;else fields[k].value=v;}selectLang(saved.lang||lang);}
        else if(saved&&saved.version!==version){tell('WEB_CONFLICT',true,'bottom');}
        updateVisibility();
        function remember(){if(draft||manage)soloneWebEdits.set(id,{version,values:snapshot(),lang});updateVisibility();}
        for(const el of Object.values(fields)){el.addEventListener('input',remember);el.addEventListener('change',remember);}
        for(const tab of tabs.children)tab.addEventListener('click',remember);
        function collect(){return {channel:channel.value,date:date.value,illustration:illustration.checked,raw_text:raw.value,profile:profile.value,language:language.value,social_text:social.value,review_text:review.value,translations:Object.fromEntries(Object.entries(inputs).map(([k,x])=>[k,{title:x.title.value,category:x.category.value,summary:x.summary.value,alt:x.alt.value,body:x.body.value.split(/\n+/).map(v=>v.trim()).filter(Boolean)}]))};}
        let running=false;
        async function run(task,where='web',aiKind=null){if(running||soloneJulkaisuKaynnissa.has(id))return;running=true;soloneJulkaisuKaynnissa.add(id);++soloneJulkaisuMuutosVersio;const controls=[...card.querySelectorAll('button,input,textarea,select')].map(e=>[e,e.disabled]);for(const [e] of controls)e.disabled=true;
            const token=localStorage.getItem('supabase_token'),context=soloneTyokontekstiVersio,call=(a,data)=>soloneWebCall(account,a,data,token,context);
            if(aiKind)soloneUiCardAi(card,aiKind,true,'k14UiAiPrepare');
            try{await task(call);soloneWebEdits.delete(id);}catch(e){tell(soloneWebError(e),true,where);}finally{if(aiKind)soloneUiCardAi(card,aiKind,false);running=false;soloneJulkaisuKaynnissa.delete(id);++soloneJulkaisuMuutosVersio;for(const [e,disabled] of controls)e.disabled=disabled||e.dataset.liveQuotaBlocked==='true';if(token===localStorage.getItem('supabase_token')&&context===soloneTyokontekstiVersio)await haeValvomonTiedot(true);}}
        const expected=soloneWebExpected(p);
        async function save(call){const data=collect();if(!soloneManagedAllowed(account,data.channel))throw Error('WEB_FORBIDDEN');const r=await call('save',{...data,...expected});soloneWebEdits.delete(id);return {...expected,version:r.version,expected_social:data.social_text,expected_channel:data.channel};}
        function containsWebContent(){const c=collect();return c.illustration||Object.values(c.translations).some(t=>t.title.trim()||t.summary.trim()||t.category.trim()||t.alt.trim()||t.body.length);}
        if(draft){
            const reformat=async(call,mode)=>{if(channel.value==='WEB'||!soloneManagedAllowed(account,channel.value))throw Error('WEB_INVALID');if(!await soloneTarkistaLiveAi(account,id))throw Error('LIVE_AI_QUOTA_BLOCKED');if(mode==='review'&&!review.value.trim())throw Error('WEB_INCOMPLETE');const e=await save(call);tell('formattingInProgress',false,'social',true);soloneUiCardAi(card,mode==='review'?'review':'format',true,'k14UiAiDetail');await call('social-format',{...e,mode});tell('notifFormatSent',false,'social');};
            if(formatBtn)formatBtn.onclick=()=>void run(call=>reformat(call,p.alkuperainen_ai_teksti?'format':'new'),'social','format');
            if(ownBtn)ownBtn.onclick=()=>void run(async call=>{if(!raw.value.trim())throw Error('WEB_INCOMPLETE');if(!await soloneTarkistaLiveAi(account,id))throw Error('LIVE_AI_QUOTA_BLOCKED');social.value=raw.value;remember();await save(call);tell('notifTextCopied',false,'social');},'social');
            if(restoreBtn)restoreBtn.onclick=()=>{if(confirm(soloneWebT('confirmPalautaVersio')))void run(async call=>{if(!await soloneTarkistaLiveAi(account,id))throw Error('LIVE_AI_QUOTA_BLOCKED');if(!p.alkuperainen_ai_teksti)throw Error('restoreVersionMissing');social.value=p.alkuperainen_ai_teksti;remember();await save(call);tell('notifVersionRestored',false,'social');},'social');};
            if(reviewBtn)reviewBtn.onclick=()=>void run(call=>reformat(call,'review'),'social','review');
            // One WEB-only reformat button under the WEB text, not in either original three-button group.
            const webAi=soloneWebButton('webAiFormat',()=>void run(async call=>{const quota=await soloneHaeLiveKiintio(account,true);if(quota.trial&&quota.exhausted)throw Error('LIVE_AI_QUOTA_BLOCKED');const e=await save(call);tell('webAiLoading',false,'web',true);soloneUiCardAi(card,'web',true,'webAiLoading');await call('ai-format',e);tell('webAiReady');},'web','web'));webAi.className='btn-reformat';webAi.setAttribute('data-live-ai','');webActions.append(webAi);webWrap.append(webActions);
            const scheduleAt=card.querySelector('#ajastus-'+id);scheduleAt.oninput=scheduleAt.onchange=()=>muistaAjastusValinta(id,scheduleAt.value);
            const send=async(call,scheduled)=>{const c=collect();
                if(!soloneManagedAllowed(account,c.channel,'publish'))throw Error('WEB_FORBIDDEN');
                if((soloneWebCodes[c.channel]&&(!c.date||Object.values(c.translations).some(t=>!t.title.trim()||!t.summary.trim()||!t.category.trim()||!t.alt.trim()||!t.body.length)))||(c.channel!=='WEB'&&!c.social_text.trim())){for(const el of Object.values(fields))if(!el.value&&el.type!=='checkbox'&&!el.hidden)el.setAttribute('aria-invalid','true');throw Error('WEB_INCOMPLETE');}
                if(scheduled&&c.channel==='LI')throw Error('WEB_SCHEDULE_INVALID');
                let at=null;if(scheduled){const d=new Date(scheduleAt.value);if(!scheduleAt.value||!Number.isFinite(d.getTime())||d.getTime()<=Date.now()||soloneScheduleLocal(d)!==scheduleAt.value)throw Error('WEB_SCHEDULE_INVALID');at=d.toISOString();}
                const ctx=soloneJulkaisuKonteksti();if(!scheduled)soloneUiStartPublish(id,ctx);soloneNaytaJulkaisuPalaute(id,ctx,'publishSaving');const e=await save(call);await call('approve',e);await call(scheduled?'schedule':'publish',{...e,...(scheduled?{scheduled_at:at}:{})});soloneAjastusValinnat.delete(id);soloneNaytaJulkaisuPalaute(id,ctx,scheduled?'publishScheduled':'publishRequested',scheduled?'success':'info',!scheduled);if(scheduled)vaihdaValvomoNakyma('ajastetut');};
            schedule.onclick=()=>void run(call=>send(call,true),'bottom');publish.onclick=()=>void run(call=>send(call,false),'bottom');
            reject.onclick=()=>void run(async call=>{const e=await save(call);await call('reject',e);soloneNaytaJulkaisuPalaute(id,soloneJulkaisuKonteksti(),'notifRejected','info');},'bottom');
            const update=()=>{const allowed=soloneManagedAllowed(account,channel.value,'publish');schedule.disabled=publish.disabled=!allowed;reject.disabled=!soloneManagedAllowed(account,p.target_channel,'publish');};channel.addEventListener('change',update);update();
            // No separate save/delete/approval row; edits are saved automatically on AI, rejection, approval or dispatch.
            soloneLiveKortinKiintio(card,id);
        }else for(const el of Object.values(fields))el.disabled=true;
        if(manage){
            if(p.story_management.pending)buttons.append(soloneWebButton('webStoryResume',()=>{if(confirm(soloneWebT('webStoryResumeConfirm')))void run(async call=>{await call('story-resume',{id,version,operation_id:p.story_management.pending.id});tell('webStoryConfirmed');});}));
            else {for(const [k,el] of Object.entries(fields))if(k==='date'||k==='illustration'||/^(fi|en|sv)_/.test(k))el.disabled=false;
                buttons.append(soloneWebButton('webStoryUpdate',()=>{if(confirm(soloneWebT('webStoryUpdateConfirm')))void run(async call=>{const {date,illustration,translations}=collect();await call('story-update',{id,version,date,illustration,translations});tell('webStoryUpdated');});},true),soloneWebButton('webStoryDelete',()=>{if(confirm(soloneWebT('webStoryDeleteConfirm')))void run(async call=>{await call('story-delete',{id,version});tell('webStoryRemoved');});}));}
        }
        if(active&&p.status==='hyvaksytty'&&p.ajastettu_aika&&soloneManagedAllowed(account,p.target_channel,'publish'))card.append(soloneScheduleControls(p,(op,at)=>soloneSocialManageSchedule(p,op,at)));
        if(!['odotetaan','kasittelyssa','hyvaksytty','julkaistaan'].includes(p.status)){const clone=soloneWebButton('btnKloonaa',()=>void kloonaaVanhaJulkaisu(p.raw_text,p.julkaisuprofiili,p.target_channel,p.kuva_url));clone.className='btn-pika';clone.style.cssText='background-color:#0284c7;width:100%;margin-top:12px;';card.append(clone);}
        return card;
    }
    // The existing ordinary card dropdown gets WEB choices only for this account.
    // Conversion is triggered by selecting WEB, not a second list or separate add button.
    function soloneWebBindSocialCard(card,p){
        if(!soloneWebLive()||p.status!=='odotetaan'||!['FB','IG','FB_IG','FACEBOOK','INSTAGRAM','MOLEMMAT','LI','LINKEDIN','FB_IG_LI'].includes(p.target_channel||p.alusta))return;
        const select=card.querySelector('#alusta-'+p.id),account=String(p.sometili_id);
        if(!select||select.disabled)return;
        soloneWebAppendOptions(select,account,'publish');
        select.addEventListener('change',async()=>{
            const code=select.value;if(!soloneWebCodes[code])return;
            const id=String(p.id),token=localStorage.getItem('supabase_token'),context=soloneTyokontekstiVersio;
            if(card.dataset.aiSometili!==account||!soloneWebAllowed(account,code,'publish')||soloneAiMuotoiluOdottaa.has(id)||soloneJulkaisuKaynnissa.has(id)){select.value=p.target_channel;return;}
            soloneJulkaisuKaynnissa.add(id);++soloneJulkaisuMuutosVersio;
            const controls=[...card.querySelectorAll('button,input,textarea,select')].map(e=>[e,e.disabled]);for(const [e] of controls)e.disabled=true;
            try{await soloneWebCall(account,'convert',{id,channel:code,date:soloneWebToday(),illustration:false,translations:soloneWebEmpty(),source_text:p.julkaisuteksti||'',source_raw:p.raw_text||'',source_image:p.kuva_url||'',raw_text:card.querySelector('#raw-teksti-'+id)?.value||p.raw_text||'',social_text:card.querySelector('#teksti-'+id)?.value??p.julkaisuteksti??'',profile:card.querySelector('#profiili-'+id)?.value||p.julkaisuprofiili||'Yleinen',review_text:card.querySelector('#tarkastus-'+id)?.value??p.tarkastusteksti??'',language:card.dataset.kohdekieli||p.kohdekieli||'Suomi'},token,context);}
            catch(e){select.value=p.target_channel;naytaJulkaisunIlmoitus(id,soloneWebError(e),'error');}
            finally{soloneJulkaisuKaynnissa.delete(id);++soloneJulkaisuMuutosVersio;for(const [e,d] of controls)e.disabled=d;if(token===localStorage.getItem('supabase_token')&&context===soloneTyokontekstiVersio)await haeValvomonTiedot(true);}
        });
    }
