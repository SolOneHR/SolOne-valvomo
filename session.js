    async function suoritaKirjautuminen() {
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        const virheAlue = document.getElementById('login-virhe');
        const db = haeSupabaseAsiakas();

        try {
            const res = await fetch(db.url + '/auth/v1/token?grant_type=password', {
                method: 'POST',
                headers: {
                    'apikey': db.key,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email: email, password: password })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error_description || data.msg || "Kirjautuminen epäonnistui");

            localStorage.setItem('supabase_token', data.access_token);
            localStorage.setItem('supabase_refresh_token', data.refresh_token);
            localStorage.setItem('user_email', data.user.email);

            virheAlue.style.display = 'none';
            alustaNakyma();
        } catch (err) {
            virheAlue.textContent = err.message;
            virheAlue.style.display = 'block';
        }
    }

    async function lahetaSalasananPalautus() {
        const emailKentta = document.getElementById('login-email');
        const virheAlue = document.getElementById('login-virhe');
        const infoAlue = document.getElementById('login-info');
        const db = haeSupabaseAsiakas();

        virheAlue.style.display = 'none';
        infoAlue.style.display = 'none';

        let email = emailKentta.value.trim();
        if (!email) {
            email = prompt("Syötä sähköpostiosoitteesi salasanan palautusta varten:");
            if (!email) return;
            emailKentta.value = email;
        }

        try {
            const res = await fetch(db.url + '/auth/v1/recover', {
                method: 'POST',
                headers: {
                    'apikey': db.key,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email: email })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.msg || data.error_description || "Palautuslinkin lähetys epäonnistui");

            const palautusTekstit = {
                fi: 'Jos sähköpostiosoitteella on rekisteröity SolOne-tili, saat sähköpostiisi linkin salasanan vaihtamiseen. Tarkista tarvittaessa myös roskapostikansiosi.',
                en: 'If a SolOne account exists for this email address, you will receive a password reset link. Please also check your spam folder.',
                sv: 'Om det finns ett SolOne-konto registrerat med denna e-postadress får du en länk för att återställa ditt lösenord. Kontrollera även skräppostmappen.'
            };
            infoAlue.textContent = palautusTekstit[profiiliKieli(document.documentElement.lang, localStorage.getItem('solone_kieli'))];
            infoAlue.style.display = 'block';
        } catch (err) {
            virheAlue.textContent = "Virhe: " + err.message;
            virheAlue.style.display = 'block';
        }
    }

    async function tallennaUusiSalasana() {
        const uusiSalasana = document.getElementById('uusi-salasana-syotto').value;
        const virheAlue = document.getElementById('uusi-salasana-virhe');
        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');

        if (!uusiSalasana || uusiSalasana.length < 6) {
            virheAlue.textContent = "Salasanan tulee olla vähintään 6 merkkiä pitkä.";
            virheAlue.style.display = 'block';
            return;
        }

        try {
            const res = await fetch(db.url + '/auth/v1/user', {
                method: 'PUT',
                headers: {
                    'apikey': db.key,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ password: uusiSalasana })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.msg || data.error_description || "Salasanan päivitys epäonnistui");

            document.getElementById('uusi-salasana-ikkuna').style.display = 'none';
            window.location.hash = '';
            naytaIlmoitus('✓ Uusi salasana tallennettu onnistuneesti!', 'success');
            alustaNakyma();
        } catch (err) {
            virheAlue.textContent = "Virhe: " + err.message;
            virheAlue.style.display = 'block';
        }
    }

    function avaaSalasananVaihtoModaali() {
        document.getElementById('kirjautunut-uusi-salasana').value = '';
        const virheAlue = document.getElementById('kayttaja-salasana-virhe');
        if (virheAlue) virheAlue.style.display = 'none';
        document.getElementById('vaihda-salasana-modaali').style.display = 'flex';
    }

    function suljeSalasananVaihtoModaali() {
        document.getElementById('vaihda-salasana-modaali').style.display = 'none';
    }

    async function paivitaKirjautuneenSalasana() {
        const uusiSalasana = document.getElementById('kirjautunut-uusi-salasana').value;
        const virheAlue = document.getElementById('kayttaja-salasana-virhe');
        const db = haeSupabaseAsiakas();
        const token = localStorage.getItem('supabase_token');

        virheAlue.style.display = 'none';

        if (!uusiSalasana || uusiSalasana.length < 6) {
            virheAlue.textContent = "Salasanan tulee olla vähintään 6 merkkiä pitkä.";
            virheAlue.style.display = 'block';
            return;
        }

        try {
            const res = await fetch(db.url + '/auth/v1/user', {
                method: 'PUT',
                headers: {
                    'apikey': db.key,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ password: uusiSalasana })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.msg || data.error_description || "Päivitys epäonnistui");

            suljeSalasananVaihtoModaali();
            naytaIlmoitus('✓ Salasana vaihdettu onnistuneesti!', 'success');
        } catch (err) {
            virheAlue.textContent = "Virhe: " + err.message;
            virheAlue.style.display = 'block';
        }
    }

    // --- OMA PROFIILI & KÄYTTÄJÄN ASETUKSET ---
    const profiiliKentat = { etunimi: 'profiili-etunimi', sukunimi: 'profiili-sukunimi', puhelinnumero: 'profiili-puh', osoite: 'profiili-osoite', postinumero: 'profiili-postinumero', kaupunki: 'profiili-kaupunki' };
    const profiiliTekstit = {
        fi: { loading: 'Haetaan profiilitietoja…', loadError: 'Profiilitietoja ei voitu hakea. Sulje ikkuna ja yritä uudelleen.', saveError: 'Profiilitietojen tallennus epäonnistui. Yritä uudelleen.', saved: 'Profiilitiedot tallennettu.', saving: 'Tallennetaan…' },
        en: { loading: 'Loading profile…', loadError: 'Could not load your profile. Close the window and try again.', saveError: 'Could not save your profile. Please try again.', saved: 'Profile saved.', saving: 'Saving…' },
        sv: { loading: 'Hämtar profiluppgifter…', loadError: 'Det gick inte att hämta profiluppgifter. Stäng fönstret och försök igen.', saveError: 'Det gick inte att spara profilen. Försök igen.', saved: 'Profilen har sparats.', saving: 'Sparar…' }
    };
    const profiiliKieli = (...values) => values.find(v => ['fi','en','sv'].includes(v)) || 'fi';
    let profiiliLadattu = false, profiiliTallennus = false, profiiliHakuNro = 0, profiiliIstunto = null;
    function profiiliIlmoitus(key, error = false) {
        const el = document.getElementById('profiili-ilmoitus');
        el.textContent = key ? profiiliTekstit[profiiliKieli(document.documentElement.lang, localStorage.getItem('solone_kieli'))][key] : '';
        el.className = 'ilmoitus' + (error ? ' error' : '');
        el.style.display = key ? 'block' : 'none';
    }
    function profiiliLukitse(locked) {
        const modal = document.getElementById('profiili-modaali');
        modal.querySelectorAll('input:not(#profiili-email), select, [data-i18n="btnSaveProfile"], [data-profile-action]').forEach(el => el.disabled = locked);
    }
    async function avaaProfiiliModaali() {
        if (profiiliTallennus) return;
        const token = localStorage.getItem('supabase_token');
        if (!token) return;
        const db = haeSupabaseAsiakas();
        const haku = ++profiiliHakuNro;
        profiiliLadattu = false;
        profiiliIstunto = null;
        for (const id of Object.values(profiiliKentat)) document.getElementById(id).value = '';
        document.getElementById('profiili-email').value = '';
        document.getElementById('profiili-kieli-valinta').value = profiiliKieli(localStorage.getItem('solone_kieli'));
        profiiliLukitse(true);
        profiiliIlmoitus('loading');
        document.getElementById('profiili-modaali').style.display = 'flex';
        try {
            const res = await fetch(db.url + '/auth/v1/user', { headers: { apikey: db.key, Authorization: 'Bearer ' + token } });
            if (!res.ok) throw new Error('Profile request failed');
            const user = await res.json();
            if (!user.id || !user.email) throw new Error('Invalid user response');
            if (haku !== profiiliHakuNro) return;
            if (localStorage.getItem('user_email') !== user.email.toLowerCase()) throw new Error('Session changed');
            const meta = user.user_metadata || {};
            document.getElementById('profiili-email').value = user.email;
            for (const [key, id] of Object.entries(profiiliKentat)) {
                const el = document.getElementById(id);
                el.value = typeof meta[key] === 'string' ? meta[key] : '';
            }
            document.getElementById('profiili-kieli-valinta').value = profiiliKieli(meta.kieli, meta.language, localStorage.getItem('solone_kieli'));
            profiiliIstunto = user.email.toLowerCase();
            profiiliLadattu = true;
            profiiliIlmoitus(null);
            profiiliLukitse(false);
        } catch (e) {
            if (haku === profiiliHakuNro) profiiliIlmoitus('loadError', true);
        }
    }
    function suljeProfiiliModaali() {
        if (profiiliTallennus) return;
        ++profiiliHakuNro;
        profiiliLadattu = false;
        profiiliIstunto = null;
        document.getElementById('profiili-modaali').style.display = 'none';
    }
    async function tallennaOmaProfiili() {
        if (!profiiliLadattu || profiiliTallennus || profiiliIstunto !== localStorage.getItem('user_email')) return;
        const token = localStorage.getItem('supabase_token');
        if (!token) return;
        const db = haeSupabaseAsiakas();
        const uusiKieli = profiiliKieli(document.getElementById('profiili-kieli-valinta').value);
        const data = { kieli: uusiKieli };
        const demo = document.documentElement.dataset.soloneEnv === 'demo';
        if (demo) data.language = uusiKieli;
        for (const [key, id] of Object.entries(profiiliKentat)) {
            if (demo && !['etunimi','sukunimi'].includes(key)) continue;
            const value = document.getElementById(id).value.trim();
            if (value) data[key] = value;
        }
        profiiliTallennus = true;
        profiiliLukitse(true);
        profiiliIlmoitus('saving');
        try {
            const res = await fetch(db.url + '/auth/v1/user', {
                method: 'PUT', headers: { apikey: db.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ data })
            });
            if (!res.ok) throw new Error('Profile update failed');
            localStorage.setItem('solone_kieli', uusiKieli);
            const select = document.getElementById('oma-kieli-valikko');
            if (select) select.value = uusiKieli;
            vaihdaKieli(uusiKieli, false);
            profiiliTallennus = false;
            suljeProfiiliModaali();
            naytaIlmoitus(profiiliTekstit[uusiKieli].saved, 'success');
        } catch (e) {
            profiiliIlmoitus('saveError', true);
        } finally {
            profiiliTallennus = false;
            profiiliLukitse(!profiiliLadattu);
        }
    }
    async function haeKyttajanKieli() {
        const token = localStorage.getItem('supabase_token');
        const db = haeSupabaseAsiakas();
        if (!token) return;
        try {
            const res = await fetch(db.url + '/auth/v1/user', { headers: { apikey: db.key, Authorization: 'Bearer ' + token } });
            if (!res.ok) return;
            const user = await res.json();
            const meta = user.user_metadata || {};
            const kieli = profiiliKieli(meta.kieli, meta.language, localStorage.getItem('solone_kieli'));
            localStorage.setItem('solone_kieli', kieli);
            const select = document.getElementById('oma-kieli-valikko');
            if (select) select.value = kieli;
            document.documentElement.lang = kieli;
            paivitaKielet(kieli);
        } catch (e) { console.error('Kielen haku epäonnistui:', e); }
    }

    async function tarkistaRecoveryLinkki() {
        const hash = window.location.hash;
        const search = window.location.search;
        let token = null;
        let refreshToken = null;

        if (hash && (hash.includes('type=recovery') || hash.includes('access_token='))) {
            const params = new URLSearchParams(hash.replace('#', '?'));
            token = params.get('access_token');
            refreshToken = params.get('refresh_token');
        } else if (search && search.includes('code=')) {
            const params = new URLSearchParams(search);
            const code = params.get('code');
            const db = haeSupabaseAsiakas();
            try {
                const res = await fetch(db.url + '/auth/v1/token?grant_type=pkce', {
                    method: 'POST',
                    headers: { 'apikey': db.key, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ auth_code: code })
                });
                const data = await res.json();
                if (res.ok && data.access_token) {
                    token = data.access_token;
                    refreshToken = data.refresh_token;
                }
            } catch (e) {
                console.error("PKCE vaihto epäonnistui:", e);
            }
        }

        if (token) {
            localStorage.setItem('supabase_token', token);
            if (refreshToken) localStorage.setItem('supabase_refresh_token', refreshToken);

            document.getElementById('kirjautumis-ikkuna').style.display = 'none';
            document.getElementById('valvomo-sisalto').style.display = 'none';
            document.getElementById('uusi-salasana-ikkuna').style.display = 'block';
            return true;
        }

        return false;
    }

    function kirjauduUlos() {
        localStorage.removeItem('supabase_token');
        localStorage.removeItem('supabase_refresh_token');
        localStorage.removeItem('user_email');
        naytaKirjautumisIkkuna();
    }

    async function tarkistaIstunto() {
        const token = localStorage.getItem('supabase_token');
        if (!token) {
            naytaKirjautumisIkkuna();
            return false;
        }

        // Älä käytä selaimen muistissa olevaa sähköpostia asiakkaan identiteetin lähteenä.
        // Supabase Auth vahvistaa JWT:n omistajan jokaisella istunnon alustuksella.
        const db = haeSupabaseAsiakas();
        let email = '';
        try {
            const userRes = await fetch(db.url + '/auth/v1/user', {
                headers: { 'apikey': db.key, 'Authorization': 'Bearer ' + token }
            });
            if (!userRes.ok) throw new Error('Istunnon vahvistus epäonnistui (' + userRes.status + ')');
            const userData = await userRes.json();
            email = String(userData.email || '').trim().toLowerCase();
            if (!email) throw new Error('Käyttäjän sähköpostia ei saatu');
        } catch (error) {
            console.warn('Istunnon vahvistus epäonnistui', error.message);
            naytaKirjautumisIkkuna();
            return false;
        }
        localStorage.setItem('user_email', email);
        document.getElementById('kayttaja-email').textContent = email;
        document.getElementById('kayttaja-kortti').style.display = 'block';
        document.getElementById('kirjautumis-ikkuna').style.display = 'none';
        document.getElementById('valvomo-sisalto').style.display = 'block';
        
        const projektitLinkki = document.getElementById('linkki-projektit');
        if (projektitLinkki) {
            projektitLinkki.style.display = (email === 'pasi@solone.fi') ? 'inline-flex' : 'none';
        }

        const asiakkaatLinkki = document.getElementById('linkki-asiakkaat');
        if (asiakkaatLinkki) {
            asiakkaatLinkki.style.display = (email === 'pasi@solone.fi') ? 'inline-flex' : 'none';
        }

        nykyinenAsiakastunnus = email;
        return true;
    }

    function naytaKirjautumisIkkuna() {
        document.getElementById('kayttaja-kortti').style.display = 'none';
        document.getElementById('valvomo-sisalto').style.display = 'none';
        document.getElementById('kirjautumis-ikkuna').style.display = 'block';
    }

    setInterval(async function() {
        const refreshToken = localStorage.getItem('supabase_refresh_token');
        const db = haeSupabaseAsiakas();
        if (refreshToken && db) {
            try {
                const res = await fetch(db.url + '/auth/v1/token?grant_type=refresh_token', {
                    method: 'POST',
                    headers: { 'apikey': db.key, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ refresh_token: refreshToken })
                });
                const data = await res.json();
                if (res.ok && localStorage.getItem('supabase_refresh_token') === refreshToken) {
                    localStorage.setItem('supabase_token', data.access_token);
                    localStorage.setItem('supabase_refresh_token', data.refresh_token);
                }
            } catch (e) {
                console.log("Automaattipäivitys odottaa seuraavaa sykliä.");
            }
        }
    }, 5 * 60 * 1000);
