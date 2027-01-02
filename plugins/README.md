# DSH plugins in deze workspace

Overzicht van de 13 eigen plugins in `plugins/`, zoals gecontroleerd op 1 januari 2027. Alle plugins zijn lokaal gelinkt aan het actieve profiel (`~/.dsh/profiles/desktop`): de profiel-dependency is `link:…/default-workspace/plugins/<map>`, de symlink in `profiles/desktop/node_modules/<pakket>` wijst naar dezelfde map, en de actieve plugins staan in `dsh.profile.bundles`. Alle dertien plugins staan actief in het profiel.

| # | Map in `plugins/` | Pakketnaam | Versie | Gelinkt | Live | Git |
|---:|---|---|---:|:---:|:---:|:---:|
| 1 | `dsh-artex-recon` | `dsh-artex-recon` | 0.1.0 | ✅ | ✅ active | – |
| 2 | `dsh-composer-predictions` | `dsh-composer-predictions` | 1.3.8 | ✅ | ✅ active | clean |
| 3 | `dsh-composer-snippets` | `dsh-composer-snippets` | 0.3.7 | ✅ | ✅ active | clean |
| 4 | `dsh-ds-kanban` | `dsh-ds-kanban` | 0.4.9 | ✅ | ✅ active | clean |
| 5 | `dsh-local-router` | `dsh-local-router` | 0.1.6 | ✅ | ✅ active | clean |
| 6 | `dsh-moodboard` | `dsh-moodboard` | 0.4.10 | ✅ | ✅ active | clean |
| 7 | `dsh-prompt-rewrite` | `dsh-prompt-rewrite` | 0.2.13 | ✅ | ✅ active | clean |
| 8 | `dsh-rev-eng` | `dsh-rev-eng` | 0.2.8 | ✅ | ✅ active | clean |
| 9 | `dsh-skills-studio` | `dsh-skills-studio` | 0.3.2 | ✅ | ✅ active | clean |
| 10 | `dsh-supabase` | `@stijnus/dsh-supabase` | 0.1.6 | ✅ | ✅ active | clean |
| 11 | `dsh-update-watch` | `dsh-update-watch` | 0.4.6 | ✅ | ✅ active | clean |
| 12 | `dsh-workspace-status` | `dsh-workspace-status` | 0.5.4 | ✅ | ✅ active | clean |
| 13 | `dsh-workspace-studio` | `dsh-workspace-studio` | 0.3.16 | ✅ | ✅ active¹ | clean |

## Kanttekeningen

- ¹ `dsh-workspace-studio` heeft twee actieve entries: `workspace-studio-moves` en `workspace-studio-sections`.
- **Gelinkt** = profiel-dependency, `node_modules`-symlink en bundle-entry zijn alle drie geverifieerd, met 0 afwijkingen.
- `dsh-supabase` is de enige plugin waarvan de mapnaam afwijkt van de pakketnaam (`@stijnus/dsh-supabase`).
- **Versiekaart-fix (1 januari 2027):** de My Plugins-paginas lezen de geinstalleerde versie nu per request, zodat een release in een gelinkte checkout niet vals als **Update available** verschijnt. Alle 13 plugins zijn lokaal aangepast; 11 plugins kregen een patchrelease. `dsh-local-router` (0.1.6, lokale-runtime-setup en connect-as-backend) en `dsh-update-watch` (0.4.6, stable-channel-compatibiliteitscheck) zijn op 2 januari 2027 uitgebracht; hun working trees zijn clean.
- `–` bij Git = lokale workspace-plugin zonder eigen git-repo. `dsh-artex-recon` blijft voorlopig strikt lokaal: geen git-repo en geen publicatie op GitHub, npm of een marketplace. De andere twaalf zijn op 1 januari 2027 gereleased en hun `main` en tags staan op GitHub.
- Buiten deze 13 staat `dsh-cost-meter` nog actief: een externe npm-plugin, niet in `plugins/` en niet van deze workspace.
- Plugins bewerken doe je in `plugins/<map>/`; daarna herlaadt de plugin-manager de entry. Wijzigingen in een client-bundle komen via Client-HMR in de open pagina.

## Aanpassen, herladen en testen

Werk altijd in `plugins/<map>/` en niet in `~/.dsh/profiles/desktop`. De profielkoppelingen zijn `link:`-verwijzingen naar deze mappen, dus wijzigingen hier zijn de bron.

### 1. Bewerken

- Host- en agentcode staat in `index.js` of `src/index.js`; UI-code in `client.js` (of `lib/client.js`), afhankelijk van de plugin.
- `dsh-ds-kanban` en `dsh-local-router` hebben een buildstap: bewerk `src/` en draai daarna `pnpm install` (eerste keer) en `pnpm run build`. De map `lib/` is gegenereerd.
- Sommige plugins hebben runtime-dependencies nodig in hun eigen `node_modules`: `dsh-ds-kanban` en `dsh-supabase` gebruiken `@deepseek-ai/schemastery`, en `dsh-prompt-rewrite` gebruikt `oss-prompt-optimizer`. Na een verse clone of ontbrekende `node_modules` in de pluginmap: `pnpm install --prod --ignore-scripts` (of voor tests de volledige `pnpm install`). Zonder die dependencies blijft de plugin geïnstalleerd maar inactive met een `Cannot find package`-fout.

### 2. Herladen

Roep de plugin-manager aan met `action: set_plugin`, `target: include:<entry>` en `enabled: true`. Dat hercomponeert het profiel zonder herstart. Host- en agentwijzigingen zijn direct beschikbaar; UI-wijzigingen in `client.js` lopen via Client-HMR naar de open pagina. Is een wijziging niet meteen zichtbaar, ververs dan de pagina (⌘R).

| Plugin | Entry voor `set_plugin` |
|---|---|
| dsh-artex-recon | `include:artex-recon` |
| dsh-composer-predictions | `include:composer-predictions` |
| dsh-composer-snippets | `include:composer-snippets` |
| dsh-ds-kanban | `include:ds-kanban` |
| dsh-local-router | `include:dsh-local-router` |
| dsh-moodboard | `include:moodboard` |
| dsh-prompt-rewrite | `include:prompt-optimizer` |
| dsh-rev-eng | `include:rev-eng-skills` |
| dsh-skills-studio | `include:skills-studio` |
| dsh-supabase | `include:supabase` |
| dsh-update-watch | `include:update-watch` |
| dsh-workspace-status | `include:workspace-status` |
| dsh-workspace-studio | `include:workspace-studio-moves` én `include:workspace-studio-sections` |

### 3. Testen

- Draai de tests van de plugin zelf: `cd plugins/<naam> && node --test` of `pnpm test` (zie `scripts` in de `package.json` van de plugin).
- Test daarna in de harness: tools zoals `moodboard` en de Ollama-tools verschijnen direct in de tool-lijst; `dsh-ds-kanban` heeft een eigen kanban-weergave.

### 4. Vastleggen en publiceren

- De twaalf gepubliceerde plugins zijn eigen git-repo's met origin naar GitHub; `dsh-artex-recon` blijft voorlopig lokaal (geen git-repo en geen remote). Na een geslaagde wijziging in een van de twaalf: `git -C plugins/<naam> add -A`, `git -C plugins/<naam> commit -m "..."` en `git -C plugins/<naam> push`.
- Alleen voor een nieuwe npm-release: versie ophogen, commiten en een `v<versie>`-tag pushen. Alle twaalf plugins gebruiken dezelfde herbruikbare workflow in `Stijnus/dsh-plugin-workflows` (tag → validatie → install/build/test → npm publish met provenance → GitHub Release met npm-tarball + SHA-256 → marktindex bijwerken → jsDelivr-purge). De marktindex wordt daarna automatisch bijgewerkt; niet meer met de hand. `workflow_dispatch` is een dry run; `sync_index=true` werkt de index bij voor een al gepubliceerde versie. Alleen `dsh-workspace-studio` houdt zijn eigen `market-index.json` handmatig bij via een PR omdat `main` daar beschermd is; de suite-index werkt wel automatisch. Voor lokaal gebruik is een release niet nodig.

### Nieuwe plugin toevoegen of verwijderen

- Toevoegen: zet de pluginmap in `plugins/` (met `package.json`, `dsh.bundle` en `cordis.patch.yml`) en roep daarna `plugin_manager` met `install_bundle` en het absolute pad aan.
- Verwijderen: `plugin_manager` met `remove_bundle`; pas daarna eventueel de map verwijderen. Bewerk `~/.dsh/profiles/desktop/package.json` niet met de hand.

## Release uitbrengen

Alleen een **tag-push** (`vX.Y.Z`) start een release; een gewone commit of push naar `main` draait alleen de test-workflow (geen npm-publicatie, geen GitHub Release, geen marktindex-update). De tag moet exact gelijk zijn aan `v` + `package.json` `version`.

1. Werk de wijziging bij, draai de tests en zet de nieuwe versie in `package.json` en `CHANGELOG.md` (bij `dsh-local-router` ook de `VERSION`-constante in `src/version.ts`; bij nieuwe dependencies de lockfile meenemen).
2. Commit en push naar `main` — dit draait alleen de tests.
3. Maak en push de tag:

   ```bash
   cd plugins/<naam>
   git tag -a "v<versie>" -m "<versie>"
   git push origin main
   git push origin "v<versie>"
   ```

4. De tag-push start de gedeelde workflow in `Stijnus/dsh-plugin-workflows`: tag/versie valideren → installeren, typechecken, builden en testen → `npm publish` met provenance → npm-versie verifiëren → GitHub Release met npm-tarball en SHA-256 → eigen marktindex én suite-index bijwerken → jsDelivr-purgen.
5. Handmatig een dry run: `gh workflow run release.yml -R Stijnus/<naam> -F sync_index=false` (publiceert niets). Om de marktindex voor een al gepubliceerde versie opnieuw bij te werken: `-F sync_index=true`.
6. Uitzonderingen: `dsh-workspace-studio` houdt zijn eigen `market-index.json` handmatig via een PR bij (de suite-index gaat automatisch); `dsh-artex-recon` is nog niet gepubliceerd.
